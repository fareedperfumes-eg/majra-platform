#!/usr/bin/env node
/* حارس الاتجاه على الـHTML المولَّد (مش على المصدر).
   الاستخدام: node check-percent-isolation.mjs [مجلد الإخراج]   (الافتراضي: out)
   فحص 1: أي «رقم%» في نص عربي لازم يكون جوّه عزل (bdi أو عنصر dir="ltr")،
          وإلا علامة % تترندر على شمال الرقم.
   فحص 2: في صفحات /series/، أي صف في جدول القواعد مصدره فيه رمز فصل-صفحة
          («ص3-2») لازم خانة الصفحة فيه تحمل الرمز كامل، مش رقم واحد مقصوص.
   مفيش أي اعتماد على شجرة البروتوتايب: ملف واحد + مجلد إخراج. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] ?? "out";

const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p);
    else if (name.endsWith(".html")) files.push(p);
  }
})(root);

function textOf(f) {
  let h = readFileSync(f, "utf8");
  h = h.replace(/<script[\s\S]*?<\/script>/g, " ");
  h = h.replace(/<style[\s\S]*?<\/style>/g, " ");
  h = h.replace(/<head[\s\S]*?<\/head>/g, " "); // title/meta مش نص مرئي
  /* حِزمة RSC اللي Next بيحطها في سكربت آخر الصفحة مش نص مرئي. */
  const rsc = h.indexOf("self.__next_f");
  if (rsc > 0) h = h.slice(0, rsc);
  h = h.replace(/<bdi[^>]*>[\s\S]*?<\/bdi>/g, " ");
  // أي عنصر عليه dir="ltr" بيعزل محتواه بنفسه
  for (let k = 0; k < 4; k++) h = h.replace(/<(\w+)[^>]*\sdir="ltr"[^>]*>[\s\S]*?<\/\1>/g, " ");
  return h.replace(/<[^>]+>/g, " ");
}

let bad = 0;
const badSamples = [];
for (const f of files) {
  const plain = textOf(f);
  for (const m of plain.matchAll(/[\d][\d.,]*\s*%/g)) {
    bad++;
    if (badSamples.length < 12) badSamples.push(`${f}: …${plain.slice(Math.max(0, m.index - 28), m.index + 14).replace(/\s+/g, " ")}…`);
  }
}

/* نفس قاعدة صفحة العرض:
   «10-5» و«17–19» (فصل-صفحة أو مدى) ← الرمز كامل.
   «7.1-259» (قسم-صفحة) ← 259 · «634-1.4» (صفحة-قسم) ← 634.
   أي شكل تاني بيتعرض زي ما هو. */
const CODE = /ص\s*([\u0660-\u0669\d][\u0660-\u0669\d.\-–—…]*)/;
const DASH_CODE = /[-–—]/;
function expected(raw) {
  const m = raw.match(CODE);
  if (!m) return null;
  const tok = m[1].replace(/[.\-–—…]+$/, "");
  const parts = tok.split(/[-–—]/);
  if (parts.length === 2) {
    const [a, b] = parts;
    if (a.includes(".") && !b.includes(".")) return b;
    if (b.includes(".") && !a.includes(".")) return a;
  }
  return tok;
}
let cut = 0;
const cutSamples = [];
for (const f of files) {
  if (!f.includes("/series/")) continue;
  const html = readFileSync(f, "utf8");
  for (const row of html.matchAll(/<tr[\s\S]*?<\/tr>/g)) {
    const tds = [...row[0].matchAll(/<td[\s\S]*?<\/td>/g)].map((t) => t[0].replace(/<[^>]+>/g, " "));
    if (tds.length !== 2) continue;
    const srcText = tds[0].replace(/\s+/g, " ");
    const exp = expected(srcText);
    if (!exp || !DASH_CODE.test(exp)) continue;
    const cell = tds[1].replace(/\s+/g, " ").trim();
    if (cell.includes(exp)) continue;
    cut++;
    if (cutSamples.length < 12) cutSamples.push(`${f}: خانة الصفحة «${cell}» والمتوقع «ص ${exp}» من «${srcText.trim().slice(0, 70)}»`);
  }
}

if (bad) {
  console.error(`FAIL: ${bad} علامة % بره عزل LTR في ${files.length} صفحة`);
  for (const s of badSamples) console.error("  " + s);
}
if (cut) {
  console.error(`FAIL: ${cut} صف برمز فصل-صفحة مقصوص لرقم واحد`);
  for (const s of cutSamples) console.error("  " + s);
}
if (bad || cut) process.exit(1);
console.log(`OK: صفر علامة % بره عزل LTR، وصفر رمز فصل-صفحة مقصوص، في ${files.length} صفحة`);
