#!/usr/bin/env node
// فحص شكل ملفات CSV: كل صف لازم يكون بنفس عدد أعمدة الترويسة.
// صف بعدد أعمدة مختلف = قراءة مزحولة صامتة: DictReader/parse بتبلع الزيادة
// أو تملّي الناقص، والأعمدة اللي بعديها بتتبدّل أماكنها من غير أي خطأ.
import fs from 'node:fs';
import { notMeasured } from "./lib/gate.mjs";
import { parseCsvRecords } from "./lib/csv.mjs";

const files = process.argv.slice(2);
if (!files.length) files.push('docs/page-offsets.csv');

let failed = 0;
let measured = 0;
for (const file of files) {
  if (!fs.existsSync(file)) { notMeasured("check-csv-shape", `الملف ${file} مش موجود — مفيش صفوف تتقاس`, { exit: false }); continue; }
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const records = parseCsvRecords(text);
  if (!records.length) { notMeasured("check-csv-shape", `${file}: صفر سجلات — الشكل مش مقاس`, { exit: false }); continue; }
  const want = records[0].cells.length;
  let data = 0;
  for (const rec of records.slice(1)) {
    if (String(rec.cells[0] || '').trim().startsWith('#')) {
      console.log(`${file}:${rec.line}: تعليق داخل ملف بيانات (مرفوض)`);
      failed++;
      continue;
    }
    data++;
    if (rec.cells.length !== want) {
      console.log(`${file}:${rec.line}: ${rec.cells.length} عمود بدل ${want} — كود «${(rec.cells[0] || '').trim()}»`);
      failed++;
    }
  }
  if (data) measured += 1;
  else notMeasured("check-csv-shape", `${file}: صفر صف بيانات — الشكل مش مقاس`, { exit: false });
  console.log(`${file}: صفوف بيانات ${data} · أعمدة الترويسة ${want} · صفوف مكسورة ${failed}`);
}
if (failed) console.log(`FAIL: ${failed} صف بعدد أعمدة مختلف`);
else if (measured) console.log('OK: كل الصفوف بعدد الأعمدة الصح');
if (!failed && !measured) { console.log("RESULT: NOT_MEASURED (check-csv-shape: مفيش ملف مقيس)"); process.exit(0); }
process.exit(failed ? 1 : 0);

// CSV splitter يحترم علامات التنصيص
function splitCsv(line) {
  const out = [];
  let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}
