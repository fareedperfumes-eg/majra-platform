#!/usr/bin/env node
/**
 * check-card-keys.mjs — بوابة مفاتيح بطاقات الموسوعة.
 *
 * السبب: `quote_visual_verified` (مفتاح مكتوب غلط) عاش على ٧ بطاقات، شايل رقم صفحة،
 * ومفيش ولا سطر في scripts/ بيعرفه. يعني إعفاء بصري غير مرئي للبوابات: مش بيتعدّ،
 * ومش بيتفتح عليه حارس صورة الدليل. مفتاح غلط في الإملاء = إعفاء بلا دليل وبلا عدّاد.
 *
 * الحكم: أي مفتاح في أي cards.json مش في المخطط = FAIL. والحقول الإلزامية لازم تكون موجودة.
 * `unknown` مش حالة مقبولة — المكان اللي الغلط بيتخبى فيه.
 */
import fs from "node:fs";
import { emitCoverage } from "./lib/gate-coverage.mjs";
import path from "node:path";

const ROOT = process.cwd();
const ENC = path.join(ROOT, "content/encyclopedia");

/* المخطط: كل مفتاح مسموح ووظيفته. مفتاح جديد يدخل هنا بقرار، مش يظهر في البيانات بالغلط. */
const SCHEMA = {
  // إلزامية في كل بطاقة
  unit_id: "المعرّف",
  type: "نوع البطاقة",
  title: "العنوان",
  body: "المتن",
  verified_by: "حالة التحقق",
  source_ref: "الإسناد",
  // وصف الوثيقة الخارجية اللي البطاقة بتشاور عليها (٤ بطاقات، ٢٠ ديسمبر ٢٠٢٦)
  external_date: "تاريخ الوثيقة الخارجية",
  external_type: "نوع الوثيقة الخارجية (بيان جهة · ورقة محكّمة · خبر)",
  external_issuer: "جهة إصدار الوثيقة الخارجية",
  external_url: "رابط الوثيقة الخارجية",
  // الاقتباس والتحقق
  quote: "نص الاقتباس",
  quote2: "اقتباس ثانٍ",
  quote_form: "صيغة الاقتباس",
  verify_quote: "اقتباس للتحقق",
  quote_verified_visual: "الإعفاء البصري {note, page, image}",
  visual_hidden: "الصورة ممنوع تنشر على الموقع العام (ترخيص المصدر مش صريح) — قرار المالك ١٨ ديسمبر ٢٠٢٦",
  visual_hidden_reason: "سبب إخفاء الصورة: الترخيص مش صريح بالسماح بإعادة النشر",
  verified_at: "تاريخ التحقق (YYYY-MM-DD) — إجباري لأي verified_by غير none/unverified/gap",
  verified_by_who: "مين أكد: writer · library · platform · وكيل بالاسم — إجباري مع verified_at",
  visual_evidence_missing: "قالب: كان مكتوب page_image ومفيش صورة في الشجرة — السبب مكتوب والبطاقة اتحوّلت unverified",
  needs_page_relocation: "الصفحة المذكورة في البطاقة مش فيها اللي البطاقة بتقوله — محتاجة إعادة تحديد صفحة (مش اقتباس ناقص)",
  source_file_state: "حالة ملف المصدر على جهاز المنصة: on_disk · not_on_disk (قرار المالك ١٧ ديسمبر ٢٠٢٦)",
  source_file_note: "نص توضيحي لمصدر مش على القرص — الصورة دليل والمصدر مش متاح للتأكيد",
  gap_reason: "سبب الفجوة المعلنة — مقروء للقارئ، مع verified_by=gap (١٧ ديسمبر ٢٠٢٦)",
  quote_kind: "نوع الاقتباس: original · supporting · supporting-partial — ١٧ ديسمبر ٢٠٢٦",
  ref: "المرجع المختصر",
  // حقول v13 (استيراد ١٤ ديسمبر ٢٠٢٦): المعرّف مكرر في id، والموقع في volume/chapter،
  // واسم الفصل في chapter_title. معلنة هنا عشان البوابة متعدّهاش كـ«مش معروفة».
  id: "المعرّف (نسخة v13 من unit_id)",
  volume: "المجلد (v13)",
  chapter: "الفصل (v13)",
  chapter_title: "عنوان الفصل (v13)",
  // إسناد المجال بالبطاقة (قرار المالك ١٤ ديسمبر ٢٠٢٦): البطاقة اللي مجالها
  // مبيتقراش من الكود ولا من عنوان الفصل تعلنه بنفسها مع مسنده.
  domain: "المجال (إعلان بالبطاقة)",
  domain_rule: "قاعدة الإسناد: body · code · chapter-title · volume",
  domain_basis: "مسند الإعلان بالحرف",
  // العرض
  figure: "الشكل",
  figure_publishable: "الشكل قابل للنشر",
  // التصنيف والقياس
  derivation: "منشأ المضمون",
  // حقول v15 (تحلية، ١٥ ديسمبر ٢٠٢٦): حالة الاقتباس (pending_quote) · رقم مثبَّت ·
  // تفصيل الحساب {inputs, operation, source} — معلنة عشان متتقراش «مش معروفة».
  quote_status: "حالة الاقتباس (pending_quote)",
  // ١٥ ديسمبر ٢٠٢٦: قرار إزالة الاقتباسات لأسباب ترخيصية سجّل أثر القرار على البطاقة نفسها
  // (نص السبب)، و`derivation_inputs` هو معطيات الحساب لبطاقة مشتقة. الحقلان بيانات
  // بنيوية مقصودة، مش مفاتيح شاذة — معلنة عشان البوابة تقيس الشاذ فعلًا.
  quote_removed: "سبب إزالة الاقتباس (أثر قرار ترخيصي)",
  info_on_page: "إقرار إن المراجع قرا الصفحة المطبوعة ولقى المعلومة عليها (قرار المالك ١٥ ديسمبر ٢٠٢٦)",
  derivation_inputs: "معطيات الحساب لبطاقة مشتقة",
  fixed: "قيمة مثبَّتة (fixed)",
  derived: "تفصيل الحساب {inputs, operation, source}",
  value_currency_note: "عملة/سنة الرقم المالي (شريحة على البطاقة، مش ادعاء متكرر في المتن)",
  computed_note: "تنبيه أن الرقم محسوب على معطيات الصفحة (شريحة، مش ادعاء متكرر في المتن)",
  numbers_covered_by: "الأرقام مشمولة بـ",
  needs_eye: "محتاج عين",
  // شريط أصل البطاقة على الصفحة (قرار المالك ١٤ ديسمبر ٢٠٢٦): تلات حالات، كل واحدة شكلها ولونها وعدّادها.
  needs_source: "اسم الوثيقة المطلوبة (شريط «فجوة معلنة»، حدود متقطعة)",
  computed_value: "الصيغة المحسوبة عندنا (شريط «محسوب»، حدود مصمتة)",
  chat_source: "من الشات {date, href} (شريط «من الشات» + لينك الأصل)",
  authored_basis: "إعلان أصل رقم البطاقة المؤلَّفة: own_measurement · own_plan · exercise_data · computed (قرار المالك ١٤ ديسمبر ٢٠٢٦)",
  legacy_source_ref: "الإسناد القديم محفوظ بعد تحويل الإحالة الداخلية (قرار المالك ١٤ ديسمبر ٢٠٢٦)",
  needs_eye_reason: "سبب الحاجة لعين",
  authored_addendum: "إضافة مؤلَّفة",
  scope: "نطاق إثبات الغياب",
  scanned: "المفحوص",
  terms: "المصطلحات المفحوصة",
  method: "الطريقة",
  section: "القسم",
  source_kind: "نوع المصدر",
  page_kind: "نوع الصفحة",
  source_error: "خطأ في المصدر",
  source_practice: "مصدر الممارسة",
  supporting_evidence: "دليل مساند",
  scanned_source: "المصدر المفحوص",
  support: "درجة السند",
  status: "حالة",
  note: "ملاحظة",
  // حركة البطاقات
  moved_from: "نُقلت من",
  moved_to: "نُقلت إلى",
  moved_on: "تاريخ النقل",
  merged_into: "مدموجة في",
  hidden: "مخفية من النشر",
  // قديمة
  visual_verified: "⚠ اسم قديم للإعفاء البصري — يُستبدل بـquote_verified_visual",
};

const REQUIRED = ["unit_id", "type", "title", "body", "verified_by"];
/* source_ref إلزامي إلا في `advisory`: بطاقة إرشاد مالهاش إسناد بحكم النوع،
   وbuild-encyclopedia بيرفض أي advisory معاها source_ref. */
const REQUIRES_SOURCE = (c) => c.type !== "advisory";

const unknown = new Map();
const missing = new Map();
const counts = new Map();
let files = 0, cards = 0;

for (const vol of fs.readdirSync(ENC).filter((d) => /^v\d+$/.test(d))) {
  const vdir = path.join(ENC, vol);
  // كل مجلد فيه cards.json — مش ch\d+ بس: v4 فيه apxA وapxB، والبوابة اللي بتفوّتهم
  // بتقول «كل المفاتيح سليمة» وهي شايفاها ٩١٦٩ من ٩٢٢٦.
  for (const ch of fs.readdirSync(vdir).filter((d) => fs.existsSync(path.join(vdir, d, "cards.json")))) {
    const f = path.join(vdir, ch, "cards.json");
    if (!fs.existsSync(f)) continue;
    files += 1;
    const doc = JSON.parse(fs.readFileSync(f, "utf8"));
    if (!doc || !Array.isArray(doc.cards)) { console.log(`✗ ${vol}/${ch}: مش فيه cards[]`); continue; }
    for (const c of doc.cards) {
      cards += 1;
      for (const k of Object.keys(c)) {
        counts.set(k, (counts.get(k) || 0) + 1);
        if (!(k in SCHEMA)) {
          if (!unknown.has(k)) unknown.set(k, []);
          if (unknown.get(k).length < 8) unknown.get(k).push(c.unit_id);
        }
      }
      const req = REQUIRES_SOURCE(c) ? [...REQUIRED, "source_ref"] : REQUIRED;
      for (const k of req) {
        if (!(k in c)) {
          if (!missing.has(k)) missing.set(k, []);
          if (missing.get(k).length < 8) missing.get(k).push(c.unit_id);
        }
      }
    }
  }
}

/* المفتاح القديم `visual_verified`: دَين مسجّل بسقف اتجاه واحد.
   مسجّل = WARN مطبوع بسببه. مش مسجّل = FAIL. مسجّل ومش موجود = FAIL (لازم ينزل من الملف). */
const LEGACY_FILE = path.join(ROOT, "docs/legacy-visual-verified.txt");
const legacyReg = fs.existsSync(LEGACY_FILE)
  ? fs.readFileSync(LEGACY_FILE, "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((l) => l.split("|")[0].trim())
  : [];
const legacyRegSet = new Set(legacyReg);
const legacyCards = [];
for (const vol of fs.readdirSync(ENC).filter((d) => /^v\d+$/.test(d))) {
  const vdir = path.join(ENC, vol);
  for (const ch of fs.readdirSync(vdir).filter((d) => fs.existsSync(path.join(vdir, d, "cards.json")))) {
    for (const c of JSON.parse(fs.readFileSync(path.join(vdir, ch, "cards.json"), "utf8")).cards) {
      if ("visual_verified" in c) legacyCards.push(c.unit_id);
    }
  }
}
const legacyUnregistered = legacyCards.filter((u) => !legacyRegSet.has(u));
const legacyStale = legacyReg.filter((u) => !legacyCards.includes(u));
for (const u of legacyCards) {
  const line = fs.existsSync(LEGACY_FILE) ? fs.readFileSync(LEGACY_FILE, "utf8").split("\n").find((l) => l.trim().startsWith(u + " |")) : null;
  console.log(`WARN اسم قديم: ${u} — ${line ? line.split("|").slice(1).join("|").trim() : "غير مسجّل"}`);
}

if (legacyUnregistered.length) {
  console.log(`✗ مفتاح قديم مش مسجّل: ${legacyUnregistered.join(" · ")} — سجّله في docs/legacy-visual-verified.txt بسبب، أو حوّله`);
}
if (legacyStale.length) {
  console.log(`✗ سطر مسجّل ومش موجود: ${legacyStale.join(" · ")} — لازم ينزل من docs/legacy-visual-verified.txt`);
}
if (unknown.size || missing.size || legacyUnregistered.length || legacyStale.length) {
  for (const [k, ids] of unknown) console.log(`✗ مفتاح مش في المخطط: ${k} — ${ids.join(" · ")}`);
  for (const [k, ids] of missing) console.log(`✗ حقل إلزامي غايب: ${k} — ${ids.join(" · ")}`);
  console.log(`RESULT: FAIL — ${unknown.size} مفتاح مش معروف · ${missing.size} حقل إلزامي غايب · ${legacyUnregistered.length} قديم مش مسجّل · ${legacyStale.length} سطر مش مطابق · ${cards} بطاقة في ${files} ملف`);
  process.exit(1);
}
emitCoverage({ gate: "card-keys", measured: cards, total: cards, status: "ok" });
console.log(`RESULT: OK — ${cards} بطاقة في ${files} ملف · كل المفاتيح في المخطط (${Object.keys(SCHEMA).length} مفتاح) · صفر مفتاح مش معروف · دَين قديم مسجّل: ${legacyCards.length} من ${legacyReg.length}`);
