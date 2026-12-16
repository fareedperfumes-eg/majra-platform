#!/usr/bin/env node
// بوابة تحويل بوصة↔مم: الزوج اللي فيه رقم بوصة **كسر عشري** لازم يطابق mm = inch × 25.4 بفرق ≤ 0.6 مم.
// البوصة الصحيحة (٣ بوصة · ١٢ بوصة · ٢٤ بوصة) **لقب مقاس** مش تحويل — بتعدّي زي ما هي.
// القياس على ١١٢٥٣ بطاقة (١٦ ديسمبر ٢٠٢٦): ٢٣ زوج · ١٦ فيهم لقب صحيح · ٣ مطابق · ٣ تقريب عشري · صفر غلط تحويل.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "content/encyclopedia");
const TOL = 0.6;
const INCH = "(?:بوصة|بوصه|بوصات|إنش|انش|inch|inches|in\\b|″|\")";
const MM = "(?:مم|مليمتر|mm)";
const NUM = "([0-9٠-٩]+(?:[.,٫][0-9٠-٩]+)?)";
const A = new RegExp(NUM + "\\s*" + INCH + "[^\\n(]{0,30}[\\(=]\\s*" + NUM + "\\s*" + MM, "i");
const B = new RegExp(NUM + "\\s*" + MM + "[^\\n(]{0,30}[\\(=]\\s*" + NUM + "\\s*" + INCH, "i");

const num = (s) => {
  const t = String(s).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/٫/g, ".");
  const v = Number(t.replace(/,/g, ""));
  return Number.isFinite(v) ? v : null;
};

if (process.argv.includes("--selftest")) {
  const cases = [
    ["٣ بوصة (٧٦٫٢ مم)", true],
    ["٠٫٧٥ بوصة (٢٠ مم)", false],
    ["١٢ بوصة (٣٠٠ مم)", true],
  ];
  let bad = 0;
  for (const [txt, expectOk] of cases) {
    const m = [...txt.matchAll(new RegExp(A.source, "gi"))][0];
    const inch = num(m[1]), mm = num(m[2]);
    const ok = Number.isInteger(inch) ? true : Math.abs(mm - inch * 25.4) <= TOL;
    if (ok !== expectOk) bad += 1;
    console.log(`${ok === expectOk ? "✓" : "✗"} «${txt}» → ${ok ? "يعدّي" : "يفشل"}`);
  }
  console.log(bad ? "RESULT: FAIL (selftest)" : "RESULT: OK (selftest 3/3)");
  process.exit(bad ? 1 : 0);
}

let cards = 0, pairs = 0, labels = 0, checked = 0;
const fails = [];
for (const v of fs.readdirSync(SRC).filter((d) => /^v\d+$/.test(d))) {
  const vdir = path.join(SRC, v);
  for (const ch of fs.readdirSync(vdir)) {
    const cdir = path.join(vdir, ch);
    if (!fs.statSync(cdir).isDirectory()) continue;
    const f = path.join(cdir, "cards.json");
    if (!fs.existsSync(f)) continue;
    let data;
    try { data = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
    for (const c of data.cards || []) {
      cards += 1;
      const id = c.unit_id || c.id;
      for (const field of ["body", "title"]) {
        const text = String(c[field] || "");
        const found = [];
        for (const m of text.matchAll(new RegExp(A.source, "gi"))) found.push([num(m[1]), num(m[2]), m[0]]);
        for (const m of text.matchAll(new RegExp(B.source, "gi"))) found.push([num(m[2]), num(m[1]), m[0]]);
        for (const [inch, mm, raw] of found) {
          if (inch === null || mm === null) continue;
          pairs += 1;
          if (Number.isInteger(inch)) { labels += 1; continue; }
          checked += 1;
          const exact = inch * 25.4;
          if (Math.abs(mm - exact) > TOL) {
            fails.push(`${id} · ${v}/${ch} · «${raw.trim()}» · ${inch}×25.4=${exact.toFixed(1)} والمكتوب ${mm}`);
          }
        }
      }
    }
  }
}

console.log(`تحويل بوصة↔مم: ${cards} بطاقة · ${pairs} زوج · ${labels} لقب بوصة صحيحة (متخطّى) · ${checked} زوج كسر عشري مقاس · ${fails.length} غلط`);
if (fails.length) {
  for (const f of fails.slice(0, 20)) console.log("  ✗ " + f);
  console.log(`RESULT: FAIL (${fails.length}) — تحويل بوصة↔مم غلط`);
  process.exit(1);
}
console.log(`RESULT: OK — صفر تحويل غلط في ${checked} زوج كسر عشري`);
