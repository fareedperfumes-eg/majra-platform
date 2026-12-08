#!/usr/bin/env node
// فحص شكل ملفات CSV: كل صف لازم يكون بنفس عدد أعمدة الترويسة.
// صف بعدد أعمدة مختلف = قراءة مزحولة صامتة: DictReader/parse بتبلع الزيادة
// أو تملّي الناقص، والأعمدة اللي بعديها بتتبدّل أماكنها من غير أي خطأ.
import fs from 'node:fs';

const files = process.argv.slice(2);
if (!files.length) files.push('docs/page-offsets.csv');

let failed = 0;
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const lines = text.split('\n');
  const header = splitCsv(lines[0]);
  const want = header.length;
  let data = 0;
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    if (line.trimStart().startsWith('#')) {
      console.log(`${file}:${i + 1}: تعليق داخل ملف بيانات (مرفوض)`);
      failed++;
      return;
    }
    if (i === 0) return;
    data++;
    const cols = splitCsv(line);
    if (cols.length !== want) {
      console.log(`${file}:${i + 1}: ${cols.length} عمود بدل ${want} — كود «${(cols[0] || '').trim()}»`);
      failed++;
    }
  });
  console.log(`${file}: صفوف بيانات ${data} · أعمدة الترويسة ${want} · صفوف مكسورة ${failed}`);
}
console.log(failed ? `FAIL: ${failed} صف بعدد أعمدة مختلف` : 'OK: كل الصفوف بعدد الأعمدة الصح');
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
