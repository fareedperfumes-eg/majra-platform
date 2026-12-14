// بوابة: أي ادّعاء في البطاقة لازم يتحقق من الأرتيفاكت وقت البناء.
//
// الحالة اللي ولّدت البوابة دي (١٤ ديسمبر ٢٠٢٦): ١٤١ بطاقة في v10 معلّمة
// quote_verified_visual — يعني «حد شاف الاقتباس بعينه على صورة الصفحة» — والملف
// المصوّر بتاعها مش في الشجرة. الادّعاء كان بيعدّي البوابات لأنه تصنيف مكتوب،
// ومحدش بيسأل الأرتيفاكت نفسه.

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "content/encyclopedia");
const bad = [];
let claims = 0;
let cards = 0;

for (const v of fs.readdirSync(SRC).filter((d) => /^v\d+$/.test(d)).sort()) {
  const vd = path.join(SRC, v);
  for (const ch of fs.readdirSync(vd).sort()) {
    const f = path.join(vd, ch, "cards.json");
    if (!fs.existsSync(f)) continue;
    let doc;
    try {
      doc = JSON.parse(fs.readFileSync(f, "utf8"));
    } catch {
      continue;
    }
    for (const c of doc.cards ?? []) {
      cards += 1;
      const claim = c.quote_verified_visual;
      const isClaim = claim === true || (claim && typeof claim === "object" && Object.keys(claim).length > 0);
      if (!isClaim) continue;
      claims += 1;
      const img = typeof claim === "object" ? String(claim.image || "").trim() : "";
      if (!img) { bad.push(`${c.unit_id}: ادّعاء دليل بصري بلا مسار صورة`); continue; }
      if (!fs.existsSync(path.join(ROOT, img))) bad.push(`${c.unit_id}: الصورة «${img}» مش في الشجرة`);
    }
  }
}

console.log(`▶ claim-artifact: ${cards} بطاقة · ${claims} ادّعاء دليل بصري · ${bad.length} بلا أرتيفاكت`);
if (bad.length) {
  for (const b of bad.slice(0, 20)) console.log(`✗ ${b}`);
  if (bad.length > 20) console.log(`… و${bad.length - 20} كمان`);
  console.log(`RESULT: FAIL — ${bad.length} ادّعاء بلا أرتيفاكت`);
  process.exit(1);
}
console.log("RESULT: OK — كل ادّعاء دليل بصري له ملف في الشجرة");
