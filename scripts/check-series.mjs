#!/usr/bin/env node
/**
 * scripts/check-series.mjs — فحص قواعد تأليف الحلقات.
 * 1) بنية: كل حلقة لها عنوان وفكرة ووحدات ومادة وأرقام وسكربت وأسئلة.
 * 2) كل رقم في النثر أو السكربت أو الأسئلة له صف في numbers بمصدر ورقم صفحة أو «يتطلب تحققاً».
 * 3) ممنوع شرطة بين رقمين. 4) مدة السكربت = دقائق الحلقة.
 * 5) أكواد الوحدات من وحدات السلسلة في المنهج.
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT, readSeasons, proseStrings, digits } from "./lib-series.mjs";

const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); };
const warns = [];
const warn = (msg) => { warns.push(msg); };

const curriculum = (() => {
  const s = fs.readFileSync(path.join(ROOT, "public/legacy/data/curriculum.js"), "utf8");
  const i = s.indexOf("window.CURRICULUM = ");
  const raw = s.slice(i + "window.CURRICULUM = ".length).trim().replace(/;$/, "");
  return JSON.parse(raw);
})();
const unitsOf = (code) => curriculum.series.find((s) => s.n === code)?.units ?? [];


/** المانيفست: أكواد المواد اللي مسموح الإسناد ليها. */
const MANIFEST = (() => {
  const f = path.join(ROOT, "docs/source-manifest.csv");
  if (!fs.existsSync(f)) return null;
  const txt = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/);
  const codes = new Set();
  for (const line of txt.slice(1)) {
    const c = (line.split(",")[0] || "").trim().replace(/^"|"$/g, "");
    if (c) codes.add(c);
  }
  return codes;
})();
const CROP = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/crop_map.json"), "utf8")); } catch { return {}; }
})();
const TOPIC = /\b[a-z]{2,}[a-z]*\d{3,}\b/;

const argS = (() => { const i = process.argv.indexOf("--series"); return i > -1 ? process.argv[i + 1] : null; })();
const seasonsAll = readSeasons();
const seasons = argS ? seasonsAll.filter((s) => s.id === argS || s.code === argS) : seasonsAll;
if (argS && !seasons.length) { console.log(`✗ مفيش سلسلة بالمعرّف ${argS}`); process.exit(2); }
const ids = new Set();
const DASH = /[\d٠-٩]\s*[-–—]\s*[\d٠-٩]/;
/** لينكات (ماركداون أو URL) بتتشال قبل عدّ الأرقام: لينكات مش مقادير. */
const stripLinks = (t) => String(t).replace(/\[([^\]]*)\]\(([^)\s]+)\)/g, "$1").replace(/https?:\/\/\S+/g, " ");
/**
 * مراجع مش مقادير: «جدول 1-1» · «شكل 3-2» · «معادلة 4-5» · «Table 3-2» · «§2.14».
 * الكلمة اللي قبل الرقم هي الفرق بين مرجع جدول ومدى عددي.
 */
const REF = /(?:جدول|شكل|معادلة|ملحق|بند|فقرة|Table|Figure|Eq\.?|Section|§)\s*[\d٠-٩]+(?:\s*[-–—.]\s*[\d٠-٩]+)*/gi;
/**
 * مراجع صفحات: «ص4-3» · «ص 4» · «صفحة 5». الصفحة اللي بتوجّه القارئ عنوان مش مقدار علمي،
 * ومش مطلوب لها صف في جدول الأرقام.
 */
const PAGE = /(?<![\u0621-\u064A])(?:صفحة|ص)\s*[\d٠-٩]+(?:\s*[-–—]\s*[\d٠-٩]+)?/g;
/**
 * أكواد الوثائق: «NAVEDTRA 14337» · «WSP 2254» · «EM 1110-2-2504» · «TM 5-813-3» · «NEH 630».
 * اسم المرجع مش مقدار علمي — الكاتب مايشيلوش من النص عشان يعدّي فحص.
 */
const DOC = /\b(?:NAVEDTRA|WSP|EM|TM|FAO|NEH|USBR|USACE|USDA|NRCS|AWWA|EPA|ISO|ASTM|ACI|ASCE|SCS|HEC|TWRI|IDP|SRC|TR|TP)\s*-?\s*[\d٠-٩][\d٠-٩.\-–]*/g;

/**
 * رموز رياضية معيارية: C0/C1/C2 (استمرارية) · O(n²) (تعقيد) · L2/L∞ (معايير) · R² · P-value.
 * معناها محدد في الرياضيات ومش بتدّعي قياس من مصدر، فمش محتاجة صف أرقام.
 */
const MATH = /O\([^)]{1,14}\)|\bC[0-9]{1,2}\b|\bL[12∞]\b|R²|\bR2\b|χ²|\b[Pp]-?value\b/g;
/** أرقام المراجع (الوحدة 15-16، الفصل 4، كود 01-15) مراجع مش مقادير. */
const clean = (t) =>
  stripLinks(t)
    .toString()
    .replace(REF, " ")
    .replace(PAGE, " ")
    .replace(DOC, " ")
    .replace(MATH, " ")
    .replace(/(?:الوحدة|رقم الوحدة)\s*(?:رقم\s*)?[\d٠-٩]{1,2}\s*-\s*[\d٠-٩]{1,2}/g, " ")
    .replace(/(الوحدة|الفصل|السلسلة|الحلقة|المستوى|الجزء)\s*[\d٠-٩]+/g, " ")
    .replace(/\b\d{2}-\d{2}\b/g, " ");
/** رموز معلنة في الحلقة (زي A1 · yb · ACAP85) بتتشال قبل عدّ الأرقام: رموز مش مقادير. */
const stripSymbols = (t, symbols) => {
  let s = String(t);
  for (const sym of [...symbols].sort((a, b) => String(b).length - String(a).length)) {
    if (!sym) continue;
    const esc = String(sym).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    s = s.replace(new RegExp(esc, "g"), " ");
  }
  return s;
};

// حالة اختبار للفاحص نفسه: اللينك بيعدّي، والرقم اللي جوّه نص اللينك بيترصد.
{
  const cases = [
    { t: "شوف [خواص الموائع](/series/fm-s1-e1/) الأول", expect: [] },
    { t: "الطول [10.5 متر](/series/fm-s1-e1/) في الماسورة", expect: ["10.5"] },
  ];
  for (const c of cases) {
    const got = digits(clean(c.t));
    if (JSON.stringify(got) !== JSON.stringify(c.expect)) {
      console.error(`✗ حالة اختبار الفاحص فشلت: «${c.t}» → ${JSON.stringify(got)} بدل ${JSON.stringify(c.expect)}`);
      process.exit(3);
    }
  }
}

// حالة اختبار لتخطي الرموز المعلنة: الرمز بيتخطى، والرقم اللي برّه الرمز لسه بيترصد.
{
  const got = digits(stripSymbols(clean("V = A1 + yb × ACAP85 عند 12.5 متر"), ["A1", "yb", "ACAP85"]));
  if (JSON.stringify(got) !== JSON.stringify(["12.5"])) {
    console.error(`✗ حالة اختبار الرموز فشلت: ${JSON.stringify(got)} بدل ["12.5"]`);
    process.exit(3);
  }
}

// حالة اختبار للمراجع: الجدول والشكل والصفحة وكود الوحدة مش مقادير، والرقم اللي برّه المرجع لسه بيترصد.
{
  const cases = [
    { t: "جدول 1-1 يوضح التوزيع", expect: [] },
    { t: "شكل 3-2 يبين المنحنى", expect: [] },
    { t: "معادلة 4-5 بتعطي الناتج", expect: [] },
    { t: "المرجع §2.14 وقراءة 2.68 متر", expect: ["2.68"] },
    { t: "ص3-11 فيها الرسم", expect: [] },
    { t: "صفحة 5 تقول كذا", expect: [] },
    { t: "الوحدة 15-16", expect: [] },
    { t: "الوحدة رقم 15-16", expect: [] },
    { t: "الوحدة 15-16 وبيطلع 3.5 متر", expect: ["3.5"] },
    { t: "من 3-5 متر", expect: ["3", "5"] },
    { t: "من NAVEDTRA 14337 ص7-4", expect: [] },
    { t: "في WSP 2254 ص55", expect: [] },
    { t: "حسب EM 1110-2-2504 الفصل 3", expect: [] },
    { t: "TM 5-813-3 بند 2-13", expect: [] },
    { t: "تدريج الاستيفاء C0 · C1 · C2", expect: [] },
    { t: "تعقيدها O(n²) مش O(n)", expect: [] },
    { t: "معيار L2 وL∞", expect: [] },
    { t: "معامل التحديد R² = 0.95", expect: ["0.95"] },
  ];
  for (const c of cases) {
    const got = digits(clean(c.t));
    if (JSON.stringify(got) !== JSON.stringify(c.expect)) {
      console.error(`✗ حالة اختبار المرجع فشلت: «${c.t}» → ${JSON.stringify(got)} بدل ${JSON.stringify(c.expect)}`);
      process.exit(3);
    }
  }
  const dashCases = [
    { t: "جدول 1-1 يوضح التوزيع", dash: false },
    { t: "جدول 1-2 و جدول 1-1", dash: false },
    { t: "ص3-11 فيها الرسم", dash: false },
    { t: "من 3-5 متر", dash: true },
  ];
  for (const c of dashCases) {
    const got = DASH.test(clean(c.t));
    if (got !== c.dash) {
      console.error(`✗ حالة اختبار الشرطة فشلت: «${c.t}» → ${got} بدل ${c.dash}`);
      process.exit(3);
    }
  }
}

for (const s of seasons) {
  const units = unitsOf(s.code);
  ok(units.length > 0, `${s.id}: السلسلة ${s.code} مش موجودة في المنهج`);
  ok(!!s.title?.ar, `${s.id}: عنوان السلسلة ناقص`);
  const served = new Set();
  for (const ep of s.episodes) {
    const tag = `${ep.id}`;
    ok(!ids.has(ep.id), `${tag}: معرّف مكرر`);
    ids.add(ep.id);
    const symbols = (ep.symbols ?? []).filter((x) => typeof x === "string" && x.trim());
    if (symbols.length) console.log(`${tag}: رموز معلنة (بتتخطى في عدّ الأرقام): ${symbols.join(" · ")}`);
    for (const { where, text } of proseStrings(ep)) {
      if (text && DASH.test(stripSymbols(clean(text), symbols))) fails.push(`${tag}: شرطة بين رقمين في ${where}: ${text.slice(0, 60)}`);
    }
    if (s.legacy) continue;
    ok(!!ep.title?.ar?.trim(), `${tag}: عنوان ناقص`);
    ok(!!ep.idea?.ar?.trim(), `${tag}: فكرة الحلقة ناقصة`);
    ok(ep.minutes >= 4 && ep.minutes <= 15, `${tag}: مدة غير معقولة ${ep.minutes}`);
    ok((ep.units ?? []).length > 0, `${tag}: مفيش وحدات من المنهج`);
    for (const u of ep.units ?? []) {
      const m = /^(\d{2})-(\d{2})$/.exec(u.code ?? "");
      ok(!!m, `${tag}: كود وحدة مش بالشكل 00-00: ${u.code}`);
      if (m) {
        ok(m[1] === s.code, `${tag}: كود الوحدة ${u.code} مش من السلسلة ${s.code}`);
        const idx = Number(m[2]);
        ok(idx >= 1 && idx <= units.length, `${tag}: وحدة ${u.code} خارج نطاق السلسلة (${units.length} وحدة)`);
        const real = units[idx - 1] ?? "";
        ok(real === u.title, `${tag}: عنوان الوحدة ${u.code} مش مطابق للمنهج\n   المنهج: ${real}\n   الحلقة: ${u.title}`);
        served.add(u.code);
      }
    }
    ok((ep.material ?? []).length > 0, `${tag}: مفيش مادة من الفهرس`);
    for (const m of ep.material ?? []) ok(m.n > 0 && !!m.title, `${tag}: مادة بلا رقم أو عنوان`);

    const terms = (ep.transcript ?? []).find((b) => b.t === "ul")?.items ?? [];
    ok(terms.length >= 4, `${tag}: مصطلحات أقل من 4`);
    const latinTerms = terms.filter((t) => /\([A-Za-z]/.test(t.ar ?? "")).length;
    ok(latinTerms >= 3, `${tag}: مصطلحات إنجليزية أقل من 3 عند أول ذكر`);
    const heads = (ep.transcript ?? []).filter((b) => b.t === "h").length;
    ok(heads >= 4, `${tag}: أقسام قليلة (${heads})`);

    const scenes = ep.script?.scenes ?? [];
    ok(scenes.length >= 4, `${tag}: مشاهد أقل من 4`);
    const total = scenes.reduce((a, x) => a + (x.dur ?? 0), 0);
    ok(total === ep.minutes * 60, `${tag}: مجموع المشاهد ${total} ثانية مش ${ep.minutes * 60}`);
    for (const sc of scenes) {
      ok(!!sc.vo && !!sc.screen, `${tag}: مشهد ${sc.n} ناقص تعليق أو شاشة`);
      ok((sc.vo ?? "").split(/\s+/).length >= 20, `${tag}: تعليق المشهد ${sc.n} قصير جداً`);
    }

    ok((ep.quiz ?? []).length >= 3, `${tag}: أسئلة أقل من 3`);
    for (const [i, q] of (ep.quiz ?? []).entries()) {
      ok(!!q.q && !!q.why, `${tag}: سؤال ${i + 1} ناقص نص أو تفسير`);
      ok((q.options ?? []).length >= 3, `${tag}: سؤال ${i + 1} أقل من 3 اختيارات`);
      ok(Number.isInteger(q.a) && q.a >= 0 && q.a < (q.options ?? []).length, `${tag}: سؤال ${i + 1} إجابة مش على اختيار`);
    }

    const numbers = ep.numbers ?? [];
    const rules = ep.rules ?? [];
    ok(numbers.length > 0 || rules.length > 0, `${tag}: جدول الأرقام فاضي (ولا قواعد من المصدر)`);
    for (const r of rules) {
      ok(!!r.rule && !!r.src, `${tag}: صف قاعدة بلا نص أو مصدر`);
      ok(/(الفصل|الباب|القسم|البند|الجدول)/.test(r.src) && /(ص|PDF)\s*[\d\u0660-\u0669]/.test(r.src), `${tag}: قاعدة بلا صفحة في المرجع (${(r.rule || "").slice(0, 40)})`);
    }
    const known = new Set(numbers.flatMap((x) => digits(x.v)));
    const crows = CROP[ep.id] ?? [];
    for (const x of numbers) {
      ok(!!x.what && !!x.src, `${tag}: صف رقم بلا شرح أو مصدر (${x.v})`);
      const src = String(x.src || "");
      ok(/(الفصل|الباب|القسم|البند|الجدول)/.test(src) && src.length > 25, `${tag}: مرجع الرقم ${x.v} ناقص (لازم مجلد وفصل ومثال)`);
      // صارم: صفحة مطبوعة + كود في المانيفست + كروب + ممنوع الإسناد لكود موضوع على المنصة
      ok(/ص\s*[\d\u0660-\u0669]|PDF\s*[\d\u0660-\u0669]/.test(src), `${tag}: صارم — صف ${x.v} بلا رقم صفحة`);
      ok(!TOPIC.test(src), `${tag}: صارم — صف ${x.v} بيسند لكود موضوع على المنصة (المنصة مش مصدر لذاتها)`);
      if (MANIFEST) {
        const nums = new Set(src.match(/(?<![\d-])\d{1,3}(?![\d-])/g) || []);
        if (![...nums].some((n) => MANIFEST.has(n))) warn(`${tag}: تحذير — صف ${x.v} بلا كود مصدر في المانيفست (قاعدة تحت القياس، مش رفض)`);
      }
      const pages = (src.match(/ص\s*([\d\u0660-\u0669]+)/g) || []).map((m) => m.replace(/[^\d\u0660-\u0669]/g, ""));
      if (!pages.some((pg) => crows.some((c) => String(c.page) === pg))) warn(`${tag}: تحذير — صف ${x.v} بلا كروب مطابق (قاعدة تحت القياس، مش رفض)`);
    }
    for (const { where, text } of proseStrings(ep)) {
      if (!text) continue;
      const t = stripSymbols(clean(text), symbols);
      if (DASH.test(t)) fails.push(`${tag}: شرطة بين رقمين في ${where}: ${text.slice(0, 60)}`);
      for (const d of digits(t)) if (!known.has(d)) fails.push(`${tag}: رقم ${d} في ${where} بلا صف مصدر — «${text.slice(0, 70)}»`);
    }
  }
  const missing = units
    .map((u, i) => `${s.code}-${String(i + 1).padStart(2, "0")} ${u}`)
    .filter((x) => !served.has(x.slice(0, 5)));
  console.log(`${s.id}: ${s.episodes.length} حلقة · وحدات مخدومة ${served.size} من ${units.length}`);
  if (missing.length) console.log(`  وحدات غير مخدومة:\n   ${missing.join("\n   ")}`);
}

const scope = argS ? `السلسلة ${argS}` : "كل السلاسل";
if (fails.length) {
  console.log(`\n✗ ${fails.length} ملاحظة في ${scope}:`);
  for (const f of fails) console.log(" -", f);
  process.exit(1);
}
if (warns.length) console.log(`\n⚠ ${warns.length} تحذير في ${scope} (قواعد تحت القياس: كود المانيفست والكروب)`);
console.log(`\n✓ صفر ملاحظة في ${scope}`);
