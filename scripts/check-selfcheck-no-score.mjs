#!/usr/bin/env node
/**
 * check-selfcheck-no-score.mjs — بوابة مسار المقارنة الذاتية.
 *
 * القرار (المالك، ١١ ديسمبر ٢٠٢٦): المقارنة الذاتية للإجابات المفتوحة **مساعدة تذكّر مش تقييم**.
 * فممنوع يتولّد في المسار ده حقل درجة أو نسبة أو حكم آلي: لا score ولا grade ولا «درجة» كمفتاح
 * ولا نسبة نجاح. الحكم النهائي للطالب.
 *
 * البوابة بتقرا **الكود** مش الكلام: التعليقات والنصوص بتتشال قبل الفحص، لأن جملة
 * «مفيش درجة هنا» هي بالظبط اللي عايزينها في الواجهة، ومش مخالفة. اللي بيتقفش هو
 * معرّف أو مفتاح اسمه درجة/score، أو تعبير نسبة نجاح.
 *
 * الاختبار: `--selftest` بيتأكد إن المعرّف والمفتاح بيتقفشوا، وإن التعليق والجملة النصية
 * بيعدّوا، وإن الملف الحقيقي نضيف.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const FILES = ["src/lib/selfcheck.ts", "src/components/bank/SelfCheck.tsx"];

/** يشيل التعليقات والنصوص من الكود، ويسيب المعرّفات والمفاتيح. */
function stripNoise(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, " ")          // تعليقات بلوك
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1 ")      // تعليقات سطر (بعد استثناء http://)
    .replace(/`(?:\\[\s\S]|[^`\\])*`/g, '""')   // نصوص backtick
    .replace(/"(?:\\[\s\S]|[^"\\])*"/g, '""')   // نصوص مزدوجة
    .replace(/'(?:\\[\s\S]|[^'\\])*'/g, '""');  // نصوص مفردة
}

const BANNED = [
  [/\b(score|grade|percentage|percent|rating)\b/i, "معرّف درجة/نسبة"],
  [/\b(pass|passed|passing)\b\s*[:=]/, "معرّف نجاح"],
  [/["'`]?درجة["'`]?\s*:/, "مفتاح «درجة»"],
  [/["'`]?نسبة\s*(?:نجاح|تقييم|مئوية)["'`]?\s*:/, "مفتاح نسبة"],
  [/\bmark\s*:/, "حقل mark"],
];

function scan(src) {
  const code = stripNoise(src);
  const hits = [];
  code.split(/\r?\n/).forEach((line, i) => {
    for (const [re, why] of BANNED) if (re.test(line)) hits.push([i + 1, why, line.trim().slice(0, 80)]);
  });
  return hits;
}

function selftest() {
  const dirty = [
    "const score = 8;",
    "const out = { درجة: 5 };",
    "let pass = true;",
  ].join("\n");
  const prose = [
    "// مفيش درجة هنا والحكم للطالب",
    'const msg = "مفيش درجة ولا نسبة نجاح في الشاشة";',
    "/* score is intentionally absent */",
  ].join("\n");
  const real = FILES.map((f) => path.join(ROOT, f)).filter((p) => fs.existsSync(p)).map((p) => fs.readFileSync(p, "utf8")).join("\n");
  const bad = scan(dirty);
  const badProse = scan(prose);
  const badReal = scan(real);
  const pass = bad.length === 3 && badProse.length === 0 && badReal.length === 0;
  for (const [ln, why] of bad) console.log(`✓ قفش ${why} (سطر ${ln})`);
  if (badProse.length) for (const [ln, why] of badProse) console.log(`✗ قفش جملة نصية/تعليق: ${why} (سطر ${ln})`);
  if (badReal.length) for (const [ln, why] of badReal) console.log(`✗ الملف الحقيقي فيه ${why} (سطر ${ln})`);
  console.log(pass ? "RESULT: OK — بيقفش حقل الدرجة، وبيعدّي «مفيش درجة»، والملف الحقيقي نضيف" : "RESULT: FAIL — الاختبار مقلوب");
  return pass ? 0 : 1;
}

function main() {
  if (process.argv.includes("--selftest")) return selftest();
  let hits = [];
  for (const f of FILES) {
    const p = path.join(ROOT, f);
    if (!fs.existsSync(p)) continue;
    hits = hits.concat(scan(fs.readFileSync(p, "utf8")).map((h) => [f, ...h]));
  }
  for (const [f, ln, why, line] of hits) console.log(`✗ ${f}:${ln} · ${why} — ${line}`);
  if (hits.length) {
    console.log(`RESULT: FAIL — ${hits.length} حقل درجة/نسبة في مسار المقارنة الذاتية`);
    return 1;
  }
  console.log(`RESULT: OK — مسار المقارنة الذاتية بلا أي حقل درجة أو نسبة (${FILES.length} ملف)`);
  return 0;
}

process.exit(main());
