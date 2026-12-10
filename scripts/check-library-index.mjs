#!/usr/bin/env node
// بوابة سجل المكتبة: رقم واحد لكل كلمة، ومصدره سجل واحد.
// كل صفحة مكتبة بتطبع عدّها داخل <span data-count="…">، والبوابة بتقارنه بعدّ الشريحة في docs/library-index.csv.
// أي فرق = FAIL: يعني رقم على الشاشة مش متولّد من السجل.
import fs from "node:fs";
import path from "node:path";
import { readCsvObjects } from "./lib/csv.mjs";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const AR = "٠١٢٣٤٥٦٧٨٩";
const toNum = (s) => Number(String(s).replace(/[٠-٩]/g, (d) => String(AR.indexOf(d))).replace(/[^\d]/g, ""));

const indexFile = path.join(ROOT, "docs/library-index.csv");
if (!fs.existsSync(indexFile)) notMeasured("check-library-index", "docs/library-index.csv مش موجود — شغّل python3 scripts/build-library-index.py");

const rows = readCsvObjects(read("docs/library-index.csv")).rows;
const slice = {};
for (const r of rows) slice[r.slice] = (slice[r.slice] || 0) + 1;

const declared = JSON.parse(read("src/data/library-counts.json"));
const fails = [];
const ok = (cond, msg) => (cond ? console.log("✓", msg) : (fails.push(msg), console.log("✗", msg)));

ok(rows.length === slice.volume + slice.reference + slice.shelf,
  `السجل: ${rows.length} صف = ${slice.volume} مجلد + ${slice.reference} مرجع + ${slice.shelf} عنوان`);

const pairs = [
  ["volumes", slice.volume, "library", "مجلد"],
  ["references", slice.reference, "references", "مادة"],
  ["shelf", slice.shelf, "shelf", "عنوان"],
];

for (const [key, fromRegister, page, label] of pairs) {
  ok(declared[key] === fromRegister, `library-counts.json: ${key} = ${declared[key]} ومطابق للسجل (${fromRegister})`);
  const file = path.join(ROOT, "out", page, "index.html");
  if (!fs.existsSync(file)) { fails.push(`${page}: الصفحة مش مبنية`); console.log(`✗ ${page}: الصفحة مش مبنية`); continue; }
  const html = fs.readFileSync(file, "utf8");
  const m = html.match(new RegExp(`data-count="${key}"[^>]*>([^<]+)<`));
  if (!m) { fails.push(`${page}: مفيش رقم موسوم data-count="${key}"`); console.log(`✗ ${page}: مفيش رقم موسوم data-count="${key}"`); continue; }
  const shown = toNum(m[1]);
  ok(shown === fromRegister, `${page}: الرقم المطبوع ${shown} «${label}» = عدّ الشريحة ${fromRegister}`);
  const near = html.slice(Math.max(0, m.index - 120), m.index + 200).includes(label);
  ok(near, `${page}: جنب الرقم تسمية تقول بيعدّ إيه («${label}»)`.replace(/^✓ /, ""));
}

console.log("");
if (fails.length) {
  console.log(`RESULT: FAIL (${fails.length}) — ${fails.slice(0, 3).join(" · ")}`);
  process.exit(1);
}
console.log("RESULT: OK — كل رقم على صفحات المكتبة متولّد من docs/library-index.csv وبتسمية بتقول بيعدّ إيه");
