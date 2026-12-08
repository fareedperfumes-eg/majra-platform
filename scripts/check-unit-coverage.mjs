#!/usr/bin/env node
/**
 * scripts/check-unit-coverage.mjs — بوابة تطابق التغطية مع فهرس الوحدات.
 *
 * الفهرس docs/الوحدات-الناقصة.csv هو الحقيقة: حالة كل وحدة من ٤٧٠.
 * القاعدة — وهي نفس قاعدة scripts/lib/coverage.mjs، ومفيش نسخة تانية منها هنا:
 *   ١) وحدة حالتها جزئي/بلا مصدر/مصدر بره المكتبة لازم يكون لها part_status في حلقة، أو متغطّاة بالإحالة.
 *   ٢) وحدة حالتها كاملة (كامل · مدى متحقَّق · كامل بالقسم) ممنوع يكون لها part_status.
 *   ٣) كود في حلقة ومش في الفهرس = انحراف، ويفشل كمان.
 *
 * تصحيح ٨ ديسمبر ٢٠٢٦ — البوابة كانت بتقرا u.part، وده وصف الملف المصدر
 * (جزء من وثيقة أكبر) مش عدّاد تغطية؛ والمولّد بيقرا part_status. فالاتنين كانوا
 * بيقولوا رقمين مختلفين لنفس الحقيقة: البوابة ٢٥ والمولّد ٤١. الحالة اللي كشفتها:
 * ١٦ وحدة معلّمة part: true بدون part_status كانت البوابة بتعدّيها كأنها معلّمة،
 * والمولّد بيحسبها متغطّاة. دلوقتي الاتنين بيقروا نفس الحقل من نفس الدالة.
 *
 * أي اختلاف = فشل، والبناء يقف. السقف في docs/unit-coverage-baseline.txt،
 * وكل سطر فيه سببه مكتوب بعد « — السبب: ».
 */
import fs from "node:fs";
import { parseCsvLine } from "./lib/csv.mjs";
import { computeCoverage } from "./lib/coverage.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const IDX = path.join(ROOT, "docs/الوحدات-الناقصة.csv");
const INCOMPLETE = new Set(["جزئي", "بلا مصدر", "مصدر بره المكتبة"]);
const REASON_SEP = " — السبب: ";

if (!fs.existsSync(IDX)) notMeasured("check-unit-coverage", "فهرس الوحدات مش موجود: docs/الوحدات-الناقصة.csv — مفيش حاجة تتقارن بالتغطية");

// ── الفهرس
const rows = new Map();
{
  const lines = fs.readFileSync(IDX, "utf8").replace(/^\uFEFF/, "").split("\n");
  const head = parseCsvLine(lines.shift());
  const ci = head.indexOf("كود الوحدة");
  const si = head.indexOf("الحالة في الفهرس");
  if (ci < 0 || si < 0) notMeasured("check-unit-coverage", "أعمدة فهرس الوحدات اتغيرت: لازم «كود الوحدة» و«الحالة في الفهرس»");
  for (const line of lines) {
    if (!line.trim()) continue;
    const cells = parseCsvLine(line);
    rows.set(cells[ci], cells[si]);
  }
}

// ── التغطية من القاعدة المشتركة
const cov = computeCoverage(ROOT);
if (!cov.covered.size && !cov.partSourceNotHeld.size && !cov.partDeclaredBoundary.size && !cov.partMissingWork.size) {
  notMeasured("check-unit-coverage", "صفر وحدة في الحلقات — التغطية مش مقروءة، والمقارنة بالفهرس هتطلع كل الوحدات ناقصة");
}

const STATUS = new Map(); // code → part_status
for (const [set, st] of [
  [cov.partMissingWork, "missing_work"],
  [cov.partDeclaredBoundary, "declared_boundary"],
  [cov.partSourceNotHeld, "source_not_held"],
]) for (const code of set) STATUS.set(code, st);

const referred = new Set(cov.referredCodes.map((r) => r.code));

// ── الحلقات: عشان الرسالة تقول فين الوحدة معلّمة
const tags = new Map(); // code → [series/ep]
const episodeCodes = new Set();
{
  const seriesDir = path.join(ROOT, "content/series");
  if (!fs.existsSync(seriesDir)) notMeasured("check-unit-coverage", "content/series مش موجود — الحلقات مش مقروءة");
  for (const s of fs.readdirSync(seriesDir)) {
    const dir = path.join(seriesDir, s);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!/^e\d+\.json$/.test(f)) continue;
      const ep = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      for (const u of ep.units ?? []) {
        if (typeof u !== "object" || !u.code) continue;
        const tag = `${s}/${f.replace(/\.json$/, "")}`;
        if (!tags.has(u.code)) tags.set(u.code, []);
        tags.get(u.code).push(tag);
        episodeCodes.add(u.code);
      }
    }
  }
}

// ── المقارنة
const fails = [];
for (const [code, status] of rows) {
  const st = STATUS.get(code) ?? null;
  if (INCOMPLETE.has(status)) {
    if (!st && !referred.has(code)) {
      fails.push(`«${code}» الفهرس بيقول «${status}» ومش معلّمة بأي part_status في أي حلقة${cov.covered.has(code) ? " (الحلقة بتعدّها كاملة)" : ""}`);
    }
  } else if (st) {
    fails.push(`«${code}» معلّمة «${st}» في ${(tags.get(code) ?? ["?"]).join(" · ")} والفهرس بيقول «${status}»`);
  }
}
for (const code of episodeCodes) {
  if (!rows.has(code)) fails.push(`«${code}» موجودة في حلقة ومش في الفهرس`);
}

const incomplete = [...rows.values()].filter((s) => INCOMPLETE.has(s)).length;

// سقف مش حيطة: الاختلافات القائمة متسجّلة بالاسم (الوحدة · الحالة · الحلقة) في
// docs/unit-coverage-baseline.txt، وكل سطر وراه سبب مكتوب. الناحية الصح مش معروفة
// في اللي فاضل، فبيتسجّل — مش يتصلّح بالتخمين. زيادة = FAIL حتى لو الإجمالي نزل.
const BASE = path.join(ROOT, "docs/unit-coverage-baseline.txt");
const BHEAD = "# سقف الدين: اختلافات التغطية مع فهرس الوحدات — كل سطر اختلاف بالاسم (الوحدة · الحالة · الحلقة)، وبعده سببه.\n# الناحية الصح (الحلقة ولا الفهرس) مش معروفة في اللي فاضل. يتسجّل ويتقل لما حد يعرفها — مش يتصلّح بالتخمين.";
const splitReason = (l) => {
  const i = l.indexOf(REASON_SEP);
  return i < 0 ? [l, ""] : [l.slice(0, i), l.slice(i + REASON_SEP.length)];
};
const seeded = fs.existsSync(BASE);
const baseLines = seeded
  ? fs.readFileSync(BASE, "utf8").split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith("#"))
  : [];
const reasons = new Map(baseLines.map(splitReason));
const baseSet = new Set([...reasons.keys()]);
const curSet = new Set(fails);
const fresh = fails.filter((f) => !baseSet.has(f));
const fixed = [...baseSet].filter((f) => !curSet.has(f));
const write = () =>
  fs.writeFileSync(BASE, BHEAD + "\n" + fails.map((f) => (reasons.get(f) ? f + REASON_SEP + reasons.get(f) : f)).join("\n") + (fails.length ? "\n" : ""));

if (!seeded) {
  write();
  console.log(`تغطية الوحدات: ${fails.length} دين معروف · 0 جديد`);
  console.log(`OK · السقف اتأسس: ${fails.length} اختلاف بالاسم في docs/unit-coverage-baseline.txt · أي اختلاف جديد = FAIL`);
  process.exit(0);
}
if (fresh.length) {
  console.error(`✗ تغطية الوحدات: ${baseSet.size} دين معروف · ${fresh.length} جديد (إجمالي ${fails.length})`);
  for (const f of fresh) console.error(` - ${f}`);
  console.error("  زيادة = FAIL حتى لو الإجمالي نزل. الناحية الصح مش معروفة، فالتسجيل مش التصليح.");
  process.exit(1);
}
if (fixed.length) {
  write();
  console.log(`تغطية الوحدات: ${fails.length} دين معروف · 0 جديد`);
  console.log(`OK · السقف نزل: ${baseSet.size} → ${fails.length} (اتصلح ${fixed.length})`);
} else {
  console.log(`تغطية الوحدات: ${fails.length} دين معروف · 0 جديد`);
  console.log(`OK: التغطية مطابقة للفهرس إلا الدين المسجّل · فهرس الوحدات: ${incomplete} وحدة حالتها «جزئي/بلا مصدر/مصدر بره المكتبة» · ${rows.size} وحدة`);
}
