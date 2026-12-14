#!/usr/bin/env node
/* scripts/check-card-removals.mjs — شجرة بتفقد بطاقات في الهدوء.
 * قرار المالك ١٤ ديسمبر ٢٠٢٦: أي رقم اتولد مرة ولازم يفضل في الشجرة، إلا لو له
 * سطر إزالة معلن في docs/card-removals.md. بطاقة اختفت بلا إعلان = FAIL بالاسم.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const EVER = path.join(ROOT, "docs/card-ids-ever.txt");
const REMOVALS = path.join(ROOT, "docs/card-removals.md");
const TREE = path.join(ROOT, "content/encyclopedia");

if (!fs.existsSync(EVER)) {
  console.log("RESULT: NOT_MEASURED — مفيش docs/card-ids-ever.txt");
  process.exit(0);
}

const ever = fs.readFileSync(EVER, "utf8").split(/\r?\n/).map((x) => x.trim()).filter((x) => /^C-\d{4}$/.test(x));
const present = new Set();
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === "cards.json") {
      for (const c of JSON.parse(fs.readFileSync(p, "utf8")).cards || []) {
        const ref = String(c.ref || "").trim();
        if (ref) present.add(ref);
      }
    }
  }
};
walk(TREE);

const declared = new Set();
if (fs.existsSync(REMOVALS)) {
  for (const m of fs.readFileSync(REMOVALS, "utf8").matchAll(/C-\d{4}/g)) declared.add(m[0]);
}

const missing = ever.filter((id) => !present.has(id) && !declared.has(id));
console.log(`▶ card-removals: ${ever.length} رقم مسجّل · ${present.size} في الشجرة · ${declared.size} إزالة معلنة`);
for (const id of missing.slice(0, 30)) console.log(`✗ ${id} — اختفى من الشجرة ومفيش سطر إزالة في docs/card-removals.md`);
if (missing.length > 30) console.log(`… و${missing.length - 30} غيرهم`);
if (missing.length) {
  console.log(`RESULT: FAIL — ${missing.length} رقم اختفى بلا إعلان`);
  process.exit(1);
}
console.log("RESULT: OK — كل رقم مسجّل إما في الشجرة أو له سطر إزالة معلن");
