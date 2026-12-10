#!/usr/bin/env node
/* scripts/check-counts.mjs — بوابة الأرقام: مفيش عدد مكتوب بالإيد في الشاشات.
 *
 * السبب: نفس غلطة الـ٤١٨ مدة والـ١٨٠–٢٤٠ ساعة. أي عدد بيوصف المنصة (سلاسل، حلقات،
 * بطاقات، وحدات، أسئلة، محاكاة، عناوين، أقسام) لازم يتولّد من الملفات وقت البناء،
 * مش يتكتب في الشاشة. البوابة بتفشل لو لقيت رقم قبل اسم من أسماء العدّ.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/* أسماء العدّ: لو رقم لازق في واحد منهم، يبقى ادعاء عدد. */
const NOUN = "(?:سلسل[ةه]|سلاسل|حلق[ةه]|حلقات|بطاق[ةه]|بطاقات|وحد[ةه]|وحدات|مستوى|مستويات|موضوع|موضوعات|مواضيع|قسم|أقسام|درس|دروس|مجلد|مجلدات|فصل|فصول|ماد[ةه]|مواد|كورس|كورسات|مسار|مسارات|امتحان|امتحانات|محاكاة|محاكيات|عنوان|عناوين|رف|رفوف|سؤال|أسئلة)";
const DIGIT_CLAIM = new RegExp(`[٠-٩0-9]+\\s*${NOUN}`, "g");
/* الأعداد المكتوبة بالحروف: «السلاسل الأربع والعشرون»، «المستويات السبعة عشر». */
const WORD_NUM = "(?:الستة|الست|السبعة|سبعة عشر|السبعة عشر|الأربع|أربعة وعشرون|الأربع والعشرون|اثنا عشر|اثني عشر|العشرون|الثلاثون|التسعة|التسع|الثمانية|الخمسة|الأربعة)";
/* الرقم قبل الاسم («٢٢ محاكاة») أو بعده («السلاسل الأربع والعشرون») — الاتنين ادعاء عدد. */
const WORD_CLAIM = new RegExp(`${WORD_NUM}\\s*${NOUN}|${NOUN}\\s+(?:ال)?${WORD_NUM}`, "g");

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = [...walk(path.join(ROOT, "src", "app")), ...walk(path.join(ROOT, "src", "components"))];
const fails = [];
for (const f of files) {
  const rel = path.relative(ROOT, f);
  fs.readFileSync(f, "utf8").split(/\r?\n/).forEach((line, i) => {
    const s = line.trim();
    if (s.startsWith("//") || s.startsWith("*") || s.startsWith("/*")) return;
    for (const m of line.matchAll(DIGIT_CLAIM)) fails.push(`${rel}:${i + 1}: عدد مكتوب بالإيد «${m[0].trim()}» — ${s.slice(0, 80)}`);
    for (const m of line.matchAll(WORD_CLAIM)) fails.push(`${rel}:${i + 1}: عدد مكتوب بالحروف «${m[0].trim()}» — ${s.slice(0, 80)}`);
  });
}

/* تطابق مع اللي بيتخدم فعلًا: عدد بطاقات الموسوعة لازم يساوي مجموع بطاقات
   public/data/encyclopedia (المخفية والمدموجة مش بتتخدم هناك). */
{
  const encDir = path.join(ROOT, "public", "data", "encyclopedia");
  let served = 0;
  const walkEnc = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p2 = path.join(dir, e.name);
      if (e.isDirectory()) walkEnc(p2);
      else if (e.name.endsWith(".json") && e.name !== "search-index.json") {
        try {
          const d = JSON.parse(fs.readFileSync(p2, "utf8"));
          if (Array.isArray(d.cards)) served += d.cards.length;
        } catch {
          /* ملف مش فصل */
        }
      }
    }
  };
  walkEnc(encDir);
  const claimed = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "data", "counts.json"), "utf8")).encyclopedia.cards;
  if (served !== claimed) fails.push(`بطاقات الموسوعة: counts.json بيقول ${claimed} واللي بيتخدم فعلًا ${served}`);
}

/* المقام الحقيقي: خام على الديسك − المخفي/المدموج = المنشور.
   والمنشور لازم يساوي counts.json والصفحة المطبوعة، التلاتة مع بعض. */
{
  const AR = "٠١٢٣٤٥٦٧٨٩";
  const toLatin = (t) => t.replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)));
  const counts = JSON.parse(fs.readFileSync(path.join(ROOT, "src", "data", "counts.json"), "utf8")).encyclopedia;
  let raw = 0, hidden = 0;
  const walkSrc = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p2 = path.join(dir, e.name);
      if (e.isDirectory()) walkSrc(p2);
      else if (e.name === "cards.json") {
        try {
          const cards = JSON.parse(fs.readFileSync(p2, "utf8")).cards || [];
          raw += cards.length;
          hidden += cards.filter((c) => c.hidden === true || c.merged_into).length;
        } catch {
          /* ملف مش فصل */
        }
      }
    }
  };
  walkSrc(path.join(ROOT, "content", "encyclopedia"));
  const published = raw - hidden;
  console.log(`ℹ المقام: خام ${raw} − مخفي/مدموج ${hidden} = منشور ${published} · counts.json ${counts.cards}`);
  if (published !== counts.cards) fails.push(`المنشور من الملفات ${published} ≠ counts.json ${counts.cards}`);

  const page = path.join(ROOT, "out", "encyclopedia", "index.html");
  if (fs.existsSync(page)) {
    // الصفحة مبنية من شرائح React: النص متقسم على عناصر، فبنشيل الوسوم والاقتباس والفواصل قبل المطابقة.
    const html = toLatin(fs.readFileSync(page, "utf8"))
      .replace(/<[^>]+>/g, " ")
      .replace(/[\\"',]/g, " ")
      .replace(/\s+/g, " ");
    const m = /(\d+)\s*بطاقة في\s*(\d+)\s*مجلدات و\s*(\d+)\s*فصلًا/.exec(html);
    if (m) {
      const [, pc, pv, pch] = m;
      console.log(`ℹ الصفحة المطبوعة: ${pc} بطاقة · ${pv} مجلدات · ${pch} فصلًا`);
      if (Number(pc) !== counts.cards) fails.push(`الصفحة بتعرض ${pc} بطاقة وcounts.json بيقول ${counts.cards}`);
      if (Number(pch) !== counts.chapters) fails.push(`الصفحة بتعرض ${pch} فصلًا وcounts.json بيقول ${counts.chapters}`);
    } else {
      fails.push("مش لاقي سطر «N بطاقة في M مجلدات وK فصلًا» في out/encyclopedia/index.html — الرقم اللي المستخدم بيقراه مش مقيس");
    }
  }
}

/* ملفات البيانات: عدد المنصة ما يتكتبش فيها كمان («counts» مكتوبة بالإيد). */
{
  for (const f of fs.readdirSync(path.join(ROOT, "src/data")).filter((n) => /^lessons?\.ts$|^lesson-.*\.ts$/.test(n))) {
    const les = fs.readFileSync(path.join(ROOT, "src/data", f), "utf8");
    if (/^\s*minutes:/m.test(les)) fails.push(`src/data/${f}: فيها «minutes» مكتوبة بالإيد — المدة بتتحسب من عدد الكلمات ÷ ١٥٠ (src/lib/reading.ts)`);
  }
}
for (const rel of ["src/data/curriculum.ts", "src/data/courses.ts"]) {
  const src = fs.existsSync(path.join(ROOT, rel)) ? fs.readFileSync(path.join(ROOT, rel), "utf8") : "";
  if (/^\s*"counts":\s*\[/m.test(src)) fails.push(`${rel}: فيها مصفوفة «counts» مكتوبة بالإيد — الأعداد من src/data/counts.json`);
}

/* النضارة: counts.json لازم يطابق إعادة الحساب. */
const { computeCounts } = await import("./build-counts.mjs");
const OUT = path.join(ROOT, "src", "data", "counts.json");
const fresh = `${JSON.stringify(computeCounts(), null, 1)}\n`;
if ((fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "") !== fresh) {
  fails.push("src/data/counts.json مش متزامن مع المصادر — شغّل node scripts/build-counts.mjs");
}

console.log(`▶ بوابة الأعداد · ${files.length} ملف شاشة`);
if (fails.length) {
  for (const f of fails.slice(0, 60)) console.log(" - " + f);
  console.log(`RESULT: FAIL — ${fails.length} عدد مكتوب بالإيد`);
  process.exit(1);
}
console.log("RESULT: OK — صفر عدد مكتوب بالإيد · counts.json مطابق لإعادة الحساب");
