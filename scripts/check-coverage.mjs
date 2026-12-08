#!/usr/bin/env node
/**
 * scripts/check-coverage.mjs — بوابة التغطية.
 * بتحسب التغطية من ملفات الحلقات نفسها (مش من أي رقم مكتوب)، وتقارنها بثلاث حاجات:
 *   ١) الرقم المطبوع في out/series/index.html
 *   ٢) الرقم المطبوع في out/curriculum/index.html
 *   ٣) src/data/coverage.json (اللي البناء كتبه)
 * أي اختلاف = فشل، والبناء يقف. كده الرقم ما يقدرش يكذب بعد أي دفعة حلقات.
 */
// درس (٨ ديسمبر ٢٠٢٦) — الاختبار السلبي بيرجع ٠ ساعات لأن الاختبار هو الغلط، مش الفحص:
// جرّبت أشيل حالة الوحدة 10-16 من src/data/coverage.json، والفحص رجع exit 0.
// السبب: شلت المفتاح الغلط (state) والحقل الحقيقي status جوه referredUnits. لما شلت الصح رجع exit 1 بسطرين ✗.
// القاعدة: قبل ما تحكم إن البوابة مش بتمسك، اتأكد إنك كسرت الحاجة الصح، واقرا سطر الحكم نفسه مش الـexit code بس.

import fs from "node:fs";
import { parseCsvLine } from "./lib/csv.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const AR = "٠١٢٣٤٥٦٧٨٩";
const toNum = (s) => Number(String(s).replace(/[٠-٩]/g, (d) => String(AR.indexOf(d))).replace(/[^\d]/g, ""));

// ── الحساب المستقل من الملفات
const covered = new Set();
const partial = new Set();
const partDeclaredBoundary = new Set();
const partSourceNotHeld = new Set();
const fails0 = [];
let episodes = 0;
const seriesSet = new Set();
const dir = path.join(ROOT, "content/series");
for (const s of fs.readdirSync(dir)) {
  const d = path.join(dir, s);
  if (!fs.statSync(d).isDirectory()) continue;
  for (const f of fs.readdirSync(d)) {
    if (!/^e\d+\.json$/.test(f)) continue;
    episodes++;
    seriesSet.add(s);
    const ep = JSON.parse(fs.readFileSync(path.join(d, f), "utf8"));
    for (const u of ep.units ?? []) {
      const code = typeof u === "string" ? u : u.code;
      if (!code) continue;
      // نفس قاعدة build-coverage بالحرف: التغطية من part_status، وpart وصف الملف المصدر مش التغطية.
      // ملاحظة: الشرط ده لسه مكتوب مرتين (هنا وفي build-coverage) — مكانه الصحيح scripts/lib/coverage.mjs.
      const st = typeof u === "object" ? String(u.part_status || "").trim() : "";
      if (st === "missing_work") partial.add(code);
      else if (st === "declared_boundary") partDeclaredBoundary.add(code);
      else if (st === "source_not_held") partSourceNotHeld.add(code);
      else covered.add(code);
    }
  }
}
// وحدات متغطّاة بالإحالة: series.json بيفرّض referrals بكود الوحدة + السلسلة + أرقام الحلقات.
// الوحدة بتتحسب مغطّاة لأنها مشروحة بالكامل في سلسلة تانية، من غير حلقة مكررة هنا.
const referred = [];
for (const s of fs.readdirSync(dir)) {
  const d = path.join(dir, s);
  if (!fs.statSync(d).isDirectory()) continue;
  const metaPath = path.join(d, "series.json");
  if (!fs.existsSync(metaPath)) continue;
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  for (const r of meta.referrals ?? []) {
    if (!r?.code) continue;
    const target = path.join(dir, String(r.series ?? ""));
    for (const n of r.eps ?? []) {
      const f = path.join(target, `e${n}.json`);
      if (!fs.existsSync(f)) {
        fails0.push(`${meta.id}: إحالة ${r.code} بتشاور على حلقة مش موجودة (${r.series} e${n})`);
      }
    }
    if (!covered.has(r.code)) referred.push(`${meta.id}:${r.code}`);
    covered.add(r.code);
  }
}

// وحدة عندها حلقة كاملة مابتتحسبش جزئية، والجزئية مابتتحسبش متغطّاة
for (const code of covered) { partial.delete(code); partDeclaredBoundary.delete(code); partSourceNotHeld.delete(code); }
for (const code of partial) covered.delete(code);
for (const code of partDeclaredBoundary) covered.delete(code);
for (const code of partSourceNotHeld) covered.delete(code);

const src = read("src/data/curriculum.ts");
const cur = JSON.parse(src.slice(src.indexOf("= {") + 2, src.lastIndexOf("}") + 1));
const total = cur.series.reduce((a, s) => a + (s.units ?? []).length, 0);
const percent = total ? Math.round((covered.size / total) * 100) : 0;

const fails = [];
const warnings = [];
// --strict-pages: في CI بعد بناء مضمون، غياب صفحة = فشل. بره CI غياب out/ معناه «مفيش بناء»، مش «بيانات غلط».
const STRICT = process.argv.includes("--strict-pages");
fails.push(...fails0);
const ok = (cond, msg) => (cond ? console.log("✓", msg) : (fails.push(msg), console.log("✗", msg)));

// ── الرقم المطبوع في الصفحتين
// React بيحط <!-- --> بين النص والأرقام، فبنشيله قبل المطابقة.
const PAT = /التغطية:\s*([٠-٩]+)\s*من\s*([٠-٩]+)\s*وحدة\s*—\s*([٠-٩]+)٪/;
// السطر التاني: «٤٧٠ وحدة هي خطة المنهج كاملة، والمنشور ١٠٢ حلقة في ١٠ سلاسل»
// السطر التاني: «الخطة ٤٧٠ وحدة · متغطّي ٤٤٢ وحدة بحلقة كاملة · ٢٨ وحدة مستنية مصدرها · ٢ وحدة بالإحالة · المنشور ٤١٨ حلقة في ٢٣ سلسلة»
const PAT2 = /الخطة\s*([٠-٩]+) وحدة · متغطّي ([٠-٩]+) وحدة بحلقة كاملة · ([٠-٩]+) وحدة مستنية مصدرها · ([٠-٩]+) وحدة بالإحالة · المنشور ([٠-٩]+) حلقة في ([٠-٩]+) سلسلة/;
// «الفحص لقى فرق» ≠ «الفحص مقدرش يقارن». التاني مش نتيجة، ده توقف.
// المقارنة مع بناء أقدم من المصادر بتطلّع فرق وهمي، وبتعدّي غلط في اتجاه تاني، ومحدش بيفتحها.
{
  const newer = (a, b) => { try { return fs.statSync(a).mtimeMs > fs.statSync(b).mtimeMs; } catch { return false; } };
  const stale = ["out/series/index.html", "out/curriculum/index.html"].filter((p) => newer("src/data/coverage.json", p));
  if (stale.length) {
    console.log(`STOP: ${stale.join(" · ")} أقدم من src/data/coverage.json — المقارنة مع بناء قديم مش نتيجة، دي توقف. شغّل الباني (npm run build) وبعدين أعد الفحص.`);
    process.exit(2);
  }
}
for (const page of ["out/series/index.html", "out/curriculum/index.html"]) {
  if (!fs.existsSync(path.join(ROOT, page))) {
    const msg = `${page} مش موجود — مفيش بناء، اتخطّت مقارنة الصفحة`;
    if (STRICT) { fails.push(msg); console.log("✗", msg); } else { warnings.push(msg); console.log("⚠", msg); }
    continue;
  }
  const m = read(page).replace(/<!-- -->/g, "").match(PAT);
  if (!m) {
    fails.push(`${page}: جملة التغطية مش موجودة`);
    console.log("✗", `${page}: جملة التغطية مش موجودة`);
    continue;
  }
  const [c1, t1, p1] = [toNum(m[1]), toNum(m[2]), toNum(m[3])];
  ok(c1 === covered.size, `${page}: المطبوع ${c1} = المحسوب ${covered.size}`);
  ok(t1 === total, `${page}: إجمالي ${t1} = ${total} وحدة في المنهج`);
  ok(p1 === percent, `${page}: النسبة ${p1}٪ = ${percent}٪`);
  const m2 = read(page).replace(/<!-- -->/g, "").match(PAT2);
  if (!m2) {
    fails.push(`${page}: سطر «خطة المنهج» مش موجود`);
    console.log("✗", `${page}: سطر «خطة المنهج» مش موجود`);
    continue;
  }
  ok(toNum(m2[1]) === total, `${page}: سطر الخطة بيقول ${toNum(m2[1])} وحدة = ${total}`);
  ok(toNum(m2[2]) === covered.size, `${page}: سطر الخطة بيقول ${toNum(m2[2])} متغطّي = ${covered.size}`);
  ok(toNum(m2[3]) === partSourceNotHeld.size, `${page}: سطر الخطة بيقول ${toNum(m2[3])} مستنية مصدرها = ${partSourceNotHeld.size}`);
  ok(toNum(m2[4]) === referred.length, `${page}: سطر الخطة بيقول ${toNum(m2[4])} بالإحالة = ${referred.length}`);
  ok(toNum(m2[5]) === episodes, `${page}: سطر الخطة بيقول ${toNum(m2[5])} حلقة = ${episodes}`);
  ok(toNum(m2[6]) === seriesSet.size, `${page}: سطر الخطة بيقول ${toNum(m2[6])} سلسلة = ${seriesSet.size}`);
}

// ── الملف المولَّد
const json = JSON.parse(read("src/data/coverage.json"));
ok(json.covered === covered.size && json.total === total && json.percent === percent,
  `coverage.json: ${json.covered}/${json.total} (${json.percent}٪) = المحسوب ${covered.size}/${total} (${percent}٪)`);
ok(json.episodes === episodes && json.series === seriesSet.size,
  `coverage.json: ${json.episodes} حلقة في ${json.series} سلاسل = المحسوب ${episodes} في ${seriesSet.size}`);

// ── كل وحدة إحالة لازم تطبع حالتها من الفهرس زي ما هي، مش محسوبة ولا فاضية.
// من غير السطر ده، أي وحدة إحالة جديدة بلا حالة هتعدّي في صمت.
{
  const IDX = path.join(ROOT, "docs/الوحدات-الناقصة.csv");
  const idxStatus = new Map();
  if (fs.existsSync(IDX)) {
    const lines = read("docs/الوحدات-الناقصة.csv").replace(/^\uFEFF/, "").split("\n");
    const head = parseCsvLine(lines.shift());
    const ci = head.indexOf("كود الوحدة");
    const si = head.indexOf("الحالة في الفهرس");
    for (const line of lines) {
      if (!line.trim()) continue;
      const cells = parseCsvLine(line);
      idxStatus.set(cells[ci], (cells[si] ?? "").trim());
    }
  }
  const emptyIdx = [...idxStatus].filter(([, st]) => !st).map(([c]) => c);
  if (!idxStatus.size) notMeasured("check-coverage", "فهرس الوحدات مش موجود — حالة وحدات الإحالة مش مقاسة");
  ok(emptyIdx.length === 0,
    `الفهرس: ${idxStatus.size} وحدة، صفر حالة فاضية${emptyIdx.length ? ` (فاضي: ${emptyIdx.slice(0, 5).join(" · ")})` : ""}`);

  const toAr = (v) => String(v).replace(/\d/g, (d) => AR[Number(d)]);
  const refUnits = json.referredUnits ?? [];
  const missing = refUnits.filter((u) => !String(u.status ?? "").trim());
  ok(missing.length === 0, `coverage.json: ${refUnits.length} وحدة إحالة كلها بحالة${missing.length ? ` (بلا حالة: ${missing.map((u) => u.code).join(" · ")})` : ""}`);
  for (const u of refUnits) {
    const fromIdx = idxStatus.get(u.code) ?? "";
    ok(String(u.status ?? "").trim() === fromIdx && fromIdx !== "",
      `coverage.json: حالة ${u.code} = «${u.status}» زي الفهرس`);
  }
  for (const page of ["out/series/index.html", "out/curriculum/index.html"]) {
    if (!fs.existsSync(path.join(ROOT, page))) continue;
    const text = read(page).replace(/<!-- -->/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    for (const u of refUnits) {
      const at = text.indexOf(toAr(u.code));
      const near = at >= 0 ? text.slice(at, at + 200) : "";
      const st = idxStatus.get(u.code) ?? "";
      ok(at >= 0 && st !== "" && near.includes(st),
        `${page}: وحدة الإحالة ${u.code} بتطبع حالتها «${st}»`);
    }
  }
}

if (fails.length) {
  console.error(`\nفشل فحص التغطية: ${fails.length}`);
  process.exit(1);
}
if (warnings.length) {
  console.log(`\n⚠ ${warnings.length} تحذير: مفيش بناء للموقع (out/)، فمقارنة الصفحتين اتخطّت. البيانات والملف المولَّد سليمين.`);
  console.log(`  عشان تعمل المقارنة الكاملة: NEXT_PUBLIC_BASE_PATH=/majra-platform npm run build ثم نفس الأمر بـ--strict-pages.`);
  console.log(`\nالتغطية ${covered.size} من ${total} وحدة (${percent}٪) — مطابقة في الملف المولَّد.`);
  process.exit(0);
}
console.log(`\nالتغطية ${covered.size} من ${total} وحدة (${percent}٪) — مطابقة في الصفحتين وفي الملف.`);

// --explain: طباعة تشخيصية للقراءة بس — مش بتغيّر الحكم ولا الـexit code.
if (process.argv.includes("--explain")) {
  const fsx = await import("node:fs");
  const unitDirs = fsx.existsSync(path.join(ROOT, "out", "unit"))
    ? fsx.readdirSync(path.join(ROOT, "out", "unit")).filter((d) => /^\d{2}-\d{2}$/.test(d))
    : [];
  const cv = new Set(covered), pt = new Set(partial);
  const inUnits = unitDirs.filter((d) => cv.has(d));
  const partialInUnits = unitDirs.filter((d) => pt.has(d));
  const coveredNotUnits = [...cv].filter((c) => !unitDirs.includes(c));
  console.log(`EXPLAIN: covered=${cv.size} partial=${pt.size} unitDirs=${unitDirs.length}`);
  console.log(`EXPLAIN: covered∩units=${inUnits.length} partial∩units=${partialInUnits.length} covered−units=${coveredNotUnits.length} (${coveredNotUnits.slice(0, 12).join(",")})`);
  console.log(`EXPLAIN-PARTIAL: ${[...pt].sort().join(",")}`);
  const neither = unitDirs.filter((d) => !cv.has(d) && !pt.has(d));
  console.log(`EXPLAIN: units in neither set=${neither.length} (${neither.slice(0, 12).join(",")})`);
}
