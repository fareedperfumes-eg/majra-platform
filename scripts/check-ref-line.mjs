#!/usr/bin/env node
// بوابة سطر المرجع (WARN الأول): كل بطاقة عندها source_ref في admin لازم يظهر لها سطر
// مصدر في الـHTML المبني، والسطر ما يحملش كلمة «كود» ولا رقمه، والشيب ما يعرضش رقم مسلسل.
// بتقيس على out/ الحقيقي مش على الورق. الحد الحالي ٥٠ بطاقة معروفة.
import fs from 'node:fs';
import path from 'node:path';
const ROOT = process.cwd();
const LIMIT = Number(process.env.REF_LINE_SAMPLE || 50);
const admin = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/encyclopedia-admin.json'), 'utf8'));

// عيّنة ثابتة: أول ٥٠ بطاقة عندها source_ref، موزّعة على الفصول زي ما هي في الملف.
const sample = [];
for (const [chKey, cards] of Object.entries(admin)) {
  for (const c of cards) {
    if (!c.source_ref) continue;
    if (!/^كود\s+\d+/.test(c.source_ref.trim())) continue;
    sample.push({ chKey, id: c.id, ref: c.source_ref.trim() });
    if (sample.length >= LIMIT) break;
  }
  if (sample.length >= LIMIT) break;
}

const htmlCache = new Map();
function chapterHtml(chKey) {
  if (htmlCache.has(chKey)) return htmlCache.get(chKey);
  const [v, ch] = chKey.split('/');
  const p = path.join(ROOT, 'out/encyclopedia', `v${v}`, ch, 'index.html');
  let h = null;
  try { h = fs.readFileSync(p, 'utf8'); } catch { h = null; }
  htmlCache.set(chKey, h);
  return h;
}

let ok = 0, noFile = 0, noLine = 0, hasCode = 0, chipSeq = 0;
const bad = [];
for (const s of sample) {
  const h = chapterHtml(s.chKey);
  if (!h) { noFile++; bad.push(`${s.id} · ${s.chKey} · مفيش صفحة مبنية`); continue; }
  const i = h.indexOf(`id="${s.id}"`);
  if (i < 0) { noLine++; bad.push(`${s.id} · البطاقة مش في الصفحة`); continue; }
  const end = h.indexOf('</article>', i);
  const block = h.slice(i, end < 0 ? i + 6000 : end);
  const m = /data-source-ref="1"[^>]*>([\s\S]*?)<\/p>/.exec(block);
  if (!m) { noLine++; bad.push(`${s.id} · مفيش سطر مرجع`); continue; }
  const text = m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (/كود/.test(text)) { hasCode++; bad.push(`${s.id} · السطر فيه «كود»: ${text.slice(0, 40)}`); continue; }
  const expectPage = /(ص\s+[^\s·]+)/.exec(s.ref.replace(/^كود\s+\d+\s*·\s*/, ''))?.[1];
  if (expectPage && !text.includes(expectPage)) { hasCode++; bad.push(`${s.id} · السطر مش فيه الصفحة «${expectPage}»: ${text.slice(0, 40)}`); continue; }
  // رأس البطاقة (قبل العنوان) لازم يكون التصنيف بس: مفيش معرّف ولا مسلسل ولا صفحة.
  const headEnd = block.indexOf('<h2');
  // سمة `id` على <article> مش عرض — بنشيلها قبل الفحص عشان ما تتقراش كمعرّف ظاهر.
  const head = (headEnd > 0 ? block.slice(0, headEnd) : block.slice(0, 400))
    .replace(/\bid="[^"]*"/g, ' ')
    .replace(/<[^>]+>/g, ' ');
  const chip = head.replace(/\s+/g, ' ').trim();
  // الشيب = التصنيف بس: مفيش صفحة ولا مسلسل ولا معرّف (الصفحة مرة واحدة في سطر المصدر).
  // اليمين بيعرض المعرّف لوحده: مفيش «·» ولا مسلسل ولا صفحة (الصفحة مرة واحدة في سطر المصدر).
  if (chip.includes(s.id) || /·/.test(chip)) { chipSeq++; bad.push(`${s.id} · الرأس فيه معرّف/مسلسل: «${chip}»`); continue; }
  const ltr = /<span[^>]*dir="ltr"[^>]*>([\s\S]*?)<\/span>/.exec(m[1]);
  if (/§/.test(text) && !ltr) { hasCode++; bad.push(`${s.id} · «§» بلا dir=ltr في السطر`); continue; }
  ok++;
}

console.log(`▶ بوابة سطر المرجع (WARN) · عيّنة ${sample.length} بطاقة · out/`);
console.log(`  سطر سليم: ${ok} · مفيش سطر: ${noLine} · فيه «كود» أو صفحة ناقصة: ${hasCode} · شيب فيه مسلسل: ${chipSeq} · مفيش صفحة مبنية: ${noFile}`);
for (const b of bad.slice(0, 12)) console.log('  · ' + b);
if (ok === sample.length) console.log('RESULT: OK — كل عيّنة الـ' + sample.length + ' عندها سطر مرجع بلا كود');
else console.log(`RESULT: WARN (مش FAIL) — ${sample.length - ok} من ${sample.length} مش سليم`);
process.exit(0);
