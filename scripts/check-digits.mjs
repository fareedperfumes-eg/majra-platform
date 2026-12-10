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

/* أرقام مكتوبة حرفيًا جوّه نص عربي: مش من البيانات، لازم تتصلح أو تتسجّل في
   الاستثناءات بسبب مكتوب. */
const BAD_BEFORE = new Set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ<[-_/.".split(""));
const BAD_AFTER = new Set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ>]-_/%.°".split(""));
function stripAttrs(line) {
  let out = "";
  let i = 0;
  const n = line.length;
  while (i < n) {
    const m = /^\s*(className|style|href|src|dir|key|id|aria-[a-z]+|value|width|height)=/.exec(line.slice(i));
    if (m) {
      i += m[0].length;
      if (line[i] === '"' || line[i] === "'") {
        const q = line[i];
        const j = line.indexOf(q, i + 1);
        i = j > 0 ? j + 1 : n;
      } else if (line[i] === "{") {
        let d = 0;
        while (i < n) {
          if (line[i] === "{") d += 1;
          else if (line[i] === "}") {
            d -= 1;
            if (!d) {
              i += 1;
              break;
            }
          }
          i += 1;
        }
      }
      continue;
    }
    out += line[i];
    i += 1;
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
    const body = stripAttrs(line).replace(/\{[^{}]*\}/g, "\u0000");
    for (const m of body.matchAll(/[0-9\u0660-\u0669]+/g)) {
      const a = m.index;
      const b = a + m[0].length;
      if (a > 0 && BAD_BEFORE.has(body[a - 1])) continue;
      if (b < body.length && BAD_AFTER.has(body[b])) continue;
      if (!AR.test(body.slice(Math.max(0, a - 4), a)) && !AR.test(body.slice(b, b + 4))) continue;
      const key = `${rel}:${m[0]}`;
      if (allow[key]) continue;
      fails.push(`${rel}:${i + 1}: رقم مكتوب بالإيد «${m[0]}» جنب نص عربي — ${s.slice(0, 90)}`);
    }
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
