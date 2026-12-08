#!/usr/bin/env node
/**
 * scripts/check-rights.mjs — بوابة حقوق الملفات.
 *
 * بيفشل لو:
 *  ١) ملف في public/files مالوش مجلد بيشاور عليه (يعني دخل المنصة من غير سجل).
 *  ٢) مجلد ليه file ومفيش srcId (يعني الحقوق مش مربوطة).
 *  ٣) srcId مش موجود في سجل المصادر.
 *  ٤) سجل الحقوق مش بيسمح بإعادة النشر (forbidden / unknown / فاضي).
 *
 * مفيش استثناء: الملفات المسموحة بتعدّي بسجل بيقول «مسموح»، مش بغياب السجل.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ALLOWED = new Set(["own", "public-domain", "licensed"]);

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

for (const f of ["src/data/sources.ts", "src/data/volumes.ts"]) if (!fs.existsSync(path.join(ROOT, f))) notMeasured("check-rights", `${f} مش موجود — الحقوق مش مقاسة`);

// سجل المصادر
const sources = new Map();
for (const b of blocks("src/data/sources.ts")) {
  const id = str(b, "srcId");
  if (!id) continue;
  const m = b.match(/redistribute:\s*"([^"]*)"/);
  sources.set(id, { redistribute: m ? m[1] : null });
}

// المجلدات
const volumes = [];
for (const b of blocks("src/data/volumes.ts")) {
  const id = str(b, "id");
  if (!id) continue;
  volumes.push({ id, file: str(b, "file"), srcId: str(b, "srcId") });
}

if (!sources.size) notMeasured("check-rights", "سجل المصادر src/data/sources.ts مش مقروء — كل مجلد هيطلع «srcId مش موجود»");
if (!volumes.length) notMeasured("check-rights", "src/data/volumes.ts مش مقروء — صفر مجلد يتفحص");
// الملفات على الديسك
const dir = path.join(ROOT, "public/files");
if (!fs.existsSync(dir)) notMeasured("check-rights", "public/files مش موجود — اتجاه «ملف بلا سجل حقوق» مش مقاس", { exit: false });
const onDisk = fs.existsSync(dir)
  ? fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isFile())
  : [];

const fails = [];
const claimed = new Set();

for (const v of volumes) {
  if (!v.file) continue;
  claimed.add(v.file);
  if (!v.srcId) {
    fails.push(`مجلد ${v.id}: الملف ${v.file} مالوش سجل حقوق (srcId فاضي)`);
    continue;
  }
  const s = sources.get(v.srcId);
  if (!s) {
    fails.push(`مجلد ${v.id}: srcId ${v.srcId} مش موجود في سجل المصادر`);
    continue;
  }
  if (!s.redistribute) {
    fails.push(`مجلد ${v.id}: السجل ${v.srcId} مالوش قرار إعادة نشر`);
    continue;
  }
  if (!ALLOWED.has(s.redistribute)) {
    fails.push(`مجلد ${v.id}: السجل ${v.srcId} حقوقه «${s.redistribute}» — ممنوع التخزين/النشر`);
  }
}

for (const f of onDisk) {
  if (!claimed.has(f)) fails.push(`ملف في public/files مالوش مجلد ولا سجل حقوق: ${f}`);
}

const allowed = volumes.filter((v) => v.file && v.srcId && ALLOWED.has(sources.get(v.srcId)?.redistribute ?? "")).length;
console.log(
  `حقوق الملفات: ${onDisk.length} ملف على الديسك · ${volumes.filter((v) => v.file).length} مجلد بملف · ` +
    `${allowed} مسموح · ${sources.size} سجل مصدر · ${fails.length} فشل`,
);

if (fails.length) {
  console.error("\nفشل فحص الحقوق:");
  for (const f of fails) console.error("  ✗ " + f);
  process.exit(1);
}
