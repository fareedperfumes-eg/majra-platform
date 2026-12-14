#!/usr/bin/env node
/* scripts/check-video-manifest-shape.mjs — شكل واحد لكل *.video.json.
 * قرار المالك ١٤ ديسمبر ٢٠٢٦: تلات أشكال لنفس النوع = كل واحد بيقرا حاجة تانية.
 * مفتاح مش في الشكل المعتمد = FAIL. وpage_declared/measured_from ممنوعين: رقمين لنفس
 * الحاجة معناهم إن واحد منهم غلط دايمًا.
 */
import fs from "node:fs";
import path from "node:path";

const ALLOWED = new Set(["scenes", "duration_s", "frames", "sha256", "drive_id", "measured_at", "bytes", "fps", "height", "loudness", "file_name", "episode", "spec"]);
const FORBIDDEN = new Set(["page_declared", "page_declared_at_measurement", "measured_from"]);
const REQUIRED = ["scenes", "duration_s", "frames", "sha256", "measured_at"];

const ROOT = process.cwd();
const SRC = path.join(ROOT, "content/series");
const bad = [];
let n = 0;

for (const s of fs.readdirSync(SRC)) {
  const dir = path.join(SRC, s);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith(".video.json")) continue;
    n++;
    const p = path.join(dir, f);
    const d = JSON.parse(fs.readFileSync(p, "utf8"));
    for (const k of Object.keys(d)) {
      if (FORBIDDEN.has(k)) bad.push(`${s}/${f}: مفتاح ممنوع «${k}» — رقم تاني لنفس الحاجة`);
      else if (!ALLOWED.has(k)) bad.push(`${s}/${f}: مفتاح مش في الشكل «${k}»`);
    }
    for (const k of REQUIRED) if (!(k in d)) bad.push(`${s}/${f}: ناقص «${k}»`);
  }
}
console.log(`▶ video-manifest-shape: ${n} ملف · ${bad.length} مخالفة`);
for (const b of bad.slice(0, 20)) console.log(`✗ ${b}`);
if (bad.length) { console.log(`RESULT: FAIL — ${bad.length} مخالفة في شكل ملفات الفيديو`); process.exit(1); }
console.log("RESULT: OK — كل ملفات الفيديو بشكل واحد");
