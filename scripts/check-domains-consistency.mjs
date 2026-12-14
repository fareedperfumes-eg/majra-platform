// بوابة: قايمة المجالات المكتوبة بالإيد لازم تطابق الشجرة.
//
// الحالة اللي ولّدت البوابة (١٤ ديسمبر ٢٠٢٦): عنصر «أعمال الري» في
// src/app/encyclopedia/domains/page.tsx كان مكتوب فيه published: [] و«صفر فصل»،
// والشجرة بقت فيها ٩ فصول و١٨٦ بطاقة. الصفحة كانت بتقول للقارئ «مش موجود» عن محتوى موجود.

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const PAGE = path.join(ROOT, "src/app/encyclopedia/domains/page.tsx");
const TOPICS = path.join(ROOT, "content/encyclopedia/topics.json");
const SRC = path.join(ROOT, "content/encyclopedia");

if (!fs.existsSync(PAGE) || !fs.existsSync(TOPICS)) {
  console.log("RESULT: NOT_MEASURED — صفحة المجالات أو topics.json مش موجودة");
  process.exit(0);
}

const page = fs.readFileSync(PAGE, "utf8");
const topics = JSON.parse(fs.readFileSync(TOPICS, "utf8")).topics ?? [];

const counts = new Map();
for (const v of fs.readdirSync(SRC).filter((d) => /^v\d+$/.test(d))) {
  let n = 0;
  const vd = path.join(SRC, v);
  for (const ch of fs.readdirSync(vd)) {
    const f = path.join(vd, ch, "cards.json");
    if (!fs.existsSync(f)) continue;
    try {
      n += (JSON.parse(fs.readFileSync(f, "utf8")).cards ?? []).length;
    } catch {}
  }
  counts.set(Number(v.slice(1)), n);
}

const bad = [];
const uncovered = [];
let checked = 0;
for (const t of topics) {
  const vols = [...new Set((t.chapters ?? []).map((c) => c.v))];
  const cards = vols.reduce((s, v) => s + (counts.get(v) ?? 0), 0);
  if (!cards) continue;
  checked += 1;
  const re = new RegExp(`topic:\\s*"${t.slug}"[\\s\\S]{0,400}?published:\\s*(\\[[^\\]]*\\])`);
  const m = page.match(re);
  if (!m) {
    uncovered.push(`${t.slug}: ${cards} بطاقة في ${vols.length} مجلد بلا عنصر مجال`);
    continue;
  }
  if (m[1].trim() === "[]") {
    bad.push(`${t.slug}: ${cards} بطاقة في الشجرة، وعنصر المجال مكتوب فيه published: []`);
  }
}
console.log(`▶ domains-consistency: ${checked} موضوع فيه محتوى · ${bad.length} تعارض · ${uncovered.length} بلا عنصر مجال`);
for (const u of uncovered) console.log(`⚠ ${u}`);
if (bad.length) {
  for (const b of bad) console.log(`✗ ${b}`);
  console.log(`RESULT: FAIL — ${bad.length} مجال بيقول عن الشجرة حاجة غير اللي فيها`);
  process.exit(1);
}
console.log("RESULT: OK — كل مجال فيه محتوى، وعنصره في الصفحة بيعرضه");
