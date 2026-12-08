#!/usr/bin/env node
/**
 * scripts/check-artifact.mjs — هل الملف اللي على gh-pages هو اللي بنيناه؟
 * دي مش بتقول «النشر نجح» للزائر: الزائر بيشوف الـCDN وبيتأخر.
 */
import fs from "node:fs";
import { PAGES, localPath } from "./lib/pages.mjs";

const problems = [];
let same = 0;
for (const page of PAGES) {
  const a = localPath("out", page);
  const b = localPath(".deploy", page);
  if (!fs.existsSync(a)) { problems.push(`${page}: مش موجود في out/`); continue; }
  if (!fs.existsSync(b)) { problems.push(`${page}: مش موجود في .deploy/`); continue; }
  if (fs.readFileSync(a, "utf8") === fs.readFileSync(b, "utf8")) same++;
  else problems.push(`${page}: .deploy مختلف عن out (اللي اتدفع مش اللي اتبنى)`);
}
for (const p of problems) console.log(`✗ ${p}`);
console.log(`\nالمخرج: ${same}/${PAGES.length} صفحة مطابقة بين out/ و .deploy/`);
if (problems.length) {
  console.log(`RESULT: FAIL — ${problems.length} صفحة (${PAGES.length} اتفحصت)`);
  process.exit(1);
}
console.log(`RESULT: الملف صح · ${same}/${PAGES.length} صفحة · الخدمة: شوف check:served`);
