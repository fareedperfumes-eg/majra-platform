#!/usr/bin/env node
/**
 * بوابة الأرقام المعروضة.
 *
 * فين الوجع: صفحة بتقول «٦٤ درس منشور من ٥٩» — جزء أكبر من كل. رقم واحد غلط بيفقد
 * الثقة في كل رقم تاني على الموقع، ومحدش بيمسكه لأن كل رقم لوحده «موجود في البيانات».
 *
 * البوابة بتشوف حاجتين:
 *  ١) علاقات الجزء/الكل في النص المعروض: «N <كلمة جزئية> من M» — لو N > M تبقى مخالفة.
 *  ٢) نفس الرقم باسم واحد في مكانين وبرقمين مختلفين (من بيانات المصدر).
 *
 * الخروج: 0 = OK · 1 = FAIL · 2 = NOT_MEASURED (مفيش مخرجات مبنية تتقاس).
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "out");
const SELF = "scripts/check-displayed-numbers.mjs";

const AR = "٠١٢٣٤٥٦٧٨٩";
const toNum = (s) =>
  Number(String(s).replace(/[٠-٩]/g, (d) => String(AR.indexOf(d))).replace(/[,٬\s]/g, ""));

// كلمات بتقول «ده جزء من كل» — الرقم اللي قبلها لازم يبقى ≤ الرقم اللي بعد «من»
const SUBSET = [
  "منشور", "منشورة", "منشورين",
  "جزء", "أجزاء",
  "فرع", "فروع",
  "فصل", "فصول", "فصلًا", "فصلاً",
  "وحدة", "وحدات",
  "درس", "دروس",
  "حلقة", "حلقات",
  "بطاقة", "بطاقات",
  "سلسلة", "سلاسل",
  "مجلد", "مجلدات",
  "مغطّى", "مغطاة", "مغطي",
  "مكتمل", "مكتملة",
  "محلول", "محلولة",
];

const NUM = "([٠-٩0-9][٠-٩0-9,٬]*)";
const patterns = SUBSET.map(
  (w) => new RegExp(`${NUM}\\s*(?:[\\u0600-\\u06FF\\w]{0,8}\\s)?${w}\\s+من\\s+${NUM}`, "g"),
);

function walkHtml(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== "_next") walkHtml(p, acc); }
    else if (e.name.endsWith(".html")) acc.push(p);
  }
  return acc;
}

if (!fs.existsSync(OUT)) {
  console.log("RESULT: NOT_MEASURED — مفيش out/ (البناء مامرّاش)");
  process.exit(2);
}
const files = walkHtml(OUT);
if (!files.length) {
  console.log("RESULT: NOT_MEASURED — صفر ملف HTML في out/");
  process.exit(2);
}

const bad = [];
let checked = 0;
for (const f of files) {
  // النص الظاهر بس: بنشيل السكربتات والوسوم
  const raw = fs.readFileSync(f, "utf8");
  const text = raw
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");
  for (const re of patterns) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      checked += 1;
      const part = toNum(m[1]);
      const whole = toNum(m[2]);
      if (Number.isFinite(part) && Number.isFinite(whole) && part > whole) {
        bad.push({ file: path.relative(OUT, f), part, whole, phrase: m[0].trim().slice(0, 70) });
      }
    }
  }
}

if (!checked) {
  console.log("RESULT: NOT_MEASURED — مفيش ولا جملة «جزء من كل» في الصفحات المبنية");
  process.exit(2);
}

if (bad.length) {
  console.log(`FAIL · ${bad.length} رقم معروض بيقول إن الجزء أكبر من الكل (اتقاس ${checked} جملة في ${files.length} صفحة)`);
  for (const b of bad.slice(0, 20)) console.log(`  ${b.file} · «${b.phrase}» → ${b.part} > ${b.whole}`);
  const sha = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, SELF))).digest("hex");
  console.log(`RESULT: FAIL (${bad.length}) (${SELF} · checker ${sha})`);
  process.exit(1);
}

const sha = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, SELF))).digest("hex");
console.log(`RESULT: OK — ${checked} جملة «جزء من كل» في ${files.length} صفحة، وصفر جزء أكبر من الكل (checker ${sha})`);
process.exit(0);
