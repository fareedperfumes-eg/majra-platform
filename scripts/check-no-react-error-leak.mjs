#!/usr/bin/env node
/**
 * check-no-react-error-leak — صفحة منشورة فيها رسالة خطأ React بتضرب المصداقية
 * أكتر من أي عيب تاني: القارئ بيشوف كود مش بيشوف محتوى.
 * (١٨–٢٠ ديسمبر ٢٠٢٦: ٦١ بوابة عدّت و/account منشور فيه
 *  «Attempted to call ITER() from the server but ITER is on the client».)
 *
 * بيقيس الملفات المبنية نفسها، مش الكود: كل out/**\/*.html.
 * 0 = نضيف · 1 = فيه تسريب · 2 = مفيش بناء (مش متقاس)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "out");
if (!fs.existsSync(OUT)) { console.log("NOT_MEASURED: out/ مش موجود — لازم بناء الأول"); process.exit(2); }

const PATTERNS = [
  "Attempted to call",
  "Minified React error",
  "Hydration failed",
  "Application error",
  "Unhandled Runtime Error",
];

const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
};
const pages = walk(OUT);
const hits = [];
for (const p of pages) {
  const s = fs.readFileSync(p, "utf8");
  const found = PATTERNS.filter((pat) => s.includes(pat));
  if (found.length) hits.push({ page: path.relative(OUT, p), found });
}

console.log(`COVERAGE {"pages":${pages.length},"patterns":${PATTERNS.length},"pages_with_errors":${hits.length}}`);
if (hits.length) {
  console.log(`✗ ${hits.length} صفحة مبنية فيها نص خطأ من ${pages.length}:`);
  for (const h of hits.slice(0, 20)) console.log(`  · ${h.page}  [${h.found.join(" · ")}]`);
  if (hits.length > 20) console.log(`  … و${hits.length - 20} كمان`);
  process.exit(1);
}
console.log(`RESULT: OK — ${pages.length} صفحة مبنية، صفر نص خطأ (${PATTERNS.length} نمط)`);
