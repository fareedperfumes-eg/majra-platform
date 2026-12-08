#!/usr/bin/env node
// بوابة: ممنوع split(",") على سطر CSV في scripts/.
// القارئ المشترك موجود (scripts/lib/csv.mjs)، لكن قارئ مشترك مش بيمنع حد إنه يكتب split تاني — البوابة بتمنع.
// الاستثناء الوحيد المسموح: قوايم أرقام بتتفرّق من الـCLI (--widths / EPS) — مش CSV.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ALLOW = [
  /arg\(\s*"[^"]*",\s*"[^"]*"\s*\)\s*\.split\(","\)/, // arg("widths", "360,390").split(",")
  /process\.env\.EPS.*\.split\(","\)/, // EPS من البيئة
];
const PAT = /\.split\(\s*["'](?:,|,)["']\s*\)/;
const hits = [];
function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p);
    else if (/\.(mjs|js|cjs)$/.test(name)) {
      fs.readFileSync(p, "utf8").split("\n").forEach((line, i) => {
        if (!PAT.test(line)) return;
        if (ALLOW.some((re) => re.test(line))) return;
        hits.push(`${path.relative(ROOT, p)}:${i + 1}: ${line.trim().slice(0, 90)}`);
      });
    }
  }
}
walk(path.join(ROOT, "scripts"));
if (hits.length) {
  console.log(`🔴 split(",") على سطر CSV في ${hits.length} موضع — استعمل parseCsvLine من scripts/lib/csv.mjs:`);
  for (const h of hits) console.log("   " + h);
  process.exit(1);
}
console.log("CSV: صفر split(\",\") على سطور — كل القراءات من scripts/lib/csv.mjs.");
