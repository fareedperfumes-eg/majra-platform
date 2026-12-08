#!/usr/bin/env node
/**
 * scripts/check-direction-quote.mjs — بطاقة بتقول اتجاه من غير نص مصدر = FAIL.
 *
 * السبب: ٤٤ بطاقة في v9 محكومة «سليمة» وفيها ادعاء اتجاه، واتنين اتصلحوا
 * وكانوا مقلوبين فعلًا (V9.2.091: «ميل المخروط يقل» والصفحة بتقول «يزيد» ·
 * V9.6.078). الاتجاه بيتقلب والجملة تفضل سليمة لغويًا، فمفيش فاحص بيصطادها
 * غير وجود نص المصدر جنبها.
 *
 * البوابة على اللي بيتغيّر بس (GATE_BASE_REF، افتراضي HEAD~1): دين v9 القديم
 * ليه مساره، والجديد ممنوع.
 *
 * بطاقة «فيها اتجاه» = body فيه كلمة من كلمات الاتجاه.
 * بطاقة «معاها مصدر» = quote مش فاضي.
 */
import { execSync } from "node:child_process";

const base = process.env.GATE_BASE_REF || "HEAD~1";
const DIR = "content/encyclopedia";

// كلمات الاتجاه اللي بتتقلب من غير ما الجملة تبان غلط.
const DIRECTION_WORDS = [
  "يزيد", "يقل", "زيادة", "نقصان", "يرتفع", "ينخفض", "ارتفاع", "انخفاض",
  "أعلى", "أقل", "أكبر", "أصغر", "أطول", "أقصر", "أعمق", "أضحل",
  "صاعد", "هابط", "تصاعدي", "تنازلي", "يتزايد", "يتناقص", "بالزيادة", "بالنقصان",
  "طردي", "عكسي", "مباشر", "معاكس",
];

const git = (a) => execSync(`git ${a}`, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
let ok = true;
try { git(`rev-parse --verify ${base}`); } catch { ok = false; }
if (!ok) {
  console.log(`RESULT: NOT_MEASURED — مش قادر أوصل للأساس ${base}`);
  process.exit(0);
}

const files = git(`ls-tree -r --name-only HEAD -- ${DIR}`).trim().split("\n").filter((f) => f.endsWith("cards.json"));
const changed = files.filter((f) => {
  try { git(`diff --quiet ${base} HEAD -- ${f}`); return false; } catch { return true; }
});

const hasDirection = (t) => DIRECTION_WORDS.some((w) => String(t || "").includes(w));
let scanned = 0;
const problems = [];
for (const f of changed) {
  let doc;
  try { doc = JSON.parse(git(`show HEAD:${f}`)); } catch { continue; }
  const cards = Array.isArray(doc) ? doc : Array.isArray(doc.cards) ? doc.cards : [];
  for (const c of cards) {
    scanned++;
    if (!hasDirection(c.body || c.title)) continue;
    if (String(c.quote || "").trim()) continue;
    problems.push(`${f} · ${c.unit_id || "?"}: ادعاء اتجاه بلا quote — «${String(c.body || "").slice(0, 70)}…»`);
  }
}
// حجم الدين على الشجرة كلها: كام بطاقة فيها كلمة اتجاه، وكام منهم عندهم quote.
// الرقمين مع بعض بيقولوا إن الدين مش بيزيد — والبوابة بتحكم على اللي بيتغير بس.
let allCards = 0, allDirection = 0, allWithQuote = 0;
for (const f of files) {
  let doc;
  try { doc = JSON.parse(git(`show HEAD:${f}`)); } catch { continue; }
  const cards = Array.isArray(doc) ? doc : Array.isArray(doc.cards) ? doc.cards : [];
  for (const c of cards) {
    allCards++;
    if (!hasDirection(c.body || c.title)) continue;
    allDirection++;
    if (String(c.quote || "").trim()) allWithQuote++;
  }
}
console.log(`الدين على الشجرة: ${allCards} بطاقة · ${allDirection} فيها كلمة اتجاه · ${allWithQuote} منهم عندهم quote · ${allDirection - allWithQuote} بلا quote`);
for (const p of problems.slice(0, 15)) console.log(`✗ ${p}`);
if (problems.length > 15) console.log(`… و${problems.length - 15} غيرهم`);
console.log(`\nبطاقات اتفحصت: ${scanned} في ${changed.length} ملف اتغير`);
if (!changed.length) {
  console.log("RESULT: OK — مفيش ملفات كاردات اتغيرت، فالبوابة مش بتقيس حاجة (صفر تغيير مش صفر عيب)");
  process.exit(0);
}
if (problems.length) {
  console.log(`RESULT: FAIL — ${problems.length} بطاقة فيها اتجاه بلا quote (${scanned} بطاقة في ${changed.length} ملف)`);
  process.exit(1);
}
console.log(`RESULT: OK — ${scanned} بطاقة اتفحصت · صفر اتجاه بلا quote`);
