#!/usr/bin/env node
// تطبيق قرارات إعادة تصنيف مقروءة بالعين — من ملف قرارات، مش من أداة.
//
// الملف: CSV بأعمدة  unit_id,old_type,new_type,batch,reason
//   new_type = concept  → تُنقل البطاقة rule → concept
//   new_type = rule     → تفضل rule، والسبب بيتسجّل (مثال: «بلا صيغة»)
// الأداة بتتحقق إن البطاقة موجودة وإن نوعها الحالي = old_type، وبتفشل بصوت عالي لو لأ.
//
// الاستخدام:
//   node scripts/apply-card-types.mjs docs/card-retype-decisions.csv --dry
//   node scripts/apply-card-types.mjs docs/card-retype-decisions.csv
import fs from "node:fs";
import path from "node:path";
import { readCsvObjects } from "./lib/csv.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ENC = path.join(ROOT, "content", "encyclopedia");
const file = process.argv[2];
if (!file) { console.error("لازم مسار ملف القرارات"); process.exit(2); }
const dry = process.argv.includes("--dry");

const { rows: parsed } = readCsvObjects(fs.readFileSync(file, "utf8"));
const rows = parsed
  .filter((r) => r.unit_id && r.new_type)
  .map((r) => ({ id: String(r.unit_id).trim(), old: String(r.old_type || "rule").trim(), next: String(r.new_type).trim() }));

const files = [];
for (const dir of fs.readdirSync(ENC)) {
  const d = path.join(ENC, dir);
  if (!fs.statSync(d).isDirectory()) continue;
  for (const ch of fs.readdirSync(d)) {
    const f = path.join(d, ch, "cards.json");
    if (fs.existsSync(f)) files.push(f);
  }
}

const want = new Map(rows.map((r) => [r.id, r]));
let moved = 0, kept = 0, already = 0, missing = [];
for (const f of files) {
  const doc = JSON.parse(fs.readFileSync(f, "utf8"));
  let dirty = false;
  for (const c of doc.cards ?? []) {
    const r = want.get(c.unit_id);
    if (!r) continue;
    if (r.next === "rule" && c.type === "rule") { kept++; continue; }
    if (c.type === r.next) { already++; continue; }
    if (c.type !== r.old) { missing.push(`${c.unit_id}: type=${c.type} مش ${r.old}`); continue; }
    if (r.next === "concept") { if (!dry) { c.type = "concept"; dirty = true; } moved++; }
    else if (r.next === "rule") kept++;
    else missing.push(`${c.unit_id}: new_type=${r.next} مش معروف`);
  }
  if (dirty) fs.writeFileSync(f, JSON.stringify(doc, null, 1) + "\n", "utf8");
}
const found = new Set();
for (const f of files) for (const c of JSON.parse(fs.readFileSync(f, "utf8")).cards ?? []) found.add(c.unit_id);
for (const r of rows) if (!found.has(r.id)) missing.push(`${r.id}: مش موجود في الشجرة`);

console.log(`  صفوف القرارات: ${rows.length} · اتحرك rule→concept: ${moved} · مطبَّق قبل كده: ${already} · فضل rule: ${kept} · مشاكل: ${missing.length}`);
for (const m of missing) console.log("  ! " + m);
if (missing.length) process.exit(1);
