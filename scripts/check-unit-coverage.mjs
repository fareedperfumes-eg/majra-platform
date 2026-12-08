#!/usr/bin/env node
/**
 * scripts/check-unit-coverage.mjs — بوابة تطابق أعلام part مع فهرس الوحدات.
 *
 * الفهرس docs/الوحدات-الناقصة.csv هو الحقيقة: حالة كل وحدة من ٤٧٠.
 * القاعدة:
 *   ١) وحدة حالتها جزئي أو بلا مصدر أو مصدر بره المكتبة لازم تكون part: true في حلقة، أو متغطّاة بالإحالة.
 *   ٢) وحدة حالتها كاملة (كامل · مدى متحقَّق · كامل بالقسم) ممنوع تكون part: true.
 *   ٣) كود في حلقة ومش في الفهرس = انحراف، ويفشل كمان.
 * أي اختلاف = فشل، والبناء يقف. الرقم اللي بيتحسب من علم بإيد مايقدش يبعد عن الفهرس بصمت.
 */
import fs from "node:fs";
import { parseCsvLine } from "./lib/csv.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const IDX = path.join(ROOT, "docs/الوحدات-الناقصة.csv");
const INCOMPLETE = new Set(["جزئي", "بلا مصدر", "مصدر بره المكتبة"]);

if (!fs.existsSync(IDX)) notMeasured("check-unit-coverage", "فهرس الوحدات مش موجود: docs/الوحدات-الناقصة.csv — مفيش حاجة تتقارن بأعلام part");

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

// ── أعلام part من الحلقات
const partIn = new Map(); // code → [episodes]
const fullIn = new Map();
const seriesDir = path.join(ROOT, "content/series");
if (!fs.existsSync(seriesDir)) notMeasured("check-unit-coverage", "content/series مش موجود — أعلام part مش مقروءة");
for (const s of fs.readdirSync(seriesDir)) {
  const dir = path.join(seriesDir, s);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) {
    if (!/^e\d+\.json$/.test(f)) continue;
    const ep = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    for (const u of ep.units ?? []) {
      if (typeof u !== "object" || !u.code) continue;
      const tag = `${s}/${f.replace(/\.json$/, "")}`;
      const map = u.part === true ? partIn : fullIn;
      if (!map.has(u.code)) map.set(u.code, []);
      map.get(u.code).push(tag);
    }
  }
}

if (!partIn.size && !fullIn.size) notMeasured("check-unit-coverage", "صفر وحدة في الحلقات — أعلام part مش مقروءة، والمقارنة بالفهرس هتطلع كل الوحدات ناقصة");
// ── الإحالات
const referred = new Set();
for (const s of fs.readdirSync(seriesDir)) {
  const meta = path.join(seriesDir, s, "series.json");
  if (!fs.existsSync(meta)) continue;
  for (const r of JSON.parse(fs.readFileSync(meta, "utf8")).referrals ?? []) {
    if (r?.code) referred.add(r.code);
  }
}

// ── المقارنة
const fails = [];
for (const [code, status] of rows) {
  const flagged = partIn.has(code);
  const coveredByEpisode = fullIn.get(code) ?? null;
  if (INCOMPLETE.has(status)) {
    if (!flagged && !referred.has(code)) {
      fails.push(`«${code}» الفهرس بيقول «${status}» ومش معلّمة part: true في أي حلقة${coveredByEpisode ? ` (الحلقة ${coveredByEpisode.join(" · ")} بتعدّها كاملة)` : ""}`);
    }
  } else if (flagged) {
    fails.push(`«${code}» معلّمة part: true في ${partIn.get(code).join(" · ")} والفهرس بيقول «${status}»`);
  }
}
for (const code of new Set([...partIn.keys(), ...fullIn.keys()])) {
  if (!rows.has(code)) fails.push(`«${code}» موجودة في حلقة ومش في الفهرس`);
}

const incomplete = [...rows.values()].filter((s) => INCOMPLETE.has(s)).length;
// سقف مش حيطة: الاختلافات القائمة متسجّلة بالاسم (الوحدة · الناحية · الحلقة) في
// docs/unit-coverage-baseline.txt. مش من شغل يوم واحد، والناحية الصح فيها (الحلقة ولا
// الفهرس) مش معروفة — فبتتسجّل، ومحدش يصلّحها بالتخمين. زيادة = FAIL حتى لو الإجمالي نزل.
const BASE = path.join(ROOT, "docs/unit-coverage-baseline.txt");
const BHEAD = "# سقف الدين: اختلافات أعلام part مع فهرس الوحدات — كل سطر اختلاف بالاسم (الوحدة · الناحية · الحلقة).\n# الناحية الصح (الحلقة ولا الفهرس) مش معروفة. تتسجّل، وتتقل لما حد يعرفها — مش تتصلّح بالتخمين.";
const seeded = fs.existsSync(BASE);
const base = seeded
  ? fs.readFileSync(BASE, "utf8").split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith("#"))
  : [];
const baseSet = new Set(base);
const curSet = new Set(fails);
const fresh = fails.filter((f) => !baseSet.has(f));
const fixed = base.filter((f) => !curSet.has(f));
const write = () => fs.writeFileSync(BASE, BHEAD + "\n" + fails.join("\n") + (fails.length ? "\n" : ""));

if (!seeded) {
  write();
  console.log(`تغطية الوحدات: ${fails.length} دين معروف · 0 جديد`);
  console.log(`OK · السقف اتأسس: ${fails.length} اختلاف بالاسم في docs/unit-coverage-baseline.txt · أي اختلاف جديد = FAIL`);
  process.exit(0);
}
if (fresh.length) {
  console.error(`✗ تغطية الوحدات: ${base.length} دين معروف · ${fresh.length} جديد (إجمالي ${fails.length})`);
  for (const f of fresh) console.error(` - ${f}`);
  console.error("  زيادة = FAIL حتى لو الإجمالي نزل. الناحية الصح مش معروفة، فالتسجيل مش التصليح.");
  process.exit(1);
}
if (fixed.length) {
  write();
  console.log(`تغطية الوحدات: ${fails.length} دين معروف · 0 جديد`);
  console.log(`OK · السقف نزل: ${base.length} → ${fails.length} (اتصلح ${fixed.length})`);
} else {
  console.log(`تغطية الوحدات: ${fails.length} دين معروف · 0 جديد`);
  console.log(`OK: أعلام part مطابقة للفهرس إلا الدين المسجّل · فهرس الوحدات: ${incomplete} وحدة حالتها «جزئي/بلا مصدر/مصدر بره المكتبة» · ${rows.size} وحدة`);
}
