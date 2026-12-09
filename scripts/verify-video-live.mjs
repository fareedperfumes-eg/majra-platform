#!/usr/bin/env node
// verify-video-live.mjs — يقرا الصفحة الحية لكل حلقة ويطلع الـsha اللي في الـDOM، ويقارنه بالمطلوب.
//
//   node scripts/verify-video-live.mjs rows.tsv [out.tsv]
//
// rows.tsv: series <TAB> episode <TAB> sha <TAB> size   (سطر أول عناوين أو series/episode/...)
// مخرجات: جدول TSV + ملخص على الشاشة. rc=1 لو فيه أي حلقة مش مطابقة.
const BASE = 'https://fareedperfumes-eg.github.io/majra-platform';
import fs from 'node:fs';

const rowsFile = process.argv[2];
const outFile = process.argv[3] || '/downloads/video-live-verify.tsv';
if (!rowsFile) { console.error('usage: node scripts/verify-video-live.mjs rows.tsv [out.tsv]'); process.exit(2); }

const rows = fs.readFileSync(rowsFile, 'utf8').split('\n')
  .map(l => l.replace(/\r$/, ''))
  .filter(l => l.trim() && !/^#/.test(l))
  .map(l => l.split('\t').map(c => c.trim()))
  .filter(c => c.length >= 3 && !/^series$/i.test(c[0]))
  .map(c => ({ series: c[0], ep: String(c[1]).replace(/^e/i, ''), sha: c[2].slice(0, 8).toLowerCase() }));

if (!rows.length) { console.error('مفيش صفوف في ' + rowsFile); process.exit(2); }

const bust = Date.now();
const out = [['series', 'episode', 'page', 'dom_sha', 'expected', 'verdict'].join('\t')];
let ok = 0;
const bad = [];

for (const r of rows) {
  const slug = `${r.series}-e${r.ep}`;
  const page = `${BASE}/series/${slug}/`;
  let dom = '', err = '';
  try {
    const res = await fetch(`${page}?cb=${bust}`, { headers: { 'cache-control': 'no-cache' } });
    if (!res.ok) err = 'HTTP ' + res.status;
    const html = await res.text();
    const re = new RegExp(`${slug}-([0-9a-f]{8})\\.mp4`, 'g');
    const seen = [...new Set([...html.matchAll(re)].map(m => m[1].toLowerCase()))];
    dom = seen.join(',');
  } catch (e) { err = String(e.message || e); }

  let verdict;
  if (err) verdict = 'FAIL ' + err;
  else if (!dom) verdict = 'FAIL مفيش mp4 في الصفحة';
  else if (dom.split(',').length > 1) verdict = 'FAIL أكتر من sha: ' + dom;
  else verdict = dom === r.sha ? 'OK' : 'FAIL';

  if (verdict === 'OK') ok++; else bad.push(`${slug}  متوقع ${r.sha} · موجود ${dom || '—'}  ${err}`);
  out.push([r.series, r.ep, page, dom || '—', r.sha, verdict].join('\t'));
}

fs.writeFileSync(outFile, out.join('\n') + '\n');
console.log(`مطابق ${ok}/${rows.length}`);
if (bad.length) { console.log('مش مطابق:'); bad.forEach(b => console.log('  ' + b)); }
console.log('الجدول: ' + outFile);
process.exit(bad.length ? 1 : 0);
