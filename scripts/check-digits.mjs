#!/usr/bin/env node
/* scripts/check-digits.mjs — بوابة الأرقام المعروضة: رقم في واجهة عربية يطلع عربي-هندي.
 *
 * السبب: أرقام محسوبة من البيانات كانت بتتعرض لاتينية وسط نص عربي («٢ وحدة من
 * المنهج · 2 مادة من الفهرس»). القاعدة: أي تعبير رقمي بيتعرض جنب كلمة عربية
 * لازم يعدّي على ar() أو arNum() أو format*. الاستثناءات المكتوبة بطبيعتها
 * (رقم في وسم aria، رقم إنجليزي في معادلة) بتتسجّل في src/data/digit-allowlist.json.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AR = /[\u0621-\u064A]/;
const OK = /\b(ar|arNum|arCount|formatClock|formatSpan|formatNum|formatDateAr|formatDateTimeAr|formatPercent)\s*\(/;
/* تعبير رقمي: فيه رقم، أو .length، أو + 1، أو كلمة من مفردات العدّ. */
const NUMERIC = /[0-9]|\.length\b|\+\s*1\b|-\s*1\b|\b(count|total|score|pct|percent|size|mb|pages|index|level|num|min|max|round|age|days|minutes|seconds|words|units|cards|questions|topics|rows|items|hits|keys|published|outline)\b/i;

const ALLOW = path.join(ROOT, "src", "data", "digit-allowlist.json");
const allow = fs.existsSync(ALLOW) ? JSON.parse(fs.readFileSync(ALLOW, "utf8")) : {};

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = [...walk(path.join(ROOT, "src", "app")), ...walk(path.join(ROOT, "src", "components"))];
const fails = [];
for (const f of files) {
  const rel = path.relative(ROOT, f);
  const src = fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  src.split(/\r?\n/).forEach((line, i) => {
    const s = line.trim();
    if (s.startsWith("//") || s.startsWith("*")) return;
    if (/^(description|title):/.test(s) || s.includes("export const metadata")) return;
    for (const m of line.matchAll(/\{[^{}]{1,90}\}/g)) {
      const after = line.slice(m.index + m[0].length, m.index + m[0].length + 3);
      if (!AR.test(after)) continue;
      const e = m[0];
      if (OK.test(e) || !NUMERIC.test(e)) continue;
      const key = `${rel}:${e}`;
      if (allow[key]) continue;
      fails.push(`${rel}:${i + 1}: ${e} بيتعرض جنب نص عربي من غير ar() — ${s.slice(0, 90)}`);
    }
  });
}

console.log(`▶ بوابة الأرقام المعروضة · ${files.length} ملف · ${Object.keys(allow).length} استثناء مسجّل`);
if (fails.length) {
  for (const f of fails.slice(0, 60)) console.log(" - " + f);
  console.log(`RESULT: FAIL — ${fails.length} رقم لاتيني في واجهة عربية`);
  process.exit(1);
}
console.log("RESULT: OK — كل رقم معروض جنب نص عربي بيطلع عربي-هندي");
