#!/usr/bin/env node
/**
 * scripts/check-direction-quote.mjs — بطاقة بتقول اتجاه من غير نص مصدر = FAIL.
 *
 * السبب: ٤٤ بطاقة في v9 محكومة «سليمة» وفيها ادعاء اتجاه، واتنين اتصلحوا
 * وكانوا مقلوبين فعلًا (V9.2.091: «ميل المخروط يقل» والصفحة بتقول «يزيد» ·
 * V9.6.078). الاتجاه بيتقلب والجملة تفضل سليمة لغويًا، فمفيش فاحص بيصطادها
 * غير وجود نص المصدر جنبها.
 *
 * البوابة على البطاقة اللي بتتغيّر بس (GATE_BASE_REF، افتراضي HEAD~1): دين v9 القديم
 * «البطاقة اتغيّرت» = الـJSON object بتاعها اختلف عن نسخة الأساس، مش «الملف اتلمس».
 * بطاقة قديمة في ملف اتغيّر ما اتغيرتش: متتحكمش، وبتتعدّ في سطر معلوماتي في الآخر (دَين ظاهر، مش فشل).
 * ليه مساره، والجديد ممنوع.
 *
 * بطاقة «فيها اتجاه» = body فيه كلمة من كلمات الاتجاه.
 * بطاقة «معاها مصدر» = quote مش فاضي.
 */
import fs from "node:fs";
import { execSync } from "node:child_process";

const base = process.env.GATE_BASE_REF || "HEAD~1";
const DIR = "content/encyclopedia";

// القايمة في docs/direction-words.json — ملف واحد يقراه كل من بيعدّ الاتجاه.
// لو القايمة في مكانين، رقمين لنفس السؤال بيطلعوا، ومحدش يثق في ولا واحد.
const WORDS_PATH = "docs/direction-words.json";
let words;
try {
  words = JSON.parse(fs.readFileSync(WORDS_PATH, "utf8"));
} catch (e) {
  console.log(`RESULT: NOT_MEASURED — مش قادر أقرا ${WORDS_PATH} (${e.message})`);
  process.exit(0);
}
const POSITIVE = words.positive || [];
const COMPARATIVE = words.comparative || [];
const QUANTIFIERS = words.quantifiers || [];
const NEGATIVE = (words.negative || []).slice().sort((a, b) => b.length - a.length);
if (!POSITIVE.length) {
  console.log(`RESULT: NOT_MEASURED — ${WORDS_PATH} مفيهوش positive`);
  process.exit(0);
}
const stripNegatives = (t) => {
  let out = String(t || "");
  for (const n of NEGATIVE) out = out.split(n).join(" ");
  return out;
};

const git = (a) => execSync(`git ${a}`, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const commit = () => { try { return git("rev-parse --short HEAD").trim(); } catch { return "?"; } };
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

// المطابقة بحدود الكلمة مش بـincludes: «كل» جوّه «شكل» و«تكلفة» و«مشكلة»،
// و«يقل» جوّه «يقلل». المطابقة الحرة بتضخّم العدّ بكلام مش من الموضوع.
const AR = "\\u0621-\\u064A";
const rx = (w) => new RegExp(`(?<![${AR}])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![${AR}])`);
const POS_RX = POSITIVE.map(rx);
const QUANT_RX = QUANTIFIERS.map(rx);
const COMP_RX = COMPARATIVE.map(rx);
const hasDirection = (t) => { const c = stripNegatives(t); return POS_RX.some((r) => r.test(c)); };
const hasQuantifier = (t) => { const c = stripNegatives(t); return QUANT_RX.some((r) => r.test(c)); };
const hasComparative = (t) => { const c = stripNegatives(t); return COMP_RX.some((r) => r.test(c)); };
// مفتاح البطاقة بين النسختين: unit_id، وإلا title، وإلا ترتيبها في الملف.
const keyOf = (c, i) => String(c.unit_id || c.card_id || c.title || `#${i}`);
const baseCards = (f) => {
  const m = new Map();
  try {
    const d = JSON.parse(git(`show ${base}:${f}`));
    const a = Array.isArray(d) ? d : Array.isArray(d.cards) ? d.cards : [];
    a.forEach((c, i) => m.set(keyOf(c, i), JSON.stringify(c)));
  } catch { /* الملف جديد في الأساس: كل بطاقاته جديدة */ }
  return m;
};
let scanned = 0;
let oldNoQuote = 0;
let oldNoQuoteQuant = 0;
const problems = [];
let exemptGuidance = 0;
const isGuidance = (c) => String(c.type || '').trim() === 'advisory' ||
  String(c.source_ref || '').trim().startsWith('إرشاد · تعليق فريق المنصة');
const quantProblems = [];
for (const f of changed) {
  let doc;
  try { doc = JSON.parse(git(`show HEAD:${f}`)); } catch { continue; }
  const cards = Array.isArray(doc) ? doc : Array.isArray(doc.cards) ? doc.cards : [];
  const before = baseCards(f);
  cards.forEach((c, i) => {
    const k = keyOf(c, i);
    const isChanged = !before.has(k) || before.get(k) !== JSON.stringify(c);
    const body = c.body || c.title || "";
    const hasQuote = String(c.quote || "").trim() !== "";
    if (!isChanged) {
      if (!hasQuote && hasDirection(body)) oldNoQuote++;
      if (!hasQuote && hasQuantifier(body)) oldNoQuoteQuant++;
      return;
    }
    scanned++;
    if (hasQuote) return;
    // البوابة تحكم على اللي **اتغيّر**، مش على اللي كان موجود قبل التغيير.
    // بطاقة فيها «كل» من الأصل واتغيّر رقم فيها: «كل» دَين قديم مش ادعاء جديد،
    // وعدّها فشل بيخلّي أي تحويل ميكانيكي (أرقام هندية · مدى بشرطة) مستحيل يعدّي.
    const prevBody = before.has(k) ? (JSON.parse(before.get(k)).body || JSON.parse(before.get(k)).title || "") : "";
    // قرار المالك (١٠ ديسمبر ٢٠٢٦): بطاقة `hidden` أو `merged_into` مش بتنشر،
    // فادعاء الاتجاه فيها مش بيوصل لطالب. البوابة بتحكم على المنشور.
    if (c.hidden === true || c.merged_into) { exemptHidden++; return; }
    // إعفاء الإرشاد: بطاقة مصدرها تعليق فريق المنصة (type = advisory، أو source_ref
    // بيبدأ بـ«إرشاد · تعليق فريق المنصة، مش نص الوثيقة») مفيش اقتباس ممكن يوجد لها،
    // لأن مفيش وثيقة تتقتبس منها. بوابة بتطلب اقتباس من وثيقة على بطاقة مصدرها إحنا
    // = بوابة مستحيلة النجاح، والطريق الوحيد لعدّيها هو تأليف اقتباس — وده أسوأ من الفشل.
    if (isGuidance(c)) { exemptGuidance++; return; }
    const dirNew = hasDirection(body) && !hasDirection(prevBody);
    const quantNew = hasQuantifier(body) && !hasQuantifier(prevBody);
    if (hasDirection(body) && !dirNew) oldNoQuote++;
    if (hasQuantifier(body) && !quantNew) oldNoQuoteQuant++;
    if (dirNew) problems.push(`${f} · ${c.unit_id || "?"}: ادعاء اتجاه بلا quote — «${String(body).slice(0, 70)}…»`);
    if (quantNew) quantProblems.push(`${f} · ${c.unit_id || "?"}: كلمة كمية بلا quote — «${String(body).slice(0, 70)}…»`);
  });
}
// حجم الدين على الشجرة كلها: كام بطاقة فيها كلمة اتجاه، وكام منهم عندهم quote.
// الرقمين مع بعض بيقولوا إن الدين مش بيزيد — والبوابة بتحكم على اللي بيتغير بس.
let allCards = 0, allDirection = 0, allWithQuote = 0, allComparative = 0, allQuant = 0, allQuantQuote = 0;
var exemptHidden = 0;
for (const f of files) {
  let doc;
  try { doc = JSON.parse(git(`show HEAD:${f}`)); } catch { continue; }
  const cards = Array.isArray(doc) ? doc : Array.isArray(doc.cards) ? doc.cards : [];
  for (const c of cards) {
    allCards++;
    const q = String(c.quote || "").trim();
    if (hasQuantifier(c.body || c.title)) { allQuant++; if (q) allQuantQuote++; }
    if (!hasDirection(c.body || c.title)) continue;
    allDirection++;
    if (hasComparative(c.body || c.title)) allComparative++;
    if (String(c.quote || "").trim()) allWithQuote++;
  }
}
console.log(`كوميت القياس: ${commit()}`);
console.log(`الدين على الشجرة: ${allCards} بطاقة`);
console.log(`  · فعل اتجاه: ${allDirection} (${allWithQuote} عندهم quote · ${allDirection - allWithQuote} بلا quote)`);
console.log(`  · كلمة كمية: ${allQuant} (${allQuantQuote} عندهم quote · ${allQuant - allQuantQuote} بلا quote)`);
console.log(`ومقارنات بس (أعلى/أقل/… بلا فعل اتجاه): ${allComparative} بطاقة — بتتعدّ للعِلم، مش بتحكم · ${WORDS_PATH} v${words.version || "?"}`);
for (const p of problems.slice(0, 15)) console.log(`✗ ${p}`);
if (problems.length > 15) console.log(`… و${problems.length - 15} غيرهم`);
console.log(`\nبطاقات اتفحصت (اتغيرت): ${scanned} في ${changed.length} ملف اتغير`);
console.log(`سطر معلوماتي: دَين قديم بلا quote مش محكوم — اتجاه ${allDirection - allWithQuote} · كمية ${allQuant - allQuantQuote} على الشجرة كلها · منهم في الملفات اللي اتفحصت: اتجاه ${oldNoQuote} · كمية ${oldNoQuoteQuant}`);
if (!changed.length) {
  console.log("RESULT: NOT_MEASURED — مفيش تغيير في نطاق البوابة (صفر ملف كاردات اتغير)");
  process.exit(0);
}
if (problems.length || quantProblems.length) {
  for (const p of quantProblems.slice(0, 10)) console.log(`✗ ${p}`);
  console.log(`RESULT: FAIL — ${problems.length} بطاقة اتجاه + ${quantProblems.length} بطاقة كمية بلا quote (${scanned} بطاقة متغيرة في ${changed.length} ملف)`);
  process.exit(1);
}
if (!scanned) { console.log("RESULT: NOT_MEASURED — مفيش تغيير في نطاق البوابة (ملفات اتغيرت بس مفيش بطاقة اتغيرت)"); process.exit(0); }
console.log(`RESULT: OK — ${scanned} بطاقة متغيرة اتفحصت · صفر اتجاه بلا quote · صفر كلمة كمية بلا quote`);
