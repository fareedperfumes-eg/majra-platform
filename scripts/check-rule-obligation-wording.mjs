// شرط على البطاقة الجديدة، مش كاشف للوسم الغلط القديم.
// الاسم مقصود: البوابة بتطلب إن متن `rule` يكتب الإلزام بكلمة صريحة.
// مش بتكشف الوسم الغلط القديم — الفحص على الـ٩ المحكومين في docs/tag-audit-39.md
// طلّع صفر: ولا واحدة منهم (لا الغلط ولا السليم) فيها كلمة من القايمة، لأن متونهم وصفية.
// الوسم نفسه حكمه السؤال الحاكم: لو القارئ خالف البطاقة، فيه حاجة «بتتحصّل»؟
// لو أيوه → rule. لو لأ → concept. والمعادلة لوحدها مش إلزام.
// وسقف مش حيطة: الدين القديم متسجّل في docs/rule-obligation-wording-baseline.txt،
// والبوابة بتفشّل البطاقة الجديدة بس، وبتنزل بالرقم لوحدها لما حد يصلّح.
import fs from "node:fs";
import { emitCoverage } from "./lib/gate-coverage.mjs";
import { parseCsvLine } from "./lib/csv.mjs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = process.cwd();
const SELF = "scripts/check-rule-obligation-wording.mjs";
const BASELINE = "docs/rule-obligation-wording-baseline.txt";
// كلمات الإلزام المقبولة: يجب · لا يجوز · يمنع · مسموح · حد أقصى/أدنى (بصيغة التعريف كمان)
// · شرط · لا يزيد · لا يقل · «استخدم X لا Y».
// ١١ ديسمبر ٢٠٢٦: اتضافت أفعال الإلزام بصيغة النقل عن الوثيقة (توجب · تشترط · يلزم · تلزم)
// لأن البوابة كانت بترفض بطاقات صح مكتوبة «توجب الوثيقة …». مش توسيع للتغطية: دي نفس «يجب» في صوت النقل.
// وكل توسيع تاني بيدّي إحساس كاذب بالتغطية.
// قرار المشرف (main) ١٤ ديسمبر ٢٠٢٦: «من الضروري» · «ينبغي» · «لا بد»/«لابد» صيغ إلزام صريحة.
// «مقصود» (نية) و«أفضل طريقة» (توصية) مش إلزام — اتشالوا بعد مراجعة المالك.
// ١٥ ديسمبر ٢٠٢٦ — صيغ إلزام صريحة كانت البوابة بتفشلها وهي نفس معنى اللي في القايمة:
//   «لا تقل / لا تزيد» (المؤنث من لا يقل/لا يزيد — نفس الكلمة، تصريف تاني)
//   «اكتب / سجّل / اذكر» (فعل أمر صريح)
//   «لا يُخلط / لا تُخلط» (نهي صريح = لا يجوز)
//   «على الأقل / على الأكثر» (حد أدنى/أقصى مكتوب بصيغة تانية)
// مفيش توسيع تاني: أي حاجة مش إلزام صريح بتتغيّر وسومها لـconcept، مش البوابة.
// ١٧ ديسمبر ٢٠٢٦ — قرار المشرف (main): توسيع القايمة بالصيغ اللي البوابة كانت بتفشل بيها بطاقات سليمة.
//   «لازم» (٤٣ بطاقة) · «ممنوع» (٣) · «إلزامي/إلزام/ملزم» (١٣) · «يوجب» (١٠) · «ضروري/ضرورة» (٨)
//   و«محظور/يحظر» (١) — نفس معنى «لا يجوز» و«يجب»، والفرق في الكلمة مش في الحكم.
//   الدليل: ٧٢ بطاقة كانت بتتحسب دَينًا وفيها صياغة إلزام صريحة. تعديل البوابة = صفر تغيير محتوى،
//   وتعديل ٧٢ بطاقة سليمة عشان ترضي كلمة ناقصة في سكربت = تسجيل عيب مش إصلاحه.
//   القياس بعد التوسيع في docs/rule-obligation-triage.md §٢.
const OBLIGATION = /يجب|توجب|يوجب|تشترط|يلزم|تلزم|لا يجوز|يمنع|مسموح|(?:ال)?حد\s*(?:ال)?أقصى|(?:ال)?حد\s*(?:ال)?أدنى|شرط|لا\s*يزيد|لا\s*يقل|لا\s*تزيد|لا\s*تقل|استخدم[^.]{0,60}\sلا\s|من الضروري|ينبغي|لابد|لا بد|(?:تقرر|تحدد|تعلن|تحذر|تفرض|تنص)\s+الوثيقة|تعلن\s+الوثيقة\s+سياسة|(?:^|[\s؛،.])(?:اكتب|سجّل|اذكر)\s|لا\s*(?:ي|ت)[\u064B-\u0652]?خلط|لا\s*(?:ي|ت)[\u064B-\u0652]?نقل|على\s*الأقل|على\s*الأكثر|(?:^|[\s؛،.])(?:تأكد|تحقق|راجع|احسب)\s|(?:ي|ت)حتاج\s*إلى|لا\s*تُطبَّق|لا\s*تطبق|لا\s*يُستخدم|لا\s*تُستخدم|لا\s*يستخدم|لا\s*يُعتمد|لا\s*تُعتمد|ممنوع|محظور|يُحظر|يحظر/;

// ١٧ ديسمبر ٢٠٢٦ — قرار المشرف (main): الكلمات المضافة بتتطابق بحاجز نفي في دالة،
// فـ«لا  لازم» (مسافتين) و«مش\nلازم» و«بلا لازم» كلهم نفي مش إلزام.
// ١٨ ديسمبر ٢٠٢٦ — قرار المشرف (main): «وجب» تتضاف، واحدة بس، بدليل من عيّنة الـ٥٠:
//   V4.5.031 «فإن أُريد أثر متبقٍ للكلور وجب إضافته بعد الكربون» — قاعدة مكتوبة صح بكلمة إلزام
//   مش في القايمة. الحاجز (?<!م) بيمنع «موجب» (معامل موجب) إنها تتقري إلزام.
//   القايمة بتكبر بالدليل من عيّنة، مش بالتخمين.
const OBLIGATION_ADDED = /(?<!م)وجب|لازم|ممنوع|محظور|يحظر|إلزامي|إلزام|ملزم|يتعين|ضروري|ضرورة|يوجب/;
const NEG_TAIL = /(?:لا|مش|غير|ليس)\s*$/;
function hasObligation(text) {
  if (OBLIGATION.test(text)) return true;
  const re = new RegExp(OBLIGATION_ADDED.source, "g");
  let m;
  while ((m = re.exec(text))) {
    if (!NEG_TAIL.test(text.slice(Math.max(0, m.index - 10), m.index))) return true;
  }
  return false;
}

// ١٥ ديسمبر ٢٠٢٦: «جديد» يعني الصياغة (type + title + body) اتغيّرت، مش أي حقل. تصحيح إسناد
// (source_ref · verified_by · info_on_page) كان بيخلّي بطاقة قديمة «جديدة» وبيطلّع إنذار كاذب.
function wordingFp(c) {
  return crypto.createHash("sha1").update(JSON.stringify({ type: "rule", title: c.title || "", body: c.body || "" })).digest("hex").slice(0, 16);
}
const vols = fs.readdirSync(path.join(ROOT, "content/encyclopedia")).filter((d) => /^v\d+$/.test(d));
const offenders = [];
const byVol = new Map();
const unreadable = [];
let totalCards = 0;
let rules = 0;
for (const v of vols.sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))) {
  const vd = path.join(ROOT, "content/encyclopedia", v);
  for (const ch of fs.readdirSync(vd)) {
    const f = path.join(vd, ch, "cards.json");
    if (!fs.existsSync(f)) continue;
    let doc;
    try { doc = JSON.parse(fs.readFileSync(f, "utf8")); } catch { unreadable.push(`${v}/${ch}`); console.log(`NOMES ${v}/${ch}. cards.json مش مقروء`); continue; }
    if (Array.isArray(doc.cards)) totalCards += doc.cards.length;
    for (const c of doc.cards || []) {
      if (String(c.type || "").trim() !== "rule") continue;
      rules += 1;
      // ١٥ ديسمبر ٢٠٢٦: الإلزام ممكن يكون مكتوب في العنوان («لا تقل عن … ولا تزيد على …»)
      // والمتن يشرحه — البوابة بتقرا صياغة البطاقة كلها، عنوان + متن، مش المتن لوحده.
      if (hasObligation(`${c.title || ""} ${c.body || ""}`)) continue;
      offenders.push({ id: c.unit_id, fp: wordingFp(c) });
      byVol.set(v, (byVol.get(v) || 0) + 1);
    }
  }
}
if (unreadable.length) notMeasured("check-rule-obligation-wording", `ملفات بطاقات مش مقروءة — السقف مش هيتقاس على كل المجلدات`, { count: unreadable.length, sample: unreadable });
if (!rules) notMeasured("check-rule-obligation-wording", "صفر بطاقة rule مقروءة — البوابة ماقاستش حاجة");
// المفتاح بصمة متن مش معرّف: الترقيم بيغيّر unit_id ومش بيغيّر متن البطاقة.
const cur = offenders.map((o) => o.fp).sort();
const curIdByFp = new Map(offenders.map((o) => [o.fp, o.id]));
const bfile = path.join(ROOT, BASELINE);
const base = fs.existsSync(bfile)
  ? fs.readFileSync(bfile, "utf8").split(/\r?\n/).map((s) => s.trim()).filter((s) => s && !s.startsWith("#"))
  : [];
// دَين معلن بالاسم: كل بطاقة بصف فيه سببها، وبتتطبع كل بناء. مش سقف مرفوع —
// السقف فضل 1830، والدَين الجديد بيتقال بالاسم واحد واحد.
const declaredDebt = new Map();
try {
  const dp = path.join(ROOT, "docs/rule-obligation-debt.csv");
  const dt = fs.readFileSync(dp, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
  for (const line of dt.slice(1)) { const id = parseCsvLine(line)[0].trim(); if (/^V\d+\.\d+\.\d+$/.test(id)) declaredDebt.set(id, parseCsvLine(line)[2] || ""); }
} catch { /* مفيش ملف: صفر دَين معلن */ }
const baseSet = new Set(base);
const freshAll = cur.filter((u) => !baseSet.has(u)).map((fp) => curIdByFp.get(fp) || fp);
const fresh = freshAll.filter((id) => !declaredDebt.has(id));
const freshDeclared = freshAll.filter((id) => declaredDebt.has(id));
const fixed = base.filter((u) => !cur.includes(u));
const baseIdByFp = new Map();
const HEAD = "# سقف الدين: بطاقات type=rule بلا كلمة إلزام صريحة (يجب · توجب · تشترط · يلزم · لا يجوز · يمنع · مسموح · حد أقصى/أدنى · شرط · لا يزيد · لا يقل · «استخدم X لا Y»).\n# البوابة بتفشّل أي بطاقة جديدة فوق السقف، وبتنزل بالرقم لوحدها لما حد يصلّح. البوابة شرط على البطاقة الجديدة، مش كاشف للوسم الغلط القديم — حكم الوسم للسؤال الحاكم: لو مخالفة القارئ بتحصّل حاجة → rule، وإلا concept.";

console.log(`دَين صياغة الإلزام المعلن بالاسم: ${freshDeclared.length} بطاقة (docs/rule-obligation-debt.csv)${freshDeclared.length ? " — " + freshDeclared.join(" · ") : ""}`);
console.log(`▶ بوابة صياغة الإلزام في rule · ${rules} بطاقة rule · ${cur.length} بلا كلمة إلزام · السقف المسجل ${base.length}`);
if (byVol.size) console.log(`  التوزيع: ${[...byVol.entries()].map(([v, n]) => `${v} ${n}`).join(" · ")}`);

if (!base.length) {
  fs.writeFileSync(bfile, HEAD + "\n" + cur.join("\n") + "\n");
  console.log(`OK · السقف اتأسس: ${cur.length} بطاقة دين قديم · أي بطاقة جديدة فوقهم = FAIL`);
  console.log(`RESULT: OK (baseline-new ${cur.length}) (${SELF} on commit ${commit()} · checker ${sha()})`);
  process.exit(0);
}
if (fresh.length) {
  console.log(`FAIL · بطاقة rule جديدة بلا كلمة إلزام: ${fresh.slice(0, 40).join(" · ")}${fresh.length > 40 ? ` … و${fresh.length - 40}` : ""}`);
  console.log(`  السؤال قبل التصليح: فيه حاجة بتتحصّل لو القارئ خالف البطاقة؟ لو لأ، الوسم الصح concept مش rule.`);
  console.log(`RESULT: FAIL (new ${fresh.length}) (${SELF} on commit ${commit()} · checker ${sha()})`);
  process.exit(1);
}
if (cur.length < base.length) {
  fs.writeFileSync(bfile, HEAD + "\n" + cur.join("\n") + "\n");
  console.log(`OK · السقف نزل: ${base.length} → ${cur.length}${fixed.length ? ` (اتصلّح ${fixed.length}: ${fixed.slice(0, 8).join(" · ")})` : ""}`);
} else {
  console.log(`OK · مفيش بطاقة جديدة · الدين ${cur.length} زي السقف`);
}
console.log(`تغطية: ${rules} بطاقة rule من ${totalCards} بطاقة في الشجرة (${Math.round((rules / Math.max(totalCards, 1)) * 100)}٪) · الحكم يخص بطاقات rule بس — ${totalCards - rules} بطاقة من نوع تاني مش داخلة في نطاق البوابة`);
emitCoverage({ gate: "rule-obligation", measured: rules, total: rules, status: "ok", reason: `نطاق البوابة: بطاقات rule (${rules}) — مقاسة كلها` });
console.log(`RESULT: OK (debt ${cur.length}) (${SELF} on commit ${commit()} · checker ${sha()})`);

function commit() {
  try { return execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(); } catch { return "?"; }
}
function sha() {
  try { return crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, SELF))).digest("hex"); } catch { return "?"; }
}
