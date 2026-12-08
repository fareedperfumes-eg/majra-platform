#!/usr/bin/env node
// بوابة: مفتاح JSON مكرر في نفس الكائن = FAIL.
//
// السبب: 0015 كان فيه n_verified مرتين في نفس المادة (true و false)، وJSON
// بياخد الأخير — فالقيمة كانت بتتقرا false والمادة المفروض true. المفتاح
// المكرر باين في الـdiff زي ما هو سليم، وكل أداة بتقراه بتاخد الأخير، فمحدش
// بيشوفه. JSON.parse في JS بيبلع التكرار بصمت، فالماسح هنا بيمشي على النص.
//
// الاستخدام: node scripts/check-json-duplicate-keys.mjs [مجلد...]
import fs from "node:fs";
import path from "node:path";

const roots = process.argv.slice(2);
if (!roots.length) roots.push("content");

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (name.endsWith(".json")) out.push(p);
  }
  return out;
}

// ماسح JSON صغير: بيرجع أول مفتاح مكرر في الكائن اللي بيقفله، مع مساره.
function scan(text, file) {
  let i = 0;
  const n = text.length;
  const dups = [];
  const stack = [];

  function ws() {
    while (i < n) {
      const c = text[i];
      if (c === " " || c === "\t" || c === "\n" || c === "\r") i++;
      else if (c === "/" && text[i + 1] === "/") { while (i < n && text[i] !== "\n") i++; }
      else break;
    }
  }
  function str() {
    let s = "";
    i++; // "
    while (i < n) {
      const c = text[i];
      if (c === "\\") { s += text[i] + text[i + 1]; i += 2; continue; }
      if (c === '"') { i++; return s; }
      s += c; i++;
    }
    throw new Error(`${file}: نص مش مقفول عند ${i}`);
  }
  function value(where) {
    ws();
    const c = text[i];
    if (c === "{") return object(where);
    if (c === "[") { array(where); return; }
    if (c === '"') { str(); return; }
    while (i < n && !/[,}\]\s]/.test(text[i])) i++;
  }
  function object(where) {
    i++; // {
    const seen = new Set();
    const node = where;
    for (;;) {
      ws();
      if (text[i] === "}") { i++; return; }
      if (text[i] === ",") { i++; continue; }
      if (text[i] !== '"') throw new Error(`${file}: مفتاح مش نص عند ${i}`);
      const key = str();
      if (seen.has(key)) dups.push({ key, path: node });
      seen.add(key);
      ws();
      if (text[i] !== ":") throw new Error(`${file}: متوقع : عند ${i}`);
      i++;
      value(node + "." + key);
    }
  }
  function array(where) {
    i++; // [
    let idx = 0;
    for (;;) {
      ws();
      if (text[i] === "]") { i++; return; }
      if (text[i] === ",") { i++; continue; }
      value(`${where}[${idx++}]`);
    }
  }
  value("$");
  return dups;
}

const files = roots.flatMap((r) => (fs.existsSync(r) ? (fs.statSync(r).isDirectory() ? walk(r) : [r]) : []));
let bad = 0;
const found = [];
for (const f of files) {
  const text = fs.readFileSync(f, "utf8");
  let dups;
  try {
    dups = scan(text, f);
  } catch (e) {
    found.push(`${f}: مش قادر أقرا الـJSON — ${e.message}`);
    bad++;
    continue;
  }
  for (const d of dups) {
    found.push(`${f}: مفتاح مكرر «${d.key}» في ${d.path}`);
    bad++;
  }
}
for (const line of found.slice(0, 40)) console.log(`✗ ${line}`);
if (found.length > 40) console.log(`… و${found.length - 40} غيرهم`);
console.log(`\nJSON مكرر: ${bad} مفتاح · ${files.length} ملف اتفحص`);
if (bad > 0) {
  console.log(`RESULT: FAIL — ${bad} مفتاح JSON مكرر (JSON بياخد الأخير بصمت)`);
  process.exit(1);
}
console.log("RESULT: OK — صفر مفتاح JSON مكرر");
