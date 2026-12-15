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
// قرار المالك ١٤ ديسمبر ٢٠٢٦: البوابة بتقيس مدى كوميتات، فمش مسموح تقيس على شجرة موسخة.
{
  const dirty = execSync("git status --porcelain -- content/", { encoding: "utf8" }).trim();
  if (dirty) {
    console.log(`RESULT: NOT_MEASURED — محتوى الشجرة مش نضيف (${dirty.split("\n").length} ملف متغير تحت content/) والبوابة بتقيس مدى كوميتات. كومت الأول.`);
    process.exit(0);
  }
}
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
// قرار المالك ١٤ ديسمبر ٢٠٢٦: البوابة اللي بتطبع fatal وبتكمّل أسوأ من اللي بتفشل.
// لو مش قادر أحدد نسخة الأساس للملف (rename مثلًا)، البوابة بتفشل وتقول السبب.
const scopeErrors = [];
const baseCards = (f) => {
  const m = new Map();
  let existsInBase = true;
  try { execSync(`git cat-file -e ${base}:${f}`, { stdio: "ignore" }); } catch { existsInBase = false; }
  if (!existsInBase) return m; // الملف جديد في الأساس: كل بطاقاته جديدة
  try {
    const d = JSON.parse(git(`show ${base}:${f}`));
    const a = Array.isArray(d) ? d : Array.isArray(d.cards) ? d.cards : [];
    a.forEach((c, i) => m.set(keyOf(c, i), JSON.stringify(c)));
  } catch (e) {
    scopeErrors.push(`${f}: موجود في ${base} ومش قادر أقراه — نطاق المقارنة مش محدد (${String(e.message).split("\n")[0]})`);
  }
  return m;
};
let scanned = 0;
let oldNoQuote = 0;
let oldNoQuoteQuant = 0;
const problems = [];
let paraphrasedWithRef = 0;
let exemptGuidance = 0;
let exemptGap = 0;
const isGuidance = (c) => String(c.type || '').trim() === 'advisory' ||
  String(c.source_ref || '').trim().startsWith('إرشاد · تعليق فريق المنصة');

// قرار المالك ١٤ ديسمبر ٢٠٢٦: بطاقة إسنادها «إحالة داخلية» بتلخص فصلها، ومفيش صفحة
// مطبوعة تتقتبس منها. طلب اقتباس منها بيخلّي الناس تخترع اقتباس. فالسؤال بيتغيّر مكانه:
// كلمة الكمية في الملخص لازم تطابق عددًا في متن الفصل نفسه.
// قرار المالك ١٤ ديسمبر ٢٠٢٦: بطاقة الفجوة المعلنة بطبيعتها مالهاش اقتباس — المصدر مش عندنا.
// طلب اقتباس منها بيخلّي كل بطاقة فجوة فيها كلمة عادية تفشل، والمخرج الوحيد هو شيل الكلمات
// عشان تعدّي. الإعفاء ده **إعفاء من الاقتباس مش إعفاء من الإعلان**: الحقل نفسه هو الإعلان.
// القياس على الشجرة (١٤/١٢): ١٠٦٤ بطاقة كمية بلا quote كلهم فجوة · ٢٨٨ اتجاه بلا quote كلهم فجوة · صفر غير فجوة.
const isDeclaredGap = (c) => ['none', 'unverified'].includes(String(c.verified_by || '').trim()) ||
  ['absence', 'advisory'].includes(String(c.type || '').trim());
const isInternalRef = (c) => String(c.source_ref || '').trim().startsWith('إحالة داخلية');
const NUM_WORDS = { 'واحدة': 1, 'واحد': 1, 'اثنان': 2, 'اثنتان': 2, 'اثنين': 2, 'ثلاث': 3, 'ثلاثة': 3,
  'أربع': 4, 'أربعة': 4, 'خمس': 5, 'خمسة': 5, 'ست': 6, 'ستة': 6, 'سبع': 7, 'سبعة': 7,
  'ثماني': 8, 'ثمانية': 8, 'تسع': 9, 'تسعة': 9, 'عشر': 10, 'عشرة': 10 };
const AR_DIGITS = { '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9 };
const arToLatin = (t) => String(t || '').replace(/[٠-٩]/g, (d) => String(AR_DIGITS[d]));
const NOUN_RX = /(?:^|[^\u0621-\u064A])([\u0621-\u064A]{2,})\s+([\u0621-\u064A]{2,})/;
/** ادعاءات الكمية في نص: [{n, noun, phrase}] — الرقم من كلمة عدد أو رقم. */
function quantityClaims(text) {
  const out = [];
  const clean = arToLatin(String(text || ''));
  // «وأربع حالات فشل»: حرف العطف ملزوق بالعدد، فلازم يتسمح بيه قبل الكلمة.
  const rxw = new RegExp(`(?:^|[^${'\\u0621-\\u064A'}]|[وف])(?:${Object.keys(NUM_WORDS).join('|')})\\s+([\\u0621-\\u064A]{3,})(?:\\s+([\\u0621-\\u064A]{3,}))?`, 'g');
  let m;
  while ((m = rxw.exec(clean))) {
    const word = m[0].replace(/^[^\u0621-\u064A]/, '');
    const nw = Object.keys(NUM_WORDS).find((w) => word.startsWith(w))
      || Object.keys(NUM_WORDS).find((w) => word.replace(/^[وف]/, '').startsWith(w));
    if (!nw) continue;
    const nouns = [m[1], m[2]].filter(Boolean).map((x) => x.replace(/^ال/, ''));
    out.push({ n: NUM_WORDS[nw], noun: nouns[0], nouns, phrase: `${nw} ${nouns.join(' ')}` });
  }
  const rxd = /(?:^|[^ء-ي])([0-9]{1,2})\s+([ء-ي]{3,})/g;
  while ((m = rxd.exec(clean))) {
    const n = Number(m[1]);
    if (n >= 2 && n <= 40) out.push({ n, noun: m[2].replace(/^ال/, ''), phrase: `${m[1]} ${m[2]}` });
  }
  return out;
}
/** يتحقق إن كلمة الكمية ليها مقابل في متن الفصل: عدد بطاقات الفصل اللي فيها الاسم >= الرقم. */
function claimBackedByChapter(claim, chapterCards, self) {
  const rxs = (claim.nouns || [claim.noun]).map((w) => new RegExp(`(?<![${'\\u0621-\\u064A'}])${w}(?![${'\\u0621-\\u064A'}])`));
  // البطاقة نفسها بتتعد: ملخص «أربع حالات فشل» هو واحد من الأربعة، مش برّاهم.
  let hits = 0;
  for (const c of chapterCards) {
    const t = `${c.title || ''} ${c.body || ''}`;
    if (rxs.some((r) => r.test(t))) hits++;
  }
  return { ok: hits >= claim.n, hits };
}
const quantProblems = [];
let internalQuant = 0, internalQuantOk = 0;
const internalProblems = [];
const internalNeedsEye = [];
const volInternal = new Map();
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
    // ١٥ ديسمبر ٢٠٢٦ (قرار المالك): المنصة خيرية، والمعلومة ترجع **بصياغتنا** مش كنص منقول.
    // فبطاقة مصدرها محفوظ الحقوق/غير مرخّص **مينفعش** يبقى معاها اقتباس حرفي — الشرط بقى
    // مستحيل مش صارم. البديل المسجَّل: `quote_removed` مكتوب + إسناد كامل (كود + صفحة مطبوعة)،
    // والقارئ يقدر يروح للصفحة بنفسه. من غير الإسناد الكامل البطاقة تفضل فاشلة.
    const declaredParaphrase = String(c.quote_removed || "").trim() !== "";
    const fullRef = /كود\s*[0-9\u0660-\u0669]+/.test(String(c.source_ref || ""))
      && /ص\s*[0-9\u0660-\u0669]/.test(String(c.source_ref || ""));
    // شرط المالك: الإسناد بيثبت إن الصفحة موجودة، مش إن المعلومة عليها. فالباب ده مقفول
    // على بطاقة معاها `info_on_page` — إقرار المراجع إنه قرا الصفحة المطبوعة ولقى المعلومة عليها.
    const reviewed = /بالعين|بالعَين|قرأتها|قرأت الصفحة/.test(String(c.info_on_page || ""));
    if (declaredParaphrase && fullRef && reviewed) { paraphrasedWithRef++; return; }
    // قرار المالك (١٠ ديسمبر ٢٠٢٦): بطاقة `hidden` أو `merged_into` مش بتنشر،
    // فادعاء الاتجاه فيها مش بيوصل لطالب. البوابة بتحكم على المنشور.
    if (c.hidden === true || c.merged_into) { exemptHidden++; return; }
    // إعفاء الإرشاد: بطاقة مصدرها تعليق فريق المنصة (type = advisory، أو source_ref
    // بيبدأ بـ«إرشاد · تعليق فريق المنصة، مش نص الوثيقة») مفيش اقتباس ممكن يوجد لها،
    // لأن مفيش وثيقة تتقتبس منها. بوابة بتطلب اقتباس من وثيقة على بطاقة مصدرها إحنا
    // = بوابة مستحيلة النجاح، والطريق الوحيد لعدّيها هو تأليف اقتباس — وده أسوأ من الفشل.
    if (isGuidance(c)) { exemptGuidance++; return; }
    if (isDeclaredGap(c)) { exemptGap++; return; }
    if (isInternalRef(c)) {
      const claims = quantityClaims(body);
      for (const cl of claims) {
        internalQuant++;
        const res = claimBackedByChapter(cl, cards, c);
        if (res.ok) internalQuantOk++;
        else internalNeedsEye.push(`${f} · ${c.unit_id || "?"}: «${cl.phrase}» والفصل فيه ${res.hits} بطاقة بالموضوع — محتاج عين`);
      }
      return;
    }
    if (hasDirection(body)) problems.push(`${f} · ${c.unit_id || "?"}: ادعاء اتجاه بلا quote — «${String(body).slice(0, 70)}…»`);
    if (hasQuantifier(body)) quantProblems.push(`${f} · ${c.unit_id || "?"}: كلمة كمية بلا quote — «${String(body).slice(0, 70)}…»`);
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
for (const f of files) {
  let doc;
  try { doc = JSON.parse(git(`show HEAD:${f}`)); } catch { continue; }
  const cards = Array.isArray(doc) ? doc : Array.isArray(doc.cards) ? doc.cards : [];
  const v = (f.match(/encyclopedia\/(v\d+)\//) || [])[1] || "?";
  const cur = volInternal.get(v) || { total: 0, internal: 0 };
  cur.total += cards.length;
  cur.internal += cards.filter((c) => isInternalRef(c) && !c.hidden && !c.merged_into).length;
  volInternal.set(v, cur);
}
for (const [v, x] of [...volInternal.entries()]) {
  if (x.total && x.internal / x.total > 0.3) {
    console.log(`WARN ${v}: ${x.internal} من ${x.total} بطاقة إسنادها إحالة داخلية (${Math.round((x.internal / x.total) * 100)}%) — المجلد مكتوب مش مقتبس`);
  }
}
console.log(`كلمة كمية بإحالة داخلية: ${internalQuant} · منها ${internalQuantOk} متحققة من الفصل · ${internalNeedsEye.length} من ${internalQuant} محتاجة عين`);
{
  const eye = internalNeedsEye.map((x) => String(x).split(":")[0]).join("\n");
  fs.writeFileSync("docs/quantity-eyes.txt", "# بطاقات فيها كلمة كمية بإحالة داخلية ومحتاجة عين — البوابة بتكتب الملف كل بناء.\n" + (eye ? eye + "\n" : ""));
}
// قرار المالك ١٤ ديسمبر ٢٠٢٦: قاعدة بتفشّل على تخمين بتعلّم الناس يتجاهلوا البوابة.
// «١٩ سطرًا» و«٨ فصول» مش عدد بطاقات، فمقارنتها بعدد البطاقات تخمين — بتتطبع للمراجعة، مش FAIL.
for (const p of internalNeedsEye.slice(0, 10)) console.log(`· ${p}`);
for (const e of scopeErrors.slice(0, 10)) console.log(`✗ نطاق المقارنة: ${e}`);
console.log(`\nبطاقات اتفحصت (اتغيرت): ${scanned} في ${changed.length} ملف اتغير`);
console.log(`معفيون (بطاقة فجوة معلنة: verified_by none/unverified أو type absence/advisory): ${exemptGap} · إعفاء الإرشاد: ${exemptGuidance}`);
console.log(`سطر معلوماتي: دَين قديم بلا quote مش محكوم — اتجاه ${allDirection - allWithQuote} · كمية ${allQuant - allQuantQuote} على الشجرة كلها · منهم في الملفات اللي اتفحصت: اتجاه ${oldNoQuote} · كمية ${oldNoQuoteQuant}`);
if (!changed.length) {
  console.log("RESULT: NOT_MEASURED — مفيش تغيير في نطاق البوابة (صفر ملف كاردات اتغير)");
  process.exit(0);
}
if (scopeErrors.length) {
  for (const e of scopeErrors.slice(0, 10)) console.log(`✗ نطاق المقارنة: ${e}`);
  console.log(`RESULT: FAIL — نطاق المقارنة مش محدد (${scopeErrors.length} ملف). البوابة مش هتعدّي على الحظ.`);
  process.exit(1);
}
if (problems.length || quantProblems.length) {
  for (const p of quantProblems.slice(0, 10)) console.log(`✗ ${p}`);
  for (const p of internalProblems.slice(0, 10)) console.log(`✗ ${p}`);
  console.log(`RESULT: FAIL — ${problems.length} بطاقة اتجاه + ${quantProblems.length} بطاقة كمية بلا quote + ${internalProblems.length} كمية في ملخص مش مطابقة للفصل (${scanned} بطاقة متغيرة في ${changed.length} ملف)`);
  process.exit(1);
}
if (!scanned) { console.log("RESULT: NOT_MEASURED — مفيش تغيير في نطاق البوابة (ملفات اتغيرت بس مفيش بطاقة اتغيرت)"); process.exit(0); }
console.log(`بطاقات مصدرها محفوظ الحقوق وبصياغتنا مع إسناد كامل: ${paraphrasedWithRef}`);
console.log(`RESULT: OK — ${scanned} بطاقة متغيرة اتفحصت · صفر اتجاه بلا quote · صفر كلمة كمية بلا quote · معفيون كفجوة معلنة: ${exemptGap}`);
