#!/usr/bin/env node
/* scripts/build-ask-index.mjs — فهرس «اسأل المهندس».
 *
 * يقرا بطاقات الموسوعة من content/encyclopedia (كل الحقول، ومنها source_ref) ويكتب
 * public/data/ask-index.json:
 *   meta[cardIdx] = [unit_id, volume, chapter, title, source_ref]
 *   post[term]    = [cardIdx, ...]        (مقلوب: المفتاح → البطاقات)
 *
 * ليه مقلوب مش مفاتيح لكل بطاقة: الملف بيتحمّل في المتصفح على الموبايل. المقلوب بيحمل
 * كل مفتاح مرة واحدة. والمتن الكامل مش هنا — الإجابة بتعرض مقتطف من الفهرس وبتربط
 * بصفحة البطاقة في الموسوعة.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ENC = path.join(ROOT, "content/encyclopedia");
const OUT = path.join(ROOT, "public/data/ask-index.json");

const DIACRITICS = /[\u064B-\u0652\u0670\u0640]/g;
const STOP = new Set(("ما ماذا لماذا كيف متى اين أين كم من عن في على الى إلى مع او أو و ثم هذا هذه ذلك تلك التي الذي هو هي هم كان كانت يكون تكون قد لقد لكن لكنه لان لأن اذا إذا كل بعض غير بين عند حتى لا لم لن هل أى اي أي كيفيه كيفية يعني").split(/\s+/));

function norm(s) {
  return String(s || "")
    .replace(DIACRITICS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\w\u0621-\u064A]+/g, " ")
    .toLowerCase()
    .trim();
}
function tokens(s) {
  return norm(s).split(/\s+/).filter((t) => t.length >= 3 && !STOP.has(t));
}

const files = [];
for (const vol of fs.readdirSync(ENC).sort()) {
  const vd = path.join(ENC, vol);
  if (!fs.statSync(vd).isDirectory()) continue;
  for (const ch of fs.readdirSync(vd).sort()) {
    const p = path.join(vd, ch, "cards.json");
    if (fs.existsSync(p)) files.push({ vol, ch, p });
  }
}

const meta = [];
const post = new Map();
const bg = new Map(); // ثنائيات الكلمات: «سيفون هواء» أوضح من كلمتين منفصلتين
const titleKeys = []; // مفاتيح العنوان لكل بطاقة (للوزن)
for (const { vol, ch, p } of files) {
  const doc = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const c of doc.cards || []) {
    const keys = new Set([...tokens(c.title), ...tokens(c.body), ...tokens(c.source_ref)]);
    if (!keys.size) continue;
    const idx = meta.length;
    meta.push([String(c.unit_id || ""), vol, ch, String(c.title || ""), String(c.source_ref || "")]);
    titleKeys.push(new Set(tokens(c.title)));
    for (const k of keys) {
      let a = post.get(k);
      if (!a) { a = []; post.set(k, a); }
      a.push(idx);
    }
  }
}

const postObj = {};
for (const [k, a] of post) postObj[k] = a;

const tkObj = {};
titleKeys.forEach((s, i) => { for (const k of s) (tkObj[k] = tkObj[k] || []).push(i); });

fs.writeFileSync(OUT, JSON.stringify({ v: 1, built: new Date().toISOString(), total: meta.length, meta, post: postObj, tk: tkObj }));
const mb = (fs.statSync(OUT).size / 1048576).toFixed(2);
console.log(`ask-index: ${meta.length} بطاقة · ${post.size} مفتاح · ${bg.size} ثنائي · ${mb} ميجابايت`);
