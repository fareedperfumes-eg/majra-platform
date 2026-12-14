#!/usr/bin/env node
/* scripts/check-episode-durations.mjs — رقم المدة على الصفحة = الملف المقيس.
 * قرار المالك ١٤ ديسمبر ٢٠٢٦: المدة من eNN.video.json بس، وفرق أكتر من ٢ ث = FAIL.
 * الحلقة اللي ملهاش video.json تطلع بالاسم في المخرج، مش تعدّي بصمت.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "content/series");
const TS = path.join(ROOT, "src/data/series.ts");
const TOL = 2.0;

const ts = fs.readFileSync(TS, "utf8");
const pageDur = new Map();
for (const m of ts.matchAll(/"id": "([a-z]{2}-s1-e\d+)"[\s\S]{0,3000}?"durationS": ([\d.]+)/g)) {
  if (!pageDur.has(m[1])) pageDur.set(m[1], Number(m[2]));
}

const missing = [];
const bad = [];
let checked = 0;
for (const s of fs.readdirSync(SRC)) {
  const dir = path.join(SRC, s);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) {
    if (!/^e\d+\.json$/.test(f)) continue;
    const id = `${s}-${f.replace(/\.json$/, "")}`;
    const vp = path.join(dir, f.replace(/\.json$/, ".video.json"));
    if (!fs.existsSync(vp)) { missing.push(id); continue; }
    const v = JSON.parse(fs.readFileSync(vp, "utf8"));
    const shown = pageDur.get(id);
    if (typeof shown !== "number") { bad.push(`${id}: الصفحة ملهاش مدة`); continue; }
    checked++;
    if (Math.abs(shown - Number(v.duration_s)) > TOL) {
      bad.push(`${id}: الصفحة ${shown} والملف ${v.duration_s} — فرق ${(shown - v.duration_s).toFixed(2)} ث`);
    }
  }
}
console.log(`▶ episode-durations: ${checked} حلقة بمقاس · ${missing.length} بلا video.json · ${bad.length} فرق فوق ${TOL} ث`);
if (missing.length) console.log(`  بلا ملف قياس (بتتخطى بصوت عالي): ${missing.slice(0, 20).join(" · ")}${missing.length > 20 ? ` … و${missing.length - 20}` : ""}`);
for (const b of bad.slice(0, 20)) console.log(`✗ ${b}`);
if (bad.length) { console.log(`RESULT: FAIL — ${bad.length} صفحة مدة معلنة مش مدة ملفها`); process.exit(1); }
console.log("RESULT: OK — كل مدة معلنة مطابقة لملفها المقيس");
