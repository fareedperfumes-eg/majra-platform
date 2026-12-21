#!/usr/bin/env node
// ⚠️ الأداة دي **فرز أولي بس — مش بتاخد قرار**.
// ٢١ ديسمبر ٢٠٢٦: عيّنة ٣٠ من مقترحاتها طلعت ١٥ غلط (٥٠٪).
// وعلى أضيق مجموعة عندها («معادلة صافية»، ٢٩ بطاقة) اللي اتنقلت فعلًا: ٢ غلط من ٢٩ (٧٪). الاختبار بيسأل عن النية،
// والمعجم ما بيفرقهاش: «يُحسب / يُستخدم / يُسجَّل / يحتاج» بتظهر في التعريف وفي الإلزام بنفس الصيغة.
// القرار بيتاخد بالعين، وبيتسجّل في docs/card-retype-decisions.csv، وبيتطبَّق بـ scripts/apply-card-types.mjs.
// ممنوع `--apply` على مقترحاتها من غير قراءة بشرية لكل بطاقة.
// أداة إعادة تصنيف بطاقات `rule` — قراءة فقط في الوضع الافتراضي.
//
// الاختبار المتفق عليه: «لو القارئ خالف البطاقة، بيحصل حاجة؟ لو لأ → concept».
// الأداة بتقيس الصياغة، مش النية. فقاعدة الشغل:
//   1) فيه كلمة إلزام/منع/اشتراط  → rule (والنص هو اللي بيقول).
//   2) فيه أثر مترتب على المخالفة بلا كلمة إلزام → rule، وبيتسجّل في «rule بلا صيغة».
//   3) تعريف/معادلة/مقارنة/وصف، ومفيش أثر ولا إلزام → concept.
//   4) مش واضح → يتسيب rule ويتسجّل «مش مقرر» لحد ما عين تقراها.
//
// الاستخدام:
//   node scripts/classify-rule-cards.mjs            → تقرير بس
//   node scripts/classify-rule-cards.mjs --csv F    → ويكتب المقترحات في F
//   node scripts/classify-rule-cards.mjs --apply    → يكتب type في الملفات (بعد العيّنة)
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ENC = path.join(ROOT, "content", "encyclopedia");

const OBLIGATION = [
  "يجب", "ينبغي", "ينبغى", "يُمنع", "يمنع", "محظور", "لا يجوز", "يجوز فقط",
  "يلزم", "يُشترط", "يشترط", "شرط", "على المالك", "على المهندس", "على المصمم", "على المشغل",
  "يفضل", "يُفضَّل", "يفضَّل", "ينصح", "يُنصح", "ينصح", "مطلوب", "إلزامي", "الزامي",
  "لا بد", "لابد", "يتجنب", "يُتجنَّب", "تجنب", "يجب ألا", "لا تُستخدم", "لا يستخدم",
  "لا تُبنى", "لا يزيد", "لا تقل", "لا تتجاوز", "لا يتجاوز", "حد أدنى", "حد أقصى",
  "لازم", "توجب", "يوجب", "يُوجب", "موافقة", "لا تُجمع", "لا يجمع", "لا تُخلط", "لا يخلط",
  "المفضل", "المفضَّل", "يحتاج اختبار", "يُختبر", "لا يُنظر", "بلا غرض", "يُشترط",
];
const CONSEQUENCE = [
  "وإلا", "وإلّا", "بلا أساس", "يفقد", "تفقد", "يفشل", "تفشل", "ينهار",
  "خطأ", "أخطاء", "غلط", "يغلط", "تجاوز", "مخالفة", "من الصفر", "يعاد", "يُعاد",
  "غير مستقر", "غير آمن", "خطر", "بيقلل", "يقلل من", "يخسر", "بتضيع", "تضيع",
  "بيخلي", "خاسر", "تولّد أمواج", "يسبب", "بتسبب", "بيسبب", "ينتج عن", "بلا سعر", "بلا غرض",
];
const DEFINITION = [
  "يُعرَّف", "يعرف", "يُسمى", "يسمى", "هو ", "هي ", "يعني", "أي أن", "اي أن",
  "معادلة", "=", "÷", "×", "مقارنة", "الفرق بين", "نوعان", "ثلاث", "تصنيف", "ينقسم",
  "يُبنى", "يبني", "يُحسب", "يحسب من", "نسبة", "تعريف",
];

const has = (text, list) => list.some((w) => text.includes(w));
const norm = (s) => String(s ?? "").replace(/\s+/g, " ");

const proposals = [];
const counts = { rule_marker: 0, rule_consequence: 0, concept: 0, unclear: 0 };

for (const v of fs.readdirSync(ENC).filter((d) => /^v\d+$/.test(d)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))) {
  const vd = path.join(ENC, v);
  for (const ch of fs.readdirSync(vd)) {
    const f = path.join(vd, ch, "cards.json");
    if (!fs.existsSync(f)) continue;
    const doc = JSON.parse(fs.readFileSync(f, "utf8"));
    for (const c of doc.cards ?? []) {
      if (String(c.type ?? "").trim() !== "rule") continue;
      const text = norm(`${c.title ?? ""} ${c.body ?? ""}`);
      let verdict, reason;
      if (has(text, OBLIGATION)) {
        verdict = "rule"; reason = "obligation"; counts.rule_marker++;
      } else if (has(text, CONSEQUENCE)) {
        verdict = "rule"; reason = "consequence"; counts.rule_consequence++;
      } else if (has(text, DEFINITION)) {
        verdict = "concept"; reason = "definition"; counts.concept++;
      } else {
        verdict = "rule"; reason = "unclear"; counts.unclear++;
      }
      proposals.push({ id: c.unit_id, file: path.relative(ROOT, f), type: verdict, reason, title: norm(c.title) });
    }
  }
}

const total = proposals.length;
console.log(`▶ rule: ${total} بطاقة`);
console.log(`  إلزام صريح (rule): ${counts.rule_marker}`);
console.log(`  أثر مترتب بلا إلزام (rule بلا صيغة): ${counts.rule_consequence}`);
console.log(`  تعريف/معادلة/مقارنة (concept): ${counts.concept}`);
console.log(`  مش مقرر (يتسيب rule): ${counts.unclear}`);

const csvIdx = process.argv.indexOf("--csv");
if (csvIdx > 0 && process.argv[csvIdx + 1]) {
  const out = ["unit_id,file,new_type,reason,title", ...proposals.map((p) => `${p.id},${p.file},${p.type},${p.reason},"${p.title.replace(/"/g, '""')}"`)];
  fs.writeFileSync(process.argv[csvIdx + 1], out.join("\n") + "\n", "utf8");
  console.log(`  كتب: ${process.argv[csvIdx + 1]}`);
}

if (process.argv.includes("--apply")) {
  const byFile = new Map();
  for (const p of proposals) {
    if (p.type !== "concept") continue;
    if (!byFile.has(p.file)) byFile.set(p.file, new Set());
    byFile.get(p.file).add(p.id);
  }
  let changed = 0;
  for (const [rel, ids] of byFile) {
    const full = path.join(ROOT, rel);
    const doc = JSON.parse(fs.readFileSync(full, "utf8"));
    for (const c of doc.cards ?? []) {
      if (ids.has(c.unit_id) && c.type === "rule") { c.type = "concept"; changed++; }
    }
    fs.writeFileSync(full, JSON.stringify(doc, null, 1) + "\n", "utf8");
  }
  console.log(`  اتصنّف concept: ${changed}`);
}

process.exit(0);
