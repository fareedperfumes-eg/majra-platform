#!/usr/bin/env node
// بوابة خدمة الملفات × الحقوق: الملف بيتخدم بس لو سجل حقوقه بيسمح.
// القرار في سجل المصدر (src/data/sources.ts، عمود redistribute)، والمجلد بيشاور عليه
// بـsrcId (src/data/volumes.ts، عمود file). القيم المسموحة: own · public-domain · licensed.
// forbidden · unknown · سجل غايب = ممنوع يتخدم أو يتلينك.
//
// البوابة بتفشل لو:
//  ١) مصدر redistribute بتاعه مش في المسموح، وفي مجلد بيشاور عليه وعنده ملف.
//  ٢) أي رابط /files/<اسم> في أي صفحة مبنية تحت out/ بيشاور على ملف مش من مجلد مسموح.
//  ٣) ملف في public/files مالوش مجلد ولا سجل حقوق (اتحط للخدمة من غير قرار).
//
// الفرق بينها وبين check-rights.mjs: check-rights بيفحص البيانات قبل البناء،
// ودي بتفحص المخرج المبنى نفسه — يعني بتثبت إن الرابط اللي الطالب هيشوفه مسموح،
// مش بس إن السجل سليم.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ALLOWED = new Set(["own", "public-domain", "licensed"]);
const OUT = path.join(ROOT, "out");
const FILES = path.join(ROOT, "public/files");

/** يقطّع ملف TS لمصفوفة كائنات: كل بلوك من { ... } على مستوى المصفوفة. */
function blocks(file) {
  const text = fs.readFileSync(path.join(ROOT, file), "utf8");
  const start = text.indexOf("[", text.indexOf("export const"));
  const body = text.slice(start, text.lastIndexOf("]"));
  const out = [];
  let depth = 0;
  let from = -1;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === "{") {
      if (depth === 0) from = i;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && from >= 0) {
        out.push(body.slice(from, i + 1));
        from = -1;
      }
    }
  }
  return out;
}
const str = (b, key) => {
  const m = b.match(new RegExp(`${key}:\\s*"([^"]*)"`));
  return m ? m[1] : null;
};

for (const f of ["src/data/sources.ts", "src/data/volumes.ts"]) {
  if (!fs.existsSync(path.join(ROOT, f))) notMeasured("check-serve-rights", `${f} مش موجود — الحقوق مش مقاسة`);
}

const sources = new Map();
for (const b of blocks("src/data/sources.ts")) {
  const id = str(b, "srcId");
  if (!id) continue;
  sources.set(id, { redistribute: (b.match(/redistribute:\s*"([^"]*)"/) || [])[1] || null });
}

const volumes = [];
for (const b of blocks("src/data/volumes.ts")) {
  const id = str(b, "id");
  if (!id) continue;
  volumes.push({ id, file: str(b, "file"), srcId: str(b, "srcId") });
}

if (!sources.size) notMeasured("check-serve-rights", "سجل المصادر مش مقروء — صفر سجل");
if (!volumes.length) notMeasured("check-serve-rights", "سجل المجلدات مش مقروء — صفر مجلد");

const fails = [];

// ١) مصدر مش مسموح وعليه ملف
const servable = new Set();
for (const v of volumes) {
  if (!v.file) continue;
  const s = v.srcId ? sources.get(v.srcId) : null;
  const rights = s?.redistribute ?? "unknown";
  if (!ALLOWED.has(rights)) {
    fails.push(`مجلد ${v.id}: ملف ${v.file} ومصدره ${v.srcId ?? "(فاضي)"} حقوقه «${rights}» — ممنوع يتخدم`);
    continue;
  }
  servable.add(v.file);
}

// ٣) ملف على الديسك من غير مجلد
const onDisk = fs.existsSync(FILES) ? fs.readdirSync(FILES).filter((f) => fs.statSync(path.join(FILES, f)).isFile()) : [];
for (const f of onDisk) {
  if (!volumes.some((v) => v.file === f)) fails.push(`ملف في public/files مالوش مجلد: ${f}`);
}

// ٢) كل رابط /files/ في المخرج المبني لازم يكون ملف مسموح
if (!fs.existsSync(OUT)) notMeasured("check-serve-rights", "out مش مبني — روابط الملفات مش مقاسة");
function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc);
    else if (e.name.endsWith(".html")) acc.push(p);
  }
  return acc;
}
const pages = walk(OUT);
const seen = new Map();
for (const p of pages) {
  const html = fs.readFileSync(p, "utf8");
  for (const m of html.matchAll(/(?:href|src)="[^"]*\/files\/([^"?#]+)"/g)) {
    const name = decodeURIComponent(m[1]);
    if (!seen.has(name)) seen.set(name, []);
    if (seen.get(name).length < 3) seen.get(name).push(path.relative(ROOT, p));
  }
}
for (const [name, where] of seen) {
  if (!servable.has(name)) fails.push(`رابط ملف غير مسموح: ${name} — في ${where.join(" · ")}`);
}

const allowedSources = [...sources.values()].filter((s) => ALLOWED.has(s.redistribute ?? "")).length;
console.log(
  `خدمة الملفات: ${pages.length} صفحة مبنية · ${seen.size} ملف متلينك · ${servable.size} ملف مسموح · ` +
    `${onDisk.length} ملف على الديسك · ${sources.size} سجل مصدر (${allowedSources} مسموح) · ${fails.length} فشل`,
);

if (fails.length) {
  for (const f of fails.slice(0, 10)) console.log(`✗ ${f}`);
  console.log(`RESULT: FAIL (${fails.length}) — ${fails[0]}`);
  process.exit(1);
}
console.log(`RESULT: OK — كل ملف متلينك في المخرج له سجل حقوق بيسمح، ومفيش ملف من مصدر ممنوع`);
