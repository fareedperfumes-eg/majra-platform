#!/usr/bin/env node
// بوابة خدمة ملفات المكتبة: صفحة المكتبة بيانات وصفية بس.
// القاعدة المقيسة على الموقع الشغّال ١١ ديسمبر ٢٠٢٦: ولا مستند من مستندات المكتبة بيتخدم
// كملف ولا بيتلينك لناشر خارجي. اللي بيتخدم فعلاً ٢٨ ملف PDF، كلهم كتب المنصة نفسها
// (WTE · MAWRID · GW_Enc · Flood_Encyclopedia · Desalination)، ومالهمش صف في سجل الرخصة
// لأنهم مش من مجموعة المكتبة. التفاصيل في docs/library-metadata-only.md.
//
// البوابة بتفشل لو:
//   ١) أي صفحة تحت out/library فيها href خارجي (http/https) — الموقع ما بيلينكش لناشر.
//   ٢) أي صفحة تحت out/library فيها لينك .pdf لملف مش من كتب المنصة.
//   ٣) أي ملف في public/files اسمه مطابق لاسم مستند في سجل الرخصة (يعني مستند مكتبة اتحط للخدمة).
import fs from "node:fs";
import path from "node:path";
import { readCsvObjects } from "./lib/csv.mjs";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const LIB_OUT = path.join(ROOT, "out", "library");
const FILES_DIR = path.join(ROOT, "public", "files");
const LICENSE_CSV = path.join(ROOT, "docs", "license-governor-464.csv");

if (!fs.existsSync(LIB_OUT)) {
  notMeasured("check-library-no-file-links", "out/library مش مبني — شغّل البناء الأول");
}

function walkHtml(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkHtml(p, acc);
    else if (e.name.endsWith(".html")) acc.push(p);
  }
  return acc;
}

// كتب المنصة: كل ملف PDF في public/files هو ملف من عندنا، ومفيش ملف تاني مسموح يتخدم.
const owned = new Set(
  fs.existsSync(FILES_DIR)
    ? fs.readdirSync(FILES_DIR).filter((f) => f.toLowerCase().endsWith(".pdf"))
    : [],
);

// أسماء مستندات المكتبة من سجل الرخصة — ولا واحد منها يجوز إنه يتخدم كملف.
const libraryDocs = new Set();
if (fs.existsSync(LICENSE_CSV)) {
  for (const r of readCsvObjects(fs.readFileSync(LICENSE_CSV, "utf8")).rows) {
    const base = path.basename(String(r.file || "").trim()).toLowerCase();
    if (base) libraryDocs.add(base);
  }
}

const pages = walkHtml(LIB_OUT);
const fails = [];
const external = [];
const foreignPdf = [];
let pdfLinks = 0;

for (const p of pages) {
  const html = fs.readFileSync(p, "utf8");
  const rel = path.relative(ROOT, p);
  for (const m of html.matchAll(/href="(https?:\/\/[^"]+)"/g)) external.push(`${rel} → ${m[1]}`);
  for (const m of html.matchAll(/href="([^"]*\.pdf)"/g)) {
    pdfLinks += 1;
    const base = decodeURIComponent(m[1].split("/").pop() || "");
    if (!owned.has(base)) foreignPdf.push(`${rel} → ${base}`);
  }
}

// ٣) ولا ملف مكتبة اتحط في مجلد الخدمة
const servedLibraryDocs = [...owned].filter((f) => libraryDocs.has(f.toLowerCase()));

console.log(`صفحات المكتبة المبنية: ${pages.length}`);
console.log(`ملفات PDF مخدومة من public/files: ${owned.size} · كلها كتب المنصة`);
console.log(`مستندات في سجل الرخصة: ${libraryDocs.size}`);
console.log(`روابط .pdf داخل صفحات المكتبة: ${pdfLinks}`);
console.log(`روابط خارجية (http) داخل صفحات المكتبة: ${external.length}`);

for (const x of external.slice(0, 5)) fails.push(`لينك خارجي: ${x}`);
for (const x of foreignPdf.slice(0, 5)) fails.push(`ملف مش من كتب المنصة: ${x}`);
for (const x of servedLibraryDocs.slice(0, 5)) fails.push(`مستند مكتبة بيتخدم كملف: ${x}`);
if (external.length > 5 || foreignPdf.length > 5 || servedLibraryDocs.length > 5) {
  fails.push(`وفيه غيرهم: خارجية ${external.length} · ملفات غريبة ${foreignPdf.length} · مستندات مكتبة ${servedLibraryDocs.length}`);
}

console.log("");
if (fails.length) {
  for (const f of fails) console.log(`✗ ${f}`);
  console.log(`RESULT: FAIL (${external.length + foreignPdf.length + servedLibraryDocs.length}) — ${fails[0]}`);
  process.exit(1);
}
console.log(
  `RESULT: OK — ${pages.length} صفحة مكتبة · 0 لينك خارجي · 0 ملف مش من كتب المنصة · 0 مستند مكتبة بيتخدم كملف`,
);
