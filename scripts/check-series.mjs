#!/usr/bin/env node
/**
 * scripts/check-series.mjs — فحص قواعد تأليف الحلقات.
 * 1) بنية: كل حلقة لها عنوان وفكرة ووحدات ومادة وأرقام وسكربت وأسئلة.
 * 2) كل رقم في النثر أو السكربت أو الأسئلة له صف في numbers بمصدر ورقم صفحة أو «يتطلب تحققاً».
 * 3) ممنوع شرطة بين رقمين. 4) مدة السكربت = دقائق الحلقة.
 * 5) أكواد الوحدات من وحدات السلسلة في المنهج.
 */
import fs from "node:fs";
import { parseCsvLine } from "./lib/csv.mjs";
import path from "node:path";
import { ROOT, readSeasons, proseStrings, digits } from "./lib-series.mjs";

/* المدة المنشورة لكل حلقة: docs/videos-release.csv بيقول مدة الملف المرفوع فعليًا.
   الفحص بيقارن المدة المكتوبة في الحلقة بمدة الملف، فأي رقم مش متزامن مع الفيديو بيفشل. */
const released = (() => {
  const f = path.join(ROOT, "docs/videos-release.csv");
  if (!fs.existsSync(f)) return null;
  const lines = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "").trim().split(/\r?\n/);
  const head = parseCsvLine(lines[0]).map((h) => h.trim());
  const iEp = head.indexOf("episode"), iDur = head.indexOf("duration_s");
  if (iEp < 0 || iDur < 0) return null;
  const map = new Map();
  for (const line of lines.slice(1)) {
    const c = parseCsvLine(line);
    const d = Number(c[iDur]);
    if (c[iEp] && Number.isFinite(d)) map.set(c[iEp].trim(), d);
  }
  return map;
})();

const fails = [];
const unverified = [];
const unheld = [];
const noCode = [];
const restricted = [];
const cropMissing = [];
const unparsedPage = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); };
// صفوف محجوبة على مصادر مش عندنا: مش عيب ومابتفشلش، بس بتتعدّ عشان الرقم ما يختفيش.
const blocked = [];
const warns = [];
// حالة تالتة: «مش في المتناول». ملف المكتبة مش في الشجرة هنا — ده مش عيب في المحتوى،
// وده مش تحذير. بس بتتفضل معدودة: التحذير اللي بيتشال بيرجع ساكت لو الملف رجع.
const notReachable = [];
const warn = (msg) => { warns.push(msg); };

/* وعد الحلقة الجاية بصيغه: «الحلقة الجاية/القادمة» · «الحلقات اللي بعدها» · «اللي جاية» · «بنكمّل».
   الوعد كلام للمشاهد كالتزام، والفحص بيمنعه لأنه بيتولّد من ترتيب السلسلة.
   وصف الشاشة مستثنى: «كارت الحلقة الجاية: …» حقيقة عن الفيديو، مش التزام. */
const PROMISE = /(الحلق[ةه]\s*(الجاية|القادمة)|الحلقات?\s*اللي\s*(بعدها|جاية)|بنكمّل|بنكمل)/;
const shortClosers = [];
/** قواعد صياغتها مننا (phrasing: own) — مش نقل، فمالهاش صفحة في مصدر. بتتعدّ وتتطبع بالاسم. */
const ownPhrasing = [];

const curriculum = (() => {
  const s = fs.readFileSync(path.join(ROOT, "public/legacy/data/curriculum.js"), "utf8");
  const i = s.indexOf("window.CURRICULUM = ");
  const raw = s.slice(i + "window.CURRICULUM = ".length).trim().replace(/;$/, "");
  return JSON.parse(raw);
})();
const unitsOf = (code) => curriculum.series.find((s) => s.n === code)?.units ?? [];


/** المانيفست: أكواد المواد اللي مسموح الإسناد ليها. */
const MANIFEST_INFO = (() => {
  const f = path.join(ROOT, "docs/source-manifest.csv");
  if (!fs.existsSync(f)) return { codes: null, dupes: [], nonCitable: new Set(), hasCitable: false, docs: new Map(), hasFile: false };
  const txt = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/);
  const header = parseCsvLine(txt[0] || "").map((x) => x.trim());
  const ciCitable = header.findIndex((h) => /citable/i.test(h));
  const iFile = header.findIndex((h) => /^file$/i.test(h));
  const count = new Map();
  const nonCitable = new Set();
  const docs = new Map();
  for (const line of txt.slice(1)) {
    if (!line.trim()) continue;
    const cols = parseCsvLine(line);
    const c = (cols[0] || "").trim().replace(/^"|"$/g, "");
    if (!c) continue;
    count.set(c, (count.get(c) || 0) + 1);
    if (ciCitable > -1 && /^(no|لا|false)$/i.test((cols[ciCitable] || "").trim())) nonCitable.add(c);
    if (iFile > -1 && !docs.has(c)) docs.set(c, (cols[iFile] || "").trim());
  }
  const dupes = [...count.entries()].filter(([, n]) => n > 1).map(([c]) => c);
  return { codes: new Set(count.keys()), dupes, nonCitable, hasCitable: ciCitable > -1, docs, hasFile: iFile > -1 };
})();
const MANIFEST = MANIFEST_INFO.codes;
/**
 * شرط «وثيقة الصف هي وثيقة المادة» بيتقارن بالكلمات المشتركة بعد تطبيع عربي.
 * المقارنة متحفظة بالعمد: بتفشل بس لما يكون فيه صفر كلمة مشتركة (وثيقة تانية خالص)،
 * ومش بتحاول تقرر تشابه جزئي — القرار ده مش بتاع أداة.
 */
const normTokens = (x) => new Set(
  String(x || "").toLowerCase()
    .replace(/[\u064B-\u0652\u0670]/g, "")
    .replace(/[إأآا]/g, "ا").replace(/[ىي]/g, "ي").replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter((t) => t.length > 2),
);
const sharesToken = (a, b) => { const A = normTokens(a); const B = normTokens(b); for (const t of A) if (B.has(t)) return true; return false; };
/** رقم في المانيفست بس وثيقة الصف مش وثيقة المادة — بتتجمّع بالاسم وبتتحكم بالسقف تحت. */
const docMismatch = [];
let docUncheckable = 0;
/** سجل مصادر الكتّاب (نطاق ٩٠٠–٩٩٩). */
const SRCREG = (() => {
  const f = path.join(ROOT, "docs/سجل-SRC.md");
  const set = new Set();
  if (!fs.existsSync(f)) return set;
  for (const line of fs.readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\|\s*(\d{3})\s*\|/);
    if (m) set.add(String(Number(m[1])));
  }
  return set;
})();
const CROP = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, "scripts/crop_map.json"), "utf8")); } catch { return {}; }
})();
const TOPIC = /\b[a-z]{2,}[a-z]*\d{3,}\b/;
/** أكواد مرخّصة بتقييد (حقوق محفوظة): سطل محسوب، مش تفشيل — القرار بيتكتب في docs/rights-restricted.json. */
const RESTRICTED = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, "docs/rights-restricted.json"), "utf8")); } catch { return {}; }
})();

/** الترقيم فصل-صفحة: الرقم مطبوع مركّب (2-2 · 16A-1 · II.5-45 · 634-4.2). مفيش تحويل لرقم. */
const KEYED_SCHEMES = new Set(["chapter_page", "appendix_page", "part_page"]);
// مفردات صيغة الترقيم في الجدول. قيمة بره القايمة = شكل جديد مش معرّف للقارئ، وبيتعدّ.
const KNOWN_SCHEMES = new Set([
  "", "chapter_page", "appendix_page", "part_page", "book_page", "single_page",
  "first_line_page", "no_pagination", "composite", "section_page", "pdf_range_only",
  "multi_file_station_sheets", "unclear",
]);
const toEnDigits = (s) => String(s).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
const dashNorm = (s) => toEnDigits(s).trim().replace(/[\u2013\u2014\u2212]/g, "-").replace(/\s+/g, "");
/** «16–24» → 24 · «II.5-45» → 45 · «B-3» → 3. مش رقم صفحة → null. */
function pageNumberOf(raw) {
  const s = dashNorm(raw);
  if (!s) return null;
  const m = s.match(/^(?:[A-Za-z]?\d+[A-Za-z]?|[IVX]+\.\d+)-(.+)$/) || s.match(/^(.+)$/);
  const tail = m ? m[1] : null;
  if (tail == null) return null;
  const n = Number(tail);
  return Number.isFinite(n) ? n : null;
}
/** «ص 2-2» / «Page 2-15» / «16A-1» → { key: "2" | "16A" | null, page: 2 }. مش مفهوم → null. */
function parsePageLocator(raw, spans) {
  const s = dashNorm(String(raw).replace(/^(?:page|p\.|ص|صفحة)\s*/i, ""));
  if (!s) return null;
  // المفتاح ممكن يكون حرف واحد (D · E) أو فيه شرطة جواه (634-4 في NEH 634 الباب ٤).
  // فبيتحسم من مفاتيح الكود المسجّلة: أطول مفتاح بادئة هو اللي يتاخد.
  // من غير كده «634-4.2» تبقى مفتاح 634 وصفحة 4.2 — رقم مش موجود في الوثيقة.
  if (spans && spans.size) {
    for (const k of [...spans.keys()].sort((a, b) => b.length - a.length)) {
      // الفاصل بين المفتاح والصفحة ممكن يكون شرطة أو نقطة: «634-4-2» و«634-4.2» الاتنين نفس الصفحة.
      // النقطة مسموحة بس للمفاتيح اللي فيها شرطة، عشان «2.5» تفضل صفحة 2.5 مش مفتاح 2 صفحة 5.
      const sep = k && s.startsWith(`${k}-`) ? "-" : (k.includes("-") && s.startsWith(`${k}.`) ? "." : null);
      if (sep) {
        const rest = s.slice(k.length + 1);
        if (/^\d+(\.\d+)?$/.test(rest)) return { key: k, page: Number(rest) };
      }
    }
  }
  const keyed = s.match(/^([A-Za-z]?\d+[A-Za-z]?|[A-Za-z]|[IVX]+\.\d+)-(.+)$/);
  if (keyed && /^\d+(\.\d+)?$/.test(keyed[2])) return { key: keyed[1], page: Number(keyed[2]) };
  if (/^\d+(\.\d+)?$/.test(s)) return { key: null, page: Number(s) };
  return null;
}
/** «الباب 2» / «الملحق A» / «2» / «II.5» → «2» · «A» · «II.5». تسمية بلا مفتاح → "". */
// المفتاح بيتكتب بأشكال: «الباب 2» · «ف٣» · «ملحق C» · «16A» · «II.5» · «الوثيقة» (بلا باب).
const KEY_LABEL = /^(?:الباب|الملحق|ملحق|الوثيقة|القسم|الجزء|الفصل|البند|ف|ق|ج|appendix|chapter|part|section)[\s.]*/i;
const keyToken = (raw) => {
  const s = dashNorm(String(raw).replace(KEY_LABEL, "")).replace(/^-+|-+$/g, "");
  return s === String(raw).trim() && /^\D*$/.test(s) ? "" : s; // تسمية بلا رقم/حرف مفتاح
};
const argS = (() => { const i = process.argv.indexOf("--series"); return i > -1 ? process.argv[i + 1] : null; })();
const argWB = process.argv.includes("--write-baseline");
const seasonsAll = readSeasons();
const OFFSETS = (() => {
  const supPath = path.join(ROOT, "docs/superseded.json");
  const superseded = fs.existsSync(supPath) ? JSON.parse(fs.readFileSync(supPath, "utf8")) : {};
  const unverified = new Set();
  const verified = new Set();
  const keyed = new Map();
  const unknownScheme = new Set();
  const csvPath = path.join(ROOT, "docs/page-offsets.csv");
  if (fs.existsSync(csvPath)) {
    const lines = fs.readFileSync(csvPath, "utf8").replace(/^\uFEFF/, "").trim().split(/\r?\n/);
    const head = parseCsvLine(lines[0]).map((h) => h.trim());
    const iCode = head.indexOf("code"), iStatus = head.indexOf("status");
    const iScheme = head.indexOf("scheme"), iKey = head.indexOf("key");
    const iFrom = head.indexOf("page_from"), iTo = head.indexOf("page_to"), iChap = head.indexOf("chapter");
    for (const line of lines.slice(1)) {
      const cells = parseCsvLine(line);
      const code = (cells[iCode] || "").trim().replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/^0+/, "");
      const status = (cells[iStatus] || "").trim();
      if (code && status === "غير متحقق") unverified.add(code);
      if (code && status === "متحقق") verified.add(code);
      // مفاتيح الترقيم فصل-صفحة: كود → { مفتاح → مدى }. القراءة بالاسم، والبوابة تفشل لو الاسم مش موجود.
      const scheme = (cells[iScheme] || "").trim();
      if (!KNOWN_SCHEMES.has(scheme)) unknownScheme.add(scheme);
      const key = keyToken(cells[iKey] || "") || keyToken(cells[iChap] || "");
      if (code && key && KEYED_SCHEMES.has(scheme)) {
        const from = pageNumberOf(cells[iFrom] || "");
        const to = pageNumberOf(cells[iTo] || "");
        if (!keyed.has(code)) keyed.set(code, new Map());
        const m = keyed.get(code);
        const prev = m.get(key);
        if (!prev) m.set(key, { from, to });
        else {
          if (from != null && (prev.from == null || from < prev.from)) prev.from = from;
          if (to != null && (prev.to == null || to > prev.to)) prev.to = to;
        }
      }
    }
  }
  return { superseded, unverified, verified, keyed, unknownScheme };
})();

const seasons = argS ? seasonsAll.filter((s) => s.id === argS || s.code === argS) : seasonsAll;
if (argS && !seasons.length) { console.log(`✗ مفيش سلسلة بالمعرّف ${argS}`); process.exit(2); }
const ids = new Set();
let unverifiedNumbers = 0;
// عيب نشر: مسار خط بلا بادئة النشر = الخطوط واقعة على الموقع المنشور. فاشل، مش سطل — الملف مولّد والتصحيح سطر.
(() => {
  const f = path.join(ROOT, "src/styles/fonts.css");
  if (!fs.existsSync(f)) return;
  const css = fs.readFileSync(f, "utf8");
  const bad = [...css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)].map((m) => m[1]).filter((u) => !u.startsWith("/majra-platform/"));
  ok(bad.length === 0, `fonts.css: ${bad.length} مسار خط بلا بادئة /majra-platform/ (${bad.slice(0, 3).join(" · ")})`);
})();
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
/**
 * معرّفات مش بيانات: كود الحلقة (wd-s1-e12) · أكواد مواصفات (ISO 9906 · DIN 1952 · BS EN 752 · ASTM D3034)
 * · أكواد مراجع (UFC 3-230-01 · EM 1110-2-2504 · FHWA HDS-6) · أرقام بنود مركّبة (4-3-2) · سنة جوّه إحالة.
 * الكاتب مايشيلهاش من النص عشان يعدّي فحص، والفحص لازم يفرّق بينها وبين المقدار. بتتشال من عدّ
 * الأرقام بس — فحص الشرطة (DASH) بيفضل شغال على النص كامل، فأي مدى عددي لسه بيفشل.
 */
const IDENT = [
  /\b[a-z]{2,4}-s\d+-e\d+\b/gi,
  /\b(?:ISO|DIN|EN|BS|ASTM|ACI|ASCE|AWS|IEC|API|NFPA|AWWA|SASO|EOS|JIS|GOST|AISI|ANSI|CEN)\s*[-/]?\s*\d+[A-Za-z0-9.\-–/]*/gi,
  /\b(?:EM|UFC|TM|WSP|NAVEDTRA|NEH|FHWA|USBR|USACE|USDA|NRCS|SCS|HEC|TWRI|FAO|HDS|TR|TP|SRC)\s*-?\s*[\d\u0660-\u0669][\d\u0660-\u0669.\-–]*/gi,
  /(?:سنة|عام|سنه|إصدار|طبعة|نسخة|edition|ed\.|version)\s*(?:ال)?[\d\u0660-\u0669]{4}/gi,
  /\b[\d\u0660-\u0669]{1,4}(?:\s*[-–—]\s*[\d\u0660-\u0669]{1,4}){1,2}\b/g,
  // مقام أو أس في تعبير رياضي: V²/2g · Q²÷2gA² · x^2. الرقم ده معامل في معادلة،
  // مش مقدار مقيس محتاج صف مصدر. البوابة كانت بتمسك «2g» وتطلب له سند، فبتدفع المحتوى
  // يكتب «ضعف عجلة الجاذبية» بدل الرمز القياسي — وده أسوأ في كتاب هندسي.
  /[/÷^]\s*[\d\u0660-\u0669]+(?:[.,][\d\u0660-\u0669]+)?/g,
];
const stripIdentifiers = (t) => IDENT.reduce((s, re) => s.replace(re, " "), String(t));
/** سطر إعلان المرجع المطبوع اللي لازم يبان في نص الحلقة مرة واحدة قبل صفوف source_unheld. */
const UNHELD_DECL = (t) => /كتاب\s+مطبوع/.test(t) && /مش\s+متاح\s+عندنا/.test(t) && /(?:بالفصل|والفصل)[\s\S]{0,24}?مش\s+بالصفحة/.test(t);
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
    ok(typeof ep.duration_s === "number" && ep.duration_s > 30 && ep.duration_s < 900, `${tag}: مدة مقيسة غير معقولة ${ep.duration_s}`);
    if (released) {
      const rel = released.get(ep.id);
      ok(typeof rel === "number" && Math.abs(rel - ep.duration_s) <= 0.5, `${tag}: المدة المكتوبة ${ep.duration_s} مش مدة الملف المنشور ${rel}`);
    }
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
    // كل مادة لازم تشاور على وثيقة حقيقية: رقم موجود في المانيفست، أو — لو الوثيقة مش عندنا —
    // إعلان صريح (source_unheld) مع اسم الوثيقة. الرقم اللي مش في المانيفست أسوأ من مفيش رقم:
    // بيدي الطالب مصدر مش بتاع المادة.
    for (const m of ep.material ?? []) {
      ok(!!String(m.title || "").trim(), `${tag}: مادة بلا عنوان`);
      if (m.n != null) {
        ok(!MANIFEST || MANIFEST.has(String(m.n)), `${tag}: مادة «${String(m.title).slice(0, 40)}» برقم ${m.n} مش في المانيفست — رقم بلا وثيقة`);
        // رقم في المانيفست بس عنوانه مالوش أي كلمة مشتركة مع الوثيقة = رقم مش متحقق.
        // مسموح يفضل في البيانات (معلومة)، ممنوع يتطبع على الصفحة كرقم وثيقة.
        if (m.n_verified !== true) unverifiedNumbers++;
        // الرقم المخفي لازم معاه اسم وثيقته، وإلا القارئ شايف مادة بلا مصدر خالص.
        if (m.n_verified === false) ok(!!String(m.doc || "").trim(), `${tag}: مادة «${String(m.title).slice(0, 40)}» n_verified:false وبلا doc — الرقم مخفي ومالهاش اسم وثيقة`);
        // وحقل غايب = البوابة مش عارفة الرقم متحقق ولا مخفي، فمش تقدر تحكم.
        else if (m.n_verified !== true) ok(false, `${tag}: مادة «${String(m.title).slice(0, 40)}» برقم ${m.n} بلا n_verified — إما true (رقم متحقق) أو false مع doc`);
        // الشرط التاني: وثيقة صف المانيفست لازم تكون وثيقة المادة نفسها.
        // رقم في المانيفست بس لوثيقة تانية = رقم مش بتاع المادة، وأسوأ من مفيش رقم.
        if (!MANIFEST_INFO.hasFile) docUncheckable++;
        else if (!String(m.doc || "").trim()) docUncheckable++;
        else if (!sharesToken(m.doc, MANIFEST_INFO.docs.get(String(m.n)) || "")) docMismatch.push(`${tag}|${m.n}|${String(m.doc).replace(/\s+/g, " ").trim().slice(0, 80).trim()}`);
      }
      // مادة بلا رقم مش معناها وثيقة مش موجودة. الوثيقة ممكن تكون عندنا ومقروءة،
      // والرقم بس هو اللي مش معروف — دي document_held_no_code، وليست source_unheld.
      else ok(
        (m.source_unheld === true || m.document_held_no_code === true) && !!String(m.doc || "").trim(),
        `${tag}: مادة «${String(m.title).slice(0, 40)}» بلا رقم — لازم source_unheld أو document_held_no_code ومعاها doc`,
      );
    }

    const terms = (ep.transcript ?? []).find((b) => b.t === "ul")?.items ?? [];
    ok(terms.length >= 4, `${tag}: مصطلحات أقل من 4`);
    const latinTerms = terms.filter((t) => /\([A-Za-z]/.test(t.ar ?? "")).length;
    ok(latinTerms >= 3, `${tag}: مصطلحات إنجليزية أقل من 3 عند أول ذكر`);
    const heads = (ep.transcript ?? []).filter((b) => b.t === "h").length;
    ok(heads >= 4, `${tag}: أقسام قليلة (${heads})`);

    const scenes = ep.script?.scenes ?? [];
    ok(scenes.length >= 4, `${tag}: مشاهد أقل من 4`);
    const total = scenes.reduce((a, x) => a + (x.dur ?? 0), 0);
    ok(total > 0, `${tag}: مجموع المشاهد صفر`);
    for (const [si, sc] of scenes.entries()) {
      ok(!!sc.vo && !!sc.screen, `${tag}: مشهد ${sc.n} ناقص تعليق أو شاشة`);
      const words = (sc.vo ?? "").split(/\s+/).filter(Boolean).length;
      // العتبة كانت ٢٠ لأن جملة «الحلقة الجاية» كانت بتعدّ في طول التعليق. الجملة اتشالت،
      // فالعتبة بقت بتعدّ حشو. تعليق الإغلاق عتبته ٨ (مش فاضي)، وباقي المشاهد زي ما هي.
      const isClosing = si === scenes.length - 1;
      ok(words >= (isClosing ? 8 : 20), isClosing
        ? `${tag}: تعليق إغلاق فاضي في المشهد ${sc.n} (${words} كلمة)`
        : `${tag}: تعليق المشهد ${sc.n} قصير جداً (${words} كلمة)`);
      if (isClosing && words >= 8 && words < 12) shortClosers.push(`${tag} مشهد ${sc.n}: ${words} كلمة`);
    }
    for (const { where, text } of proseStrings(ep)) {
      if (/\.screen$/.test(where)) continue;
      ok(!PROMISE.test(text), `${tag}: وعد مكتوب بالإيد في ${where} — السطر ده بيتولّد من ترتيب السلسلة، مش يتكتب`);
    }

    ok((ep.quiz ?? []).length >= 3, `${tag}: أسئلة أقل من 3`);
    for (const [i, q] of (ep.quiz ?? []).entries()) {
      ok(!!q.q && !!q.why, `${tag}: سؤال ${i + 1} ناقص نص أو تفسير`);
      ok((q.options ?? []).length >= 3, `${tag}: سؤال ${i + 1} أقل من 3 اختيارات`);
      ok(Number.isInteger(q.a) && q.a >= 0 && q.a < (q.options ?? []).length, `${tag}: سؤال ${i + 1} إجابة مش على اختيار`);
    }

    const numbers = ep.numbers ?? [];
    const srcCount = numbers.filter((x) => (x.type || (x.src || x.external_source ? "source" : "")) === "source").length;
    if (srcCount > 0 && (CROP[ep.id] ?? []).length === 0) cropMissing.push(`${tag} (${srcCount} صف)`);
    const rules = ep.rules ?? [];
    ok(numbers.length > 0 || rules.length > 0, `${tag}: جدول الأرقام فاضي (ولا قواعد من المصدر)`);
    for (const r of rules) {
      ok(!!r.rule && !!r.src, `${tag}: صف قاعدة بلا نص أو مصدر`);
      // «صياغة تعليمية»: القاعدة بصياغتنا، مش منقولة حرفيًا. مالهاش صفحة تُطبع،
      // والمطلوب بدالها «basis» بيقول الوثيقة اللي الفكرة جاية منها. الصياغة مش فشل.
      if (r.phrasing === "own") {
        ownPhrasing.push(`${tag}: ${(r.rule || "").slice(0, 50)}`);
        ok(!!r.basis, `${tag}: قاعدة بصياغة تعليمية (phrasing: own) بلا «basis» بيقول أساسها`);
        continue;
      }
      ok(/(الفصل|الباب|القسم|البند|الجدول|§|Section|Chapter|Table|Fig)/.test(r.src) && /(ص|PDF)\s*[\d\u0660-\u0669]/.test(r.src), `${tag}: قاعدة بلا صفحة في المرجع (${(r.rule || "").slice(0, 40)})`);
    }
    const known = new Set(numbers.flatMap((x) => digits(x.v)));
    const crows = CROP[ep.id] ?? [];
    const epText = proseStrings(ep).map((q) => q.text || "").join(" ") + " " + (ep.transcript ?? []).map((b) => [b.text, b.ar, b.en, ...(b.items || []), ...(b.lines || []), b.note].filter(Boolean).join(" ")).join(" ") + " " + (ep.script?.scenes ?? []).map((x) => x.vo || "").join(" ");
    const GIVEN_DECL = /(معطيات اختيار|معطى اختيار|توضيحي|مش قيمة تصميم|ليست قيمة تصميم|حدود الدرس|افتراض توضيحي|معطيات المثال)/;
    // إعلان الصف نفسه للأمثلة اللي من عندنا — مش إعلان على مستوى الحلقة.
    const OWN_ROW = /(من عندنا|من إعدادنا|مثالنا|من تأليفنا|أرقامنا)/;
    // إعلان الصف نفسه لـ given في الحلقات متعددة المصادر.
    const GIVEN_ROW = /(معطى اختياري|معطيات اختيار|توضيحي|مش قيمة تصميم|افتراض توضيحي|في المثال)/;
    const hasSteps = /[=×÷]/.test(epText);
    // مصادر الحلقة: أكواد المادة + أكواد src في الصفوف. أكتر من واحد = حلقة متعددة المصادر.
    const epCodes = new Set();
    for (const m of (ep.material ?? [])) { const c = String(m?.n ?? "").trim(); if (c) epCodes.add(c); }
    for (const x of numbers) for (const c of String(x.src || "").matchAll(/(?:كود|SRC[-/])\s*(\d+)/g)) epCodes.add(c[1]);
    const multiSourceEp = epCodes.size > 1;
    // ٢٠ ديسمبر ٢٠٢٦: methodology_ref إسناد منهج مش مصدر محتوى. لو نفس الكود ظهر في src
    // أي صف given/source في نفس الحلقة، يبقى المحتوى متبنى عليه — ومكانه material مش هنا.
    const methCodes = new Set((ep.methodology_ref ?? []).map((m) => String(m?.n ?? "").trim()).filter(Boolean));
    if (methCodes.size) {
      for (const x of numbers) {
        const xt = x.type || (x.src || x.external_source ? "source" : null);
        if (xt !== "given" && xt !== "source") continue;
        for (const c of String(x.src || "").matchAll(/(?:كود|SRC[-/])\s*(\d+)/g)) {
          ok(!methCodes.has(c[1]), `${tag}: كود ${c[1]} في methodology_ref وبيستند له صف ${xt} «${x.v}» — إسناد منهج مش مصدر محتوى`);
        }
      }
    }
    let srcRows = 0;
    for (const x of numbers) {
      const xType = x.type || (x.src || x.external_source ? "source" : null);
      if (!xType) { fails.push(`${tag}: صف ${x.v} بلا نوع (source/given/derived) وبلا مصدر`); continue; }
      if (xType === "given") {
        ok(!!x.what, `${tag}: صف given ${x.v} بلا شرح`);
        ok(GIVEN_DECL.test(epText), `${tag}: صف given ${x.v} بلا سطر إعلان في الحلقة (معطيات اختيار توضيحي مش قيمة تصميم)`);
        // ٢٠ ديسمبر ٢٠٢٦: حلقة بأكتر من مصدر ممنوع فيها إعلان given على مستوى الحلقة —
        // الإعلان الواحد بيخلي صفوف من مصادر مختلفة تتكلم بصوت واحد. الإعلان يتقفل على الصف.
        if (multiSourceEp) {
          ok(GIVEN_ROW.test(String(x.what || "")), `${tag}: صف given ${x.v} في حلقة متعددة المصادر — الشرح لازم يحمل إعلانه في الصف نفسه`);
        }
        continue;
      }
      if (xType === "derived") {
        ok(!!x.what, `${tag}: صف derived ${x.v} بلا شرح`);
        ok(hasSteps, `${tag}: صف derived ${x.v} والمعادلة/التعويض مش في نص الحلقة`);
        continue;
      }
      if (xType === "source_unheld") {
        // مرجع مطبوع مش عندنا كنسخة رقمية: إحالة بالباب والفصل، مش بالصفحة. سطل منفصل، مش متحقَّق أبدًا.
        unheld.push(`${tag}: صف ${x.v}`);
        ok(!!x.what, `${tag}: صف source_unheld ${x.v} بلا شرح`);
        const usrc = String(x.src || x.external_source || "");
        ok(/باب|فصل/.test(usrc), `${tag}: صف source_unheld ${x.v} src مفيهوش «باب» ولا «فصل» (${usrc.slice(0, 60)})`);
        ok(x.page == null, `${tag}: صف source_unheld ${x.v} فيه رقم صفحة (${x.page}) — النوع ده بالباب والفصل بس`);
        ok(x.page_source == null, `${tag}: صف source_unheld ${x.v} فيه page_source — النوع ده بالباب والفصل بس`);
        ok(x.code == null, `${tag}: صف source_unheld ${x.v} فيه كود ${x.code} — النوع ده بالباب والفصل بس`);
        ok(UNHELD_DECL(epText), `${tag}: صف source_unheld ${x.v} والحلقة مفيهاش سطر إعلان «كتاب مطبوع مش متاح عندنا كنسخة رقمية… بالفصل مش بالصفحة»`);
        continue;
      }
      if (xType === "own") {
        // مثال من عندنا: مالهوش مصدر، فمالوش اقتباس. الإعلان بيتقفل على الصف نفسه
        // مش على نص الحلقة — إعلان واحد في أول حلقة مش إعلان لكل صف (قرار ٢٠ ديسمبر ٢٠٢٦).
        ok(!!x.what, `${tag}: صف own ${x.v} بلا شرح`);
        ok(OWN_ROW.test(String(x.what || "")), `${tag}: صف own ${x.v} — الشرح نفسه مش بيقول إنه من عندنا (لازم «من عندنا» أو «من إعدادنا» في الصف)`);
        ok(!/كود\s*\d+/.test(String(x.src || "")), `${tag}: صف own ${x.v} بيحمل كود مصدر — متناقض`);
        continue;
      }
      if (xType !== "source") { fails.push(`${tag}: صف ${x.v} نوع غير معروف «${xType}»`); continue; }
      srcRows++;
      if (!x.src && x.external_source) x.src = x.external_source;
      ok(!!x.what && !!x.src, `${tag}: صف رقم بلا شرح أو مصدر (${x.v})`);
      const src = String(x.src || "");
      ok(/(الفصل|الباب|القسم|البند|الجدول|§|Section|Chapter|Table|Fig)/.test(src) && src.length > 25, `${tag}: مرجع الرقم ${x.v} ناقص (لازم مجلد وفصل ومثال)`);
      // صارم: صفحة مطبوعة + كود في المانيفست + كروب + ممنوع الإسناد لكود موضوع على المنصة
      // مُحدِّد مطبوع مسمّى (B-1 · A-3 · Appendix B-1 · ملحق B-1) بيعدّ موضعًا متحققًا — بشرط الكود مسجّل ومتحقق
      const locCode = (() => {
        const own = String(x.code ?? "").match(/\d+/);
        if (own) return String(Number(own[0]));
        const m = src.match(/SRC-(\d+)/);
        return m ? String(Number(m[1])) : null;
      })();
      const namedLocator = /(?:ص|Appendix|App\.|ملحق|الملحق)\s*[A-Za-z]\s*[-–]\s*\d+/.test(src) && !!locCode && OFFSETS.verified.has(locCode);
      // تلات حالات، مش حالة واحدة:
      // وثيقة عندنا وبلا صفحة → عيب حقيقي (يفشل).
      // وثيقة مش عندنا وبلا صفحة → محجوب، مش عيب (عدّاد لوحده، مابيمنعش السلسلة).
      // وثيقة مش عندنا وفيه صفحة → أخطر من الأول: رقم على وثيقة مش موجودة.
      const hasPageNum = /ص\s*[\d\u0660-\u0669]|PDF\s*[\d\u0660-\u0669]/.test(src);
      // إشارتين متسجلتين لنفس الحالة: source_unheld (وثيقة مش عندنا) أو n_verified:false
      // (الرقم مش بيتحقق منه على وثيقة). الاتنين معناهم إن الصفحة مش تحت إيدنا.
      // الوثيقة اللي عندنا ومقروءة (document_held_no_code) مابتتحسبش «مش عندنا»: صفحتها مقروءة فعلًا.
      const onUnheld = (ep.material ?? []).some((m) => String(m.n) === String(locCode) && m.document_held_no_code !== true && (m.source_unheld === true || m.n_verified === false));
      if (onUnheld && hasPageNum) fails.push(`${tag}: صف ${x.v} فيه رقم صفحة على مصدر مش عندنا (${locCode}) — رقم على وثيقة مش موجودة أسوأ من مفيش رقم`);
      else if (onUnheld) blocked.push(`${tag}: صف ${x.v} محجوب على مصدر مش عندنا (${locCode})`);
      else ok(namedLocator || hasPageNum, `${tag}: صارم — صف ${x.v} بلا رقم صفحة`);
      ok(!TOPIC.test(src), `${tag}: صارم — صف ${x.v} بيسند لكود موضوع على المنصة (المنصة مش مصدر لذاتها)`);
      const mSRC = src.match(/SRC-([^\s،,؛;)|]*)/);
      let code = null;
      if (mSRC) {
        if (!/^\d+$/.test(mSRC[1])) { fails.push(`${tag}: صف ${x.v} كود غير صالح «SRC-${mSRC[1]}» (الأكواد أرقام بس)`); continue; }
        code = String(Number(mSRC[1]));
      }
      if (MANIFEST) {
        const nums = code ? [code] : (src.match(/(?<![\d-])\d{1,3}(?![\d-])/g) || []);
        // سجلين للحقيقة، وواحد منهم مش كفاية: المانيفست للوثائق اللي عندنا (بملف وبصمة)،
        // وسجل-SRC للمصادر اللي برّه المكتبة (بلا ملف وبلا صفحة). الفاحص بيقرا الاتنين قبل ما يعدّ.
        // والتحذير بيتقال على كود مُعلن بس — مش على أي رقم في النص الحر: الصف اللي مالوش كود
        // مكانه سلة noCode، واللي بيصطاد رقم من جملة بيفتح ١٠٥٨ تحذير كاذب ويدفن الحقيقي.
        if (code && !MANIFEST.has(code) && !SRCREG.has(code)) warn(`${tag}: تحذير — صف ${x.v} بلا كود مصدر في أي سجل (لا مانيفست ولا سجل-SRC)`);
        if (code && MANIFEST_INFO.nonCitable.has(code)) fails.push(`${tag}: صف ${x.v} بيستشهد بكود ${code} معلّم citable=no`);
      }
      // بوابات على الأعمدة المهيكلة (codemod) — مش على النص الحر
      const sCode = x.code != null ? String(Number(x.code)) : null;
      if (sCode && OFFSETS.superseded[sCode]) fails.push(`${tag}: صف ${x.v} بيستشهد بكود ${sCode} مسحوب (superseded_by → ${OFFSETS.superseded[sCode].by})`);
      if (sCode && !x.code_source) fails.push(`${tag}: صف ${x.v} فيه كود ${sCode} بلا code_source`);
      // صف source بلا كود مكتبة: سطل محسوب، مش تفشيل — بس مش متحقَّق أبدًا.
      const writerCode = code && Number(code) >= 900 && Number(code) <= 999 && SRCREG.has(code);
      if (!sCode && !writerCode) noCode.push(`${tag}: صف ${x.v}`);
      if (sCode && OFFSETS.unverified.has(sCode) && x.page != null) unverified.push(`${tag}: صف ${x.v} كوده ${sCode} حالته «غير متحقق» وفيه رقم صفحة (${x.page})`);
      if (x.page_source === 'verified') fails.push(`${tag}: صف ${x.v} page_source=verified مش مسموح — التحقق من حق المكتبة مش من الكومود`);
      if (x.page != null && !x.page_source) fails.push(`${tag}: صف ${x.v} فيه page بلا page_source`);
      if (RESTRICTED[sCode || code]) restricted.push(`${tag}: صف ${x.v} كود ${sCode || code}`);
      if (code && Number(code) >= 900 && Number(code) <= 999) {
        ok(SRCREG.has(code), `${tag}: صف ${x.v} كود ${code} في نطاق الكاتب ومش مسجّل في سجل-SRC`);
      }
      // الصفحة بتتقري زي ما هي مطبوعة. «2-2» لو اتشالت منها غير الأرقام تبقى 22 — رقم مش في الوثيقة.
      const pageField = x.page != null ? String(x.page) : null;
      const printedRaw = x.printed ? String(x.printed) : (pageField || ((src.match(/ص\s*([\d\u0660-\u0669][\d\u0660-\u0669.\-]*)/) || [])[1] || null));
      // البوابة بتشتغل على كود مهيكل بس: رقم في جملة مش تعريف بكود.
      const spans = sCode ? OFFSETS.keyed.get(sCode) : null;
      const loc = printedRaw ? parsePageLocator(printedRaw, spans) : null;
      if (printedRaw && !loc) unparsedPage.push(`${tag}: صف ${x.v} صفحة «${printedRaw}» — الشكل مش مفهوم (المتوقع: 24 · 2-2 · 16A-1 · II.5-45)`);
      else if (loc && loc.key == null && sCode && spans && spans.size) {
        const k0 = [...spans.keys()][0];
        unparsedPage.push(`${tag}: صف ${x.v} رقم عريان «${printedRaw}» وكود ${sCode} بترقيم فصل-صفحة — اكتب الباب في المرجع: «${k0}-${loc.page}» (مفاتيح الكود: ${[...spans.keys()].join("/")})`);
      } else if (loc && loc.key != null && sCode && spans && spans.size) {
        const span = spans.get(loc.key);
        if (!span) fails.push(`${tag}: صف ${x.v} صفحة «${printedRaw}» بمفتاح ${loc.key} — كود ${sCode} مفيهوش المفتاح ده (مفاتيحه: ${[...spans.keys()].join("/")}) — يا المفتاح غلط يا الجدول ناقص صف للباب ده`);
        else if (loc.page != null && span.from != null && span.to != null && (loc.page < span.from || loc.page > span.to))
          fails.push(`${tag}: صف ${x.v} صفحة «${printedRaw}» بره المدى المقيس ${loc.key}-${span.from}…${loc.key}-${span.to} — يا الصفحة مش مقيسة (المكتبة تقيسها) يا الرقم غلط`);
      }
      const pg = printedRaw ? dashNorm(printedRaw) : null;
      const match = pg ? crows.find((c) => dashNorm(String(c.page)) === pg) : null;
      if (!match) warn(`${tag}: تحذير — صف ${x.v} بلا كروب على صفحته ${pg || "?"}`);
      else if (match.crop && !fs.existsSync(path.isAbsolute(match.crop) ? match.crop : path.join(ROOT, match.crop))) notReachable.push(`${tag}: صف ${x.v}`);
    }
    for (const { where, text } of proseStrings(ep)) {
      if (!text) continue;
      const t = stripSymbols(clean(text), symbols);
      if (DASH.test(t)) fails.push(`${tag}: شرطة بين رقمين في ${where}: ${text.slice(0, 60)}`);
      for (const d of digits(stripIdentifiers(t))) if (!known.has(d)) fails.push(`${tag}: رقم ${d} في ${where} بلا صف مصدر — «${text.slice(0, 70)}»`);
    }
  }
  const missing = units
    .map((u, i) => `${s.code}-${String(i + 1).padStart(2, "0")} ${u}`)
    .filter((x) => !served.has(x.slice(0, 5)));
  console.log(`${s.id}: ${s.episodes.length} حلقة · وحدات مخدومة ${served.size} من ${units.length}`);
  if (missing.length) console.log(`  وحدات غير مخدومة:\n   ${missing.join("\n   ")}`);
}

const REPO_NOTES = [];
if (unverifiedNumbers) REPO_NOTES.push(`مواد برقم غير متحقق: ${unverifiedNumbers} — الصفحة بتطبع اسم الوثيقة بدل الرقم (n_verified: false)`);
if (MANIFEST_INFO.dupes.length) REPO_NOTES.push(`المانيفست: ${MANIFEST_INFO.dupes.length} كود مكرر (${MANIFEST_INFO.dupes.join(", ")}) — تقرير المانيفست، مش ملاحظة على سلسلة`);
if (MANIFEST && !MANIFEST_INFO.hasCitable) REPO_NOTES.push("المانيفست مفيهوش عمود citable — فحص citable=no متعطّل");

const scope = argS ? `السلسلة ${argS}` : "كل السلاسل";
if (cropMissing.length) console.log(`\nℹ كروب اختياري: ${cropMissing.length} حلقة فيها صفوف source ومفيش صفوف كروب — الكروب مش بوابة (مش تفشيل)`);
if (OFFSETS.unknownScheme.size) console.log(`\nℹ صيغة ترقيم مش معرّفة: ${[...OFFSETS.unknownScheme].join(" · ")} — القارئ مش بيعرفها، فبتتقرا كأنها بلا ترقيم`);
if (unparsedPage.length) {
  console.log(`\nℹ صفحة مش مفهومة: ${unparsedPage.length} صف — الرقم مش اتخمّن ومش اتحوّل، والصف بيقول اللي بيصلحه يعمل إيه`);
  for (const u of (process.env.UNPARSED_ALL ? unparsedPage : unparsedPage.slice(0, 20))) console.log(` - ${u}`);
  if (unparsedPage.length > 20) console.log(` - … و${unparsedPage.length - 20} كمان`);
}
if (unverified.length) {
  const eps = new Set(unverified.map((u) => (u.match(/^\s*-?\s*([a-z]+-s\d+-e\d+):/) || [])[1]).filter(Boolean));
  console.log(`\nℹ موضع غير متحقق: ${unverified.length} صف في ${eps.size} حلقة — مستنيين فحص المكتبة (مش تفشيل)`);
}
// التحذيرات تطبع دايماً، حتى لما فيه ملاحظات — قاعدة تحت القياس لازم تبان مع الرفض.
if (warns.length) {
  console.log(`\n⚠ ${warns.length} تحذير في ${scope} (قواعد تحت القياس: كود المانيفست والكروب)`);
  if (notReachable.length) console.log(`حالة مش في المتناول: ${notReachable.length} صف — الكروب مش على القرص (ملفات المكتبة مش في الشجرة). مش عيب في المحتوى، ومش تحذير.`);
if (process.argv.includes("--warns")) for (const w of warns) console.log(" -", w);
}
if (unheld.length) console.log(`\nℹ unheld: ${unheld.length} صف — مراجع مطبوعة مش عندنا كنسخة رقمية، إحالة بالباب والفصل (مش متحقَّق)`);
if (restricted.length) {
  const per = {};
  for (const r of restricted) { const k = (r.match(/كود\s*(\d+)/) || [])[1] || "?"; per[k] = (per[k] || 0) + 1; }
  console.log(`\nℹ مرخّص تقييدًا: ${restricted.length} صف — كود حقوقه محفوظة (${Object.entries(per).map(([k, v]) => `${k}: ${v}`).join(" · ")}) — سطل، مش تفشيل`);
}
if (noCode.length) {
  const per = {};
  for (const n of noCode) { const k = (n.match(/^\s*-?\s*([a-z]+-s\d+)-e\d+:/) || [])[1] || "?"; per[k] = (per[k] || 0) + 1; }
  const breakdown = Object.entries(per).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}: ${v}`).join(" · ");
  console.log(`\nℹ بلا كود: ${noCode.length} صف — صف source بلا كود مكتبة (code + code_source) ولا كود ٩٠٠–٩٩٩ مسجّل (مش متحقَّق، مش تفشيل)`);
  console.log(`   ${breakdown}`);
}
if (shortClosers.length) {
  console.log(`\nℹ تعليقات إغلاق بين ٨ و١٢ كلمة (للمراجعة، مش فشل): ${shortClosers.length}`);
  for (const c of shortClosers) console.log(" -", c);
}
if (ownPhrasing.length) {
  console.log(`\nℹ صياغة تعليمية: ${ownPhrasing.length} قاعدة بصياغتنا (phrasing: own) — منشورة ومعلَّمة، ومش نقل حرفي فمالهاش صفحة`);
  for (const c of ownPhrasing) console.log(" -", c);
}
// ── شرط «وثيقة الصف هي وثيقة المادة»: سقف بالاسم، مش حيطة.
// الشرط مركّب («الرقم في المانيفست» و«وثيقة الصف هي وثيقة المادة»)، والناحية الصح في الدين
// القايم مش معروفة — فتتسجّل بالاسم، والزيادة عليها = FAIL.
{
  const MBASE = path.join(ROOT, "docs/material-number-doc-baseline.txt");
  const MHEAD = "# مواد رقمها في المانيفست بس وثيقة صف المانيفست مش وثيقة المادة (الحلقة | الرقم | doc في البيانات).\n# الشرط مركّب: الرقم في المانيفست «و» وثيقة الصف هي وثيقة المادة. الناحية الصح مش معروفة، فتتسجّل، مش تتصلّح بالتخمين.";
  const mSeeded = fs.existsSync(MBASE);
  const mBase = mSeeded ? fs.readFileSync(MBASE, "utf8").split(/\r?\n/).map((x) => x.trim()).filter((x) => x && !x.startsWith("#")) : [];
  const mBaseSet = new Set(mBase);
  const mCur = new Set(docMismatch);
  const mFresh = docMismatch.filter((x) => !mBaseSet.has(x));
  const mFixed = mBase.filter((x) => !mCur.has(x));
  // السقف على كل السلاسل: التشغيل بـ--series بيقارن بس ومش بيكتب الملف —
  // وإلا تشغيل سلسلة واحدة يمسح دين باقي السلاسل ويبان «نزل» وهو ما نزلش.
  // والكتابة كمان بفلاج صريح --write-baseline: بوابة بتعدّل معيارها لوحدها في كل تشغيل مش بوابة.
  const mWrite = () => { if (argS || !argWB) return false; fs.writeFileSync(MBASE, MHEAD + "\n" + docMismatch.join("\n") + (docMismatch.length ? "\n" : "")); return true; };
  if (!MANIFEST_INFO.hasFile) {
    console.log("\nℹ شرط ناقص: المانيفست مفيهوش عمود file — شرط «وثيقة الصف هي وثيقة المادة» مش قابل للتنفيذ، ومش «سليم»");
  } else if (docUncheckable) {
    console.log(`\nℹ شرط ناقص: ${docUncheckable} مادة رقمها في المانيفست وبلا doc في البيانات — الشرط التاني («وثيقة الصف هي وثيقة المادة») مش قابل للتنفيذ عليها`);
  }
  if (!mSeeded) {
    mWrite();
    if (argS) console.log(`ℹ السقف مش متأسس بعد — شغّل من غير --series عشان يتكتب: ${docMismatch.length} مادة في ${scope}`);
    else if (!argWB) console.log(`ℹ السقف مش متأسس بعد: ${docMismatch.length} مادة — شغّل بـ--write-baseline عشان يتأسس`);
    else console.log(`ℹ شرط تاني مسجّل: ${docMismatch.length} مادة رقمها في المانيفست لوثيقة تانية — السقف اتأسس في docs/material-number-doc-baseline.txt · أي زيادة = FAIL`);
  } else if (mFresh.length) {
    console.error(`✗ شرط ناقص جديد: ${mFresh.length} مادة رقمها في المانيفست لوثيقة تانية (السقف ${mBase.length}) — ${mFresh.slice(0, 5).join(" · ")}`);
    fails.push(`شرط «وثيقة الصف هي وثيقة المادة»: ${mFresh.length} مادة جديدة رقمها في المانيفست لوثيقة تانية — ${mFresh.slice(0, 5).join(" · ")}`);
  } else if (mFixed.length && !argS) {
    const wrote = mWrite();
    console.log(`ℹ شرط تاني نزل: ${mBase.length} → ${docMismatch.length} (اتصلح ${mFixed.length}) · ${wrote ? "اتكتب في docs/material-number-doc-baseline.txt" : "الملف زي ما هو — شغّل بـ--write-baseline عشان يتكتب"}`);
  } else if (argS) {
    console.log(`ℹ شرط تاني في ${scope}: ${docMismatch.length} مادة من أصل ${mBase.length} على مستوى كل السلاسل · صفر جديد`);
  } else {
    console.log(`ℹ شرط تاني: ${docMismatch.length} مادة رقمها في المانيفست لوثيقة تانية — مسجّلة بالاسم، صفر جديد`);
  }
}

// ── سقف ملاحظات السلاسل: اتجاه واحد، زي check-quote-verbatim وcheck-claim-quotes.
// الزيادة = FAIL · النزول لازم يحدّث docs/series-fails-baseline.txt والرقم في السكربت في نفس الكوميت.
const FAILS_CEILING_MAX = 172; // أدنى سقف مسجّل تاريخيًا — ينزل بس
{
  const FBASE = path.join(ROOT, "docs/series-fails-baseline.txt");
  const FHEAD = "# ملاحظات check-series المسجّلة بالاسم (سطر لكل ملاحظة). السقف ممنوع يزيد: أي سطر جديد = FAIL، وأي سطر بيتصلح لازم يتشال من هنا ويتحدّث FAILS_CEILING_MAX في scripts/check-series.mjs في نفس الكوميت.";
  const seeded = fs.existsSync(FBASE);
  const base = seeded ? fs.readFileSync(FBASE, "utf8").split(/\r?\n/).map((x) => x.trim()).filter((x) => x && !x.startsWith("#")) : [];
  const baseSet = new Set(base);
  const cur = fails.map((f) => String(f).replace(/\s+/g, " ").trim());
  const curSet = new Set(cur);
  const fresh = cur.filter((x) => !baseSet.has(x));
  const fixed = base.filter((x) => !curSet.has(x));
  const write = () => { if (argS || !argWB) return false; fs.writeFileSync(FBASE, FHEAD + "\n" + cur.join("\n") + (cur.length ? "\n" : "")); return true; };
  console.log(`\nℹ ملاحظات check-series: ${cur.length} · السقف المسجّل: ${seeded ? base.length : "مش متأسس"} · أدنى سقف مسموح: ${FAILS_CEILING_MAX}`);
  if (blocked.length) console.log(`ℹ محجوب على مصدر مش عندنا: ${blocked.length} صف — مش عيب، بيتقفل لما المصدر ييجي`);
  if (!seeded) {
    if (argS || !argWB) console.log(`ℹ السقف مش متأسس — شغّل من غير --series مع --write-baseline`);
    else { write(); console.log(`ℹ السقف اتأسس على ${cur.length}`); }
  } else if (cur.length > FAILS_CEILING_MAX) {
    // ترتيب الإبلاغ: القايمة الجديدة بتتطبع قبل الخروج، وإلا البوابة بتقول «السقف اتزوّد»
    // من غير ما تسمّي الملاحظة اللي زوّدته — وده كان بيخلّي التشخيص تخمين.
    if (fresh.length) {
      console.error(`✗ ${fresh.length} ملاحظة جديدة فوق السقف ${base.length} في ${scope}:`);
      for (const f of fresh.slice(0, 40)) console.error(" -", f);
      if (fresh.length > 40) console.error(` - … و${fresh.length - 40} كمان`);
    }
    console.error(`✗ السقف اتزوّد: ${cur.length} فوق أدنى سقف مسجّل ${FAILS_CEILING_MAX} — السقف ممنوع يزيد، ينزل بس`);
    process.exit(1);
  } else if (fresh.length) {
    console.error(`✗ ${fresh.length} ملاحظة جديدة فوق السقف ${base.length} في ${scope}:`);
    for (const f of fresh.slice(0, 40)) console.error(" -", f);
    if (fresh.length > 40) console.error(` - … و${fresh.length - 40} كمان`);
    process.exit(1);
  } else if (fixed.length && !argS) {
    console.error(`✗ السقف نزل: ${base.length} → ${cur.length} (اتصلح ${fixed.length}) — شغّل --write-baseline وحدّث FAILS_CEILING_MAX في نفس الكوميت`);
    process.exit(1);
  } else {
    console.log(`✓ صفر ملاحظة جديدة في ${scope} (${cur.length} مسجّلة بالاسم)`);
  }
}
if (REPO_NOTES.length) console.log(`\nℹ ملاحظات المستودع (مرة واحدة): ${REPO_NOTES.join(" · ")}`);
if (!fails.length) console.log(`\n✓ صفر ملاحظة في ${scope}`);
if (REPO_NOTES.length) console.log(`\nℹ ملاحظات المستودع (مرة واحدة): ${REPO_NOTES.join(" · ")}`);
