#!/usr/bin/env node
/* scripts/check-series-index.mjs — فهرس المسلسلات مشتق من الصفحات، مش العكس.
 *
 * قرار المالك ١٤ ديسمبر ٢٠٢٦: الصفحة هي الأصل والفهرس مشتق منها. البوابة بتقيس
 * كل بند في الفهرس على صفحته: العنوان، والتكرار، والترتيب — ومش بتقيس الفهرس على نفسه.
 *
 * بتفشل لو:
 *   ١) عنوان بند في الفهرس ≠ عنوان صفحة الحلقة في content/series/<series>/eN.json
 *   ٢) بندين في نفس السلسلة ليهم نفس العنوان
 *   ٣) الترتيب في الفهرس مش تصاعدي على رقم الحلقة
 *   ٤) حلقة موجودة في المحتوى ومش في الفهرس، أو العكس
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SERIES_TS = path.join(ROOT, "src/data/series.ts");
const CONTENT = path.join(ROOT, "content/series");

if (!fs.existsSync(SERIES_TS)) {
  console.log("RESULT: NOT_MEASURED — مفيش src/data/series.ts");
  process.exit(0);
}

// ١) الفهرس من الملف المولّد
const src = fs.readFileSync(SERIES_TS, "utf8");
const blocks = src.split(/\n\s*\{\n/);
const index = new Map(); // "pp-s1-e10" -> { title, order }
for (const b of blocks) {
  const m = b.match(/"id": "([a-z]{2}-s1-e\d+)"/);
  if (!m) continue;
  // بلوك الحلقة نفسه بس — الأيديز بتتكرر في comes_from/leads_to وترتيبها مش ترتيب الفهرس.
  if (!/"durationS":/.test(b)) continue;
  const t = b.match(/"title": "((?:[^"\\]|\\.)*)"/);
  const title = t ? JSON.parse(`"${t[1]}"`) : null;
  if (!index.has(m[1])) index.set(m[1], { title, order: index.size });
}

// ٢) الصفحات
const pages = new Map();
for (const s of fs.readdirSync(CONTENT)) {
  const dir = path.join(CONTENT, s);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) {
    if (!/^e\d+\.json$/.test(f)) continue;
    const d = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    const id = d.id || `${s}-${f.replace(/\.json$/, "")}`;
    pages.set(id, { title: d.title?.ar ?? null, n: d.n ?? Number(f.match(/\d+/)[0]) });
  }
}

const problems = [];
// ٤) التغطية في الاتجاهين
for (const [id, p] of pages) if (!index.has(id)) problems.push(`${id}: حلقة موجودة ومش في الفهرس`);
for (const id of index.keys()) if (!pages.has(id)) problems.push(`${id}: بند في الفهرس ومالوش صفحة`);

// ١) العنوان
for (const [id, p] of pages) {
  const i = index.get(id);
  if (!i) continue;
  if (i.title !== p.title) problems.push(`${id}: الفهرس «${i.title}» ≠ الصفحة «${p.title}»`);
}

// ٢) التكرار جوه السلسلة
const bySeries = new Map();
for (const [id, p] of pages) {
  const s = id.split("-e")[0];
  if (!bySeries.has(s)) bySeries.set(s, []);
  bySeries.get(s).push([id, p]);
}
let dupCount = 0;
for (const [s, arr] of bySeries) {
  const seen = new Map();
  for (const [id, p] of arr) {
    const t = p.title;
    if (!t) continue;
    if (seen.has(t)) { problems.push(`${s}: عنوان مكرر «${t}» في ${seen.get(t)} و${id}`); dupCount++; }
    else seen.set(t, id);
  }
  // ٣) الترتيب تصاعدي على رقم الحلقة (نرتّب برقم الحلقة، مش بترتيب القرص الأبجدي)
  const byNum = [...arr].sort((a, b) => a[1].n - b[1].n);
  const order = byNum.map(([id]) => index.get(id)?.order ?? 0);
  for (let i = 1; i < order.length; i++) {
    if (order[i] < order[i - 1]) { problems.push(`${s}: ترتيب الفهرس مش تصاعدي عند ${byNum[i][0]}`); break; }
  }
}

const total = pages.size;
console.log(`▶ series-index-consistency: ${bySeries.size} سلسلة · ${total} حلقة · ${index.size} بند في الفهرس · ${dupCount} عنوان مكرر`);
for (const p of problems.slice(0, 20)) console.log(`✗ ${p}`);
if (problems.length > 20) console.log(`… و${problems.length - 20} غيرهم`);
if (problems.length) {
  console.log(`RESULT: FAIL — ${problems.length} بند في الفهرس مش مطابق لصفحته`);
  process.exit(1);
}
console.log(`RESULT: OK — ${total} بند، كل عنوان مطابق لصفحته، صفر تكرار، الترتيب تصاعدي`);
