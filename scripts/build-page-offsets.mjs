// يبني docs/page-offsets.csv من مصدرين:
//   ١) docs/file-ranges-<date>.csv  — المديات المقيسة (تغلب حيث لها تغطية)
//   ٢) docs/page-offsets.csv        — الصفوف القديمة (تفضل حيث مفيش تغطية)
//
// القواعد:
//   - القرار على مستوى المدى مش الكود: صف قديم بيتشال بس لو صفوف الجدول الجديد بتغطي
//     كل صفحاته. فيه صفحة واحدة مش مغطاة = الصف يفضل csv-legacy.
//   - صف الجدول اللي ملفه بلا بصمة ما بيدخلش. والصف اللي بصمته بتخالف
//     docs/source-manifest.csv ما بيدخلش كمان — مصدرين بيتخانقوا على هوية الوثيقة،
//     والقرار مش قرار المولّد. الاتنين بيتطبعوا بالاسم، والصف القديم بيفضل مكانه.
//   - مفيش صف بيتحذف من غير ما يتقال عدده وسببه.
//
// الاستخدام:
//   node scripts/build-page-offsets.mjs --check --rows 5
//   node scripts/build-page-offsets.mjs --write
//   node scripts/build-page-offsets.mjs --write --out /tmp/x.csv
//
// الأعمدة اللي بيضيفها المولّد: offset_source · origin · warning

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const RANGES = path.join(ROOT, "docs", "file-ranges-2026-12-08.csv");
// الصفوف القديمة بتتقرا من ملف مجمّد، مش من ناتج آخر تشغيل.
// قراءة الناتج نفسه بتخلي كل تشغيل يزوّد الصفوف المقيسة كأنها قديمة — الملف بيكبر وما بيستقرش.
const LEGACY = path.join(ROOT, "docs", "page-offsets.legacy.csv");
const CURRENT = fs.existsSync(LEGACY) ? LEGACY : path.join(ROOT, "docs", "page-offsets.csv");
const outIdx = process.argv.indexOf("--out");
const OUT = outIdx > -1 ? process.argv[outIdx + 1] : path.join(ROOT, "docs", "page-offsets.csv");

// كود ٣٣٥: نافذة PDF 74–77 قرأت +18 بدل +17. التحذير مكتوب بالحرف من صاحب القرار،
// مش مستخرج من نص حر بالتخمين.
const WARNINGS = {
  "335": "PDF 74-77 reads +18",
  "50": "الإزاحة صفر جاية من مرساة المكتبة، مش قياس مستقل: الترويسة والتذييل فاضيين في طبقة النص (٥ نقاط بس) — مستني عينة رندر",
  "51": "١٠٥ بطاقة على ترقيم مزدوج — تحذير مسجّل، مش عيب",
};

// كود ٤١ الجزء ٢: مصدرين مسجّلين مختلفين على بداية الجزء (٢٨٣ في صف الجدول، ٢٨٧ في points_measured)
// ومحدش فتح الملف. ٦٠٦−٢٨٣+١ = ٣٢٤ و٦٠٦−٢٨٧+١ = ٣٢٠. بيدخل UNVERIFIED بمدى فاضي لحد ما حد يقرا PDF 1 و PDF 324.
const UNVERIFIED_ROWS = new Map([
  ["104|front-matter-2", "مدى ١–٢٢٠ بإزاحة −207 بيتداخل مع أبواب I–VIII (١–٢٠٨، +33): ترقيمين على نفس الأرقام، محدش فتح الملف؛ المطلوب قراءة PDF 1/7/30/220 من كود ١٠٤"],
  ["41|الجزء 2", "بداية الجزء ٢ مسجّلة ٢٨٣ (evidence: PDF 1 = ص 283) و٢٨٧ (points_measured: ٢٨٧–٦٠٦) — محدش فتح الملف؛ المطلوب قراءة PDF 1 و PDF 324"],
]);
const unverifiedKey = (r) => `${(r.code || "").trim()}|${(r.key || "").trim()}`;

// أكواد اتقرر إنها تفضل بره الشجرة لحد ما هوية الوثيقة تتحسم (كود ٤٣: مانيفست الريبو
// وجدول المديات بيشاوروا على وثيقتين مختلفتين). صفوفهم القديمة بتفضل، وحالة بصمتهم
// بتقول إن السبب مش قياس ناقص — السبب إن المصدر نفسه غير محسوم.
const UNRESOLVED_SOURCE = new Set();

// صفوف بصمتها اتنقلت من ملف تاني: البصمة موجودة بس مش على الملف ده.
// المفتاح كود|عدد الصفحات، والقرار من صاحب البيانات — مش المولّد.
// كود ٢٨٤: الملف المقيس (١٠٥٤ صفحة) مش النسخة الموجودة (٧٤٠) — بصمته مش بتثبت القياس.
const SHA_CONFLICT_ROWS = new Map([
  ["284|1054", "SHA_CONFLICT: الملف المقيس ١٠٥٤ صفحة مش النسخة الموجودة ٧٤٠ — البصمة مش بتثبت القياس"],
  ["57|185", "EDITION_NO_FILE: طبعة ١٨٥ صفحة (+13) بلا ملف على الديسك ولا بصمة — نفس باب ومدى طبعة ١٩١ (+14) بإزاحة تانية"],
]);

// ------------------------------------------------------------------ CSV

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
      } else field += ch;
      continue;
    }
    if (ch === '"') { quoted = true; continue; }
    if (ch === ",") { row.push(field); field = ""; continue; }
    if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; continue; }
    if (ch === "\r") continue;
    field += ch;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((x) => String(x).trim()));
}

function toCsv(header, rows) {
  const esc = (v) => {
    const s = v == null ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [header.map(esc).join(",")];
  for (const r of rows) lines.push(header.map((h) => esc(r[h])).join(","));
  return lines.join("\n") + "\n";
}

function readTable(p) {
  const raw = parseCsv(fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
  const head = raw[0].map((h) => h.trim());
  return raw.slice(1).map((r) => {
    const o = {};
    head.forEach((h, i) => (o[h] = r[i] ?? ""));
    return o;
  });
}

// أي حرف غير ASCII في عمود رقمي بيتطبع: U+2212 (−) بيكسر أي parser بسيط.
function asciiDigits(v) {
  if (v == null) return "";
  return String(v)
    .replace(/[\u2212\u2013\u2014]/g, "-")
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

function isNumericOffset(v) {
  return /^[+-]?\d+$/.test(asciiDigits(v).trim());
}

// ------------------------------------------------------------------ قراءة

const curRaw = parseCsv(fs.readFileSync(CURRENT, "utf8").replace(/^\uFEFF/, ""));
const curHeader = curRaw[0].map((h) => h.trim());
const curRows = curRaw.slice(1).map((r) => {
  const o = {};
  curHeader.forEach((h, i) => (o[h] = r[i] ?? ""));
  return o;
});

const rngRows = readTable(RANGES);

// الكود الواحد ممكن يكون عنده أكتر من صف في المانيفست (أجزاء). تخزين صف واحد بيسقط
// بصمة الجزء التاني، والكود كله بيتشال كأنه متعارض. بنخزّن كل بصمات الكود.
const repoManifest = new Map();
{
  const p = path.join(ROOT, "docs", "source-manifest.csv");
  if (fs.existsSync(p)) {
    for (const r of readTable(p)) {
      const c = (r.code || "").trim();
      if (!c) continue;
      if (!repoManifest.has(c)) repoManifest.set(c, new Set());
      const sh = (r.sha256 || "").trim().toLowerCase();
      if (sh) repoManifest.get(c).add(sh);
    }
  }
}

// ------------------------------------------------------------------ استثناءات

// صف بلا بصمة (ملف مش على الديسك) بيدخل بـsha_from_log. الغياب مش تناقض:
// «مفيش بصمة» صف ناقص، و«بصمة غلط» صف كاذب — والاتنين ما يتعاملوش بنفس الاستثناء.
const excludedNoSha = [];
const excludedConflict = rngRows.filter((r) => String(r.evidence || "").includes("SHA_CONFLICT"));
// المقارنة بالبصمة بتنفع لكود له صف واحد. الكود متعدد الأجزاء عنده بصمة لكل جزء
// ومانيفست الريبو بيحمل بصمة واحدة — فالمقارنة هناك مستحيلة، وبتتطبع كحالة مش كخطأ.
const rangeRowsByCode = new Map();
for (const r of rngRows) {
  const c = (r.code || "").trim();
  if (!rangeRowsByCode.has(c)) rangeRowsByCode.set(c, []);
  rangeRowsByCode.get(c).push(r);
}
// نفس سؤال بوابة البصمة: بصمة مانيفست الريبو موجودة في بصمات صفوف الكود؟
// لو مفيش صف واحد بيطابقها، الكود كله ما بيدخلش من الجدول — والصفوف القديمة بتفضل مكانها.
// السبب: القارئ بيمشي على الإزاحات، فصف بيشاور على ملف مش مسجّل بيحكم على صفحة مش موجودة.
const shaConflictingCodes = new Set();
for (const [code, rows] of rangeRowsByCode) {
  const mshas = repoManifest.get(code);
  if (!mshas || !mshas.size) continue;
  const shas = rows.map((r) => (r.file_sha256 || "").trim().toLowerCase()).filter(Boolean);
  if (!shas.length) continue;
  if (![...mshas].some((x) => shas.includes(x))) shaConflictingCodes.add(code);
}
const excludedShaConflict = rngRows.filter((r) => shaConflictingCodes.has((r.code || "").trim()));
const multiPartCodes = [...rangeRowsByCode.entries()].filter(([, rows]) => rows.length > 1).map(([c]) => c);
const excludedKey = (r) => `${r.code}|${r.key}|${r.page_from}`;
const excludedKeys = new Set([...excludedNoSha, ...excludedShaConflict, ...excludedConflict].map(excludedKey));
const excludedUnresolved = rngRows.filter((r) => UNRESOLVED_SOURCE.has((r.code || "").trim()));
for (const r of excludedUnresolved) excludedKeys.add(excludedKey(r));
const excludedMovedSha = rngRows.filter((r) =>
  SHA_CONFLICT_ROWS.has(`${(r.code || "").trim()}|${(r.pages_total || "").trim()}`),
);
const usableRangeRows = rngRows
  .filter((r) => !excludedKeys.has(excludedKey(r)))
  .filter((r) => !SHA_CONFLICT_ROWS.has(`${(r.code || "").trim()}|${(r.pages_total || "").trim()}`));

// ------------------------------------------------------------------ تغطية المدى

const SEC = /^([A-Za-z0-9][A-Za-z.0-9]*)-(\d+)$/;
function label(v) {
  const s = asciiDigits(v).trim();
  if (/^\d+$/.test(s)) return ["num", "", Number(s)];
  const m = s.match(SEC);
  return m ? ["sec", m[1], Number(m[2])] : null;
}
function pagesOf(r) {
  const a = label(r.page_from);
  const b = label(r.page_to);
  if (!a || !b || a[0] !== b[0] || a[1] !== b[1] || a[2] > b[2]) return null;
  const out = new Set();
  for (let i = a[2]; i <= b[2]; i++) out.add(`${a[0]}|${a[1]}|${i}`);
  return out;
}
const newPagesByCode = new Map();
for (const r of usableRangeRows) {
  const code = r.code.trim();
  if (!newPagesByCode.has(code)) newPagesByCode.set(code, new Set());
  const p = pagesOf(r);
  if (p) for (const x of p) newPagesByCode.get(code).add(x);
}
function coverage(r) {
  const own = pagesOf(r);
  if (!own) return null; // مقارنة مستحيلة → الصف يفضل
  const have = newPagesByCode.get(r.code.trim()) || new Set();
  let miss = 0;
  for (const x of own) if (!have.has(x)) miss++;
  return miss;
}

// ------------------------------------------------------------------ الدمج

const usableCodes = new Set(usableRangeRows.map((r) => r.code.trim()));
const replaced = [];
const legacy = [];

// حجم الملف بالبايت مسجّل في الصفوف القديمة مش في جدول المديات.
// الصف المقيس بياخده من القديم بدل ما يتكتب فاضي — الغياب بيوقف بوابة الهوية بلا سبب.
// كود له أكتر من حجم = مفيش نقل، والقيمة تفضل فاضية.
// صف قديم اتغطى بصف مقيس لنفس الجزء: مش «قياس ناقص»، هو تكرار.
// (كود ٤١ · الجزء ٢ · NOT_MEASURED — والجزء ده له صف مقيس بإزاحته.)
const DROP_LEGACY = new Set(["41|الجزء 2"]);
const bytesByCode = new Map();
for (const r of curRows) {
  const c = (r.code || "").trim();
  const b = (r.file_bytes || "").trim();
  if (!c || !b) continue;
  if (!bytesByCode.has(c)) bytesByCode.set(c, new Set());
  bytesByCode.get(c).add(b);
}
const bytesFor = (code) => {
  const s = bytesByCode.get((code || "").trim());
  return s && s.size === 1 ? [...s][0] : "";
};
for (const r of curRows) {
  if (DROP_LEGACY.has(`${(r.code || "").trim()}|${(r.chapter || "").trim()}`)) continue;
  if (!usableCodes.has(r.code.trim())) { legacy.push(r); continue; }
  if (coverage(r) === 0) replaced.push(r);
  else legacy.push(r);
}

// المفردات مقفولة في scripts/check-encyclopedia.mjs (KNOWN_STATUS). أي قيمة برّاها FAIL.
function statusFor(r) {
  if (UNVERIFIED_ROWS.has(unverifiedKey(r))) return "غير متحقق";
  const off = asciiDigits(r.offset).trim();
  if (off === "PER_CHAPTER") return "ترقيم بأبواب";
  if (off === "AMBIGUOUS" || off === "NOT_MEASURED" || !/^[+-]?\d+$/.test(off)) return "حالة خاصة";
  return "متحقق";
}

// حالة البصمة: البصمة من ملف على الديسك ≠ بصمة من سجل قياس. الفرق لازم يبان في الصف.
// 284: الملف المقيس (١٠٥٤ صفحة) مش النسخة الموجودة (٧٤٠) — بصمته مش بتثبت القياس، فما بتدخلش.
function shaStatus(r) {
  if (!(r.file_sha256 || "").trim()) return "sha_from_log";
  if (String(r.evidence || "").includes("SHA_CONFLICT")) return "SHA_CONFLICT";
  if (!(r.file_path || "").trim()) return "sha_from_log";
  return "verified_on_disk";
}

const built = usableRangeRows.map((r) => {
  const off = asciiDigits(r.offset).trim();
  const isVote = String(r.evidence || "").includes("تصويت");
  return {
    code: r.code.trim(),
    doc: (r.file || "").replace(/\.pdf$/i, ""),
    chapter: r.key || "",
    offset: UNVERIFIED_ROWS.has(unverifiedKey(r)) ? "UNVERIFIED" : off,
    evidence: r.evidence || "",
    status: statusFor(r),
    superseded_by: "",
    source: "library",
    writer_measured: "",
    library_measured: isNumericOffset(off) ? off : "",
    note: `مولَّد من جدول المديات ${path.basename(RANGES)} · ${r.scheme || ""} · مفتاح ${r.key || "-"}`,
    file: r.file || "",
    file_bytes: bytesFor(r.code),
    file_sha256: r.file_sha256 || "",
    part_kind: "",
    num_pos: "",
    page: "",
    scheme: r.scheme || "",
    file_page_from: UNVERIFIED_ROWS.has(unverifiedKey(r)) ? "" : (r.page_from || "").trim(),
    file_page_to: UNVERIFIED_ROWS.has(unverifiedKey(r)) ? "" : (r.page_to || "").trim(),
    anchor_source: "file_ranges",
    anchor_from: "",
    anchor_to: "",
    anchor_kind: "",
    page_from: UNVERIFIED_ROWS.has(unverifiedKey(r)) ? "" : r.page_from || "",
    page_to: UNVERIFIED_ROWS.has(unverifiedKey(r)) ? "" : r.page_to || "",
    offset_evidence: r.evidence || "",
    key: r.key || "",
    role: "measure",
    boundary_source: "",
    verified_on: "own",
    pages_total: r.pages_total || "",
    points_measured: r.points_measured || "",
    measured_at: r.measured_at || "",
    card_page_system: r.card_page_system || "",
    title_page_read: "",
    citation_shapes: "",
    equation_layer: "",
    offset_source: isVote ? "index_vote" : "measured",
    origin: isVote ? "index_vote" : "library_measured",
    sha_status: shaStatus(r),
    warning: UNVERIFIED_ROWS.get(unverifiedKey(r)) || WARNINGS[r.code.trim()] || "",
    file_state: (r.file_state || "").trim(),
    manifest_sha_match: (r.manifest_sha_match || "").trim(),
  };
});

const legacyOut = legacy.map((r) => ({
  ...r,
  offset_source: "csv-legacy",
  origin: "csv_legacy",
  warning: WARNINGS[r.code.trim()] || "",
  sha_status: UNRESOLVED_SOURCE.has((r.code || "").trim()) ? "UNRESOLVED_SOURCE" : "sha_from_log",
}));

// قرار المالك: صف قديم ومقيس بنفس الكود والباب ونفس الإزاحة = صف واحد.
// المقيس هو الباقي (بـevidence بتاعه)، والمدى اتحاد المدايا الرقمية. لو الإزاحة مختلفة: مفيش لمس.
const isInt = (v) => /^\d+$/.test(asciiDigits(v).trim());
const unionOf = (a, b, pick) => {
  const xs = [a, b].filter((r) => isInt(r[pick]));
  return xs.length === 2 ? String(Math.min(...xs.map((r) => Number(asciiDigits(r[pick]))))) : null;
};
const unionMax = (a, b, pick) => {
  const xs = [a, b].filter((r) => isInt(r[pick]));
  return xs.length === 2 ? String(Math.max(...xs.map((r) => Number(asciiDigits(r[pick]))))) : null;
};
// كود ٣٣٥: صفين بنفس الإزاحة ومدى متداخل وباب بأسمين (whole · متن) — اندماج بالكود بقرار المالك.
const MERGE_ANY_CHAPTER = new Set(["335"]);
const mergedAway = [];
const legacyFinal = [];
for (const l of legacyOut) {
  const m = built.find(
    (b) => b.code.trim() === l.code.trim() && (MERGE_ANY_CHAPTER.has(l.code.trim()) || ((b.chapter || "").trim() === (l.chapter || "").trim() && (l.chapter || "").trim())) &&
      (b.offset || "").trim() === (l.offset || "").trim(),
  );
  if (!m) { legacyFinal.push(l); continue; }
  for (const [f, t] of [["file_page_from", "file_page_to"], ["page_from", "page_to"]]) {
    const lo = unionOf(m, l, f), hi = unionMax(m, l, t);
    // اتحاد المدى الرقمي بس لو الطرفين أرقام صحيحة في الصفين
    if (lo !== null && hi !== null && isInt(m[t]) && isInt(l[t])) { m[f] = lo; m[t] = hi; }
  }
  mergedAway.push(`${l.code.trim()}|${(l.chapter || "").trim()}`);
}
// ٢٥٩ ملاحق A/B/C: المدى المقيس (تذييل مقروء، points_measured=٠) بيتكتب في صفوف «ملحق A/B/C» القديمة
// بنفس إزاحاتها، والمفتاح من القديم. الصف القديم بيفضل csv-legacy.
const APPENDIX_RANGES = new Map([
  ["259|ملحق A", ["A-1", "A-6", "+33"]],
  ["259|ملحق B", ["B-1", "B-29", "+39"]],
  ["259|ملحق C", ["C-1", "C-16", "+68"]],
]);
for (const l of legacyFinal) {
  const a = APPENDIX_RANGES.get(`${l.code.trim()}|${(l.chapter || "").trim()}`);
  if (!a || (l.offset || "").trim() !== a[2]) continue;
  l.page_from = a[0]; l.page_to = a[1]; l.file_page_from = a[0]; l.file_page_to = a[1];
  l.evidence = "تذييل مقروء، points_measured=٠";
}
// ١٠٤: صفوف key فاضي (MISSING) — ما بتتسمّاش، والتحذير بيسجّل ده.
const MISSING_KEY_WARN = new Map([
  ["104|208", "key MISSING: مدى ٢٠٨–٢٢٠ (−207) — مفيش بطاقة بتسمّيه، المفتاح مستني اللي عنده الملفات"],
  ["104|ii", "key MISSING: صف روماني ii–xxxii غير رقمي — مفيش بطاقة بتسمّيه، المفتاح مستني اللي عنده الملفات"],
]);
for (const b of built) {
  const w = MISSING_KEY_WARN.get(`${b.code.trim()}|${(b.page_from || "").trim()}`);
  if (w && !(b.chapter || "").trim()) b.warning = w;
}
// ١٠٤ «بداية الجزء ٣» (csv-legacy): doc فاضي. الاسم حقيقة من صف المكتبة المقيس (نفس الجزء ٣ من ٣)، مش قرار.
const p3 = built.find((b) => b.code.trim() === "104" && (b.doc || "").includes("الجزء 3 من 3"));
for (const l of legacyFinal) {
  if (l.code.trim() === "104" && (l.chapter || "").trim() === "بداية الجزء ٣" && !(l.doc || "").trim() && p3) {
    l.doc = p3.doc; l.file = p3.file || l.file;
    // البصمة من صف المكتبة المقيس لنفس الملف (الجزء ٣) — مش تخمين
    if (!(l.file_sha256 || "").trim() && (p3.file_sha256 || "").trim()) l.file_sha256 = p3.file_sha256;
    l.warning = "ص ٤٤٨–٤٩٢ في الجزء ٣ بلا صف مدى (صفوف الجزء ٣ المقيسة تبدأ من ٤٩٣)";
  }
}
const all = [...built, ...legacyFinal];
console.log(`صفوف قديمة اندمجت في صف مقيس (نفس الكود والباب والإزاحة): ${mergedAway.length}`);

// ------------------------------------------------------------------ التقرير

const NEW_COLS = ["offset_source", "origin", "warning", "sha_status", "file_state", "manifest_sha_match"];
const outHeader = [...curHeader, ...NEW_COLS.filter((c) => !curHeader.includes(c))];

const countBy = (rows, k) => rows.reduce((m, r) => ((m[r[k]] = (m[r[k]] || 0) + 1), m), {});
const bySource = countBy(all, "offset_source");
const byOrigin = countBy(all, "origin");
const legacyKeptForRangeCode = legacy.filter((r) => usableCodes.has(r.code.trim()));

console.log(`المولّد: build-page-offsets.mjs`);
console.log(`جدول المديات: ${rngRows.length} صف · ${new Set(rngRows.map((r) => r.code.trim())).size} كود`);
console.log(`الـCSV الحالي: ${curRows.length} صف · ${new Set(curRows.map((r) => r.code.trim())).size} كود`);
console.log(`مستثنى بلا بصمة: ${excludedNoSha.length} صف — ${[...new Set(excludedNoSha.map((r) => r.code.trim()))].join(" · ") || "—"}`);
console.log(`مستثنى لبصمة بتخالف source-manifest: ${excludedShaConflict.length} صف — ${[...shaConflictingCodes].join(" · ") || "—"}`);
for (const code of shaConflictingCodes) {
  const m = repoManifest.get(code);
  const shas = [...new Set((rangeRowsByCode.get(code) || []).map((r) => (r.file_sha256 || "").trim()).filter(Boolean))];
  console.log(`   كود ${code}: مانيفست الريبو ${m.sha256.slice(0, 12)} · جدول المديات ${shas.map((x) => x.slice(0, 12)).join(" / ")}`);
}
console.log(`مستثنى SHA_CONFLICT: ${excludedConflict.length} صف — ${[...new Set(excludedConflict.map((r) => r.code.trim()))].join(" · ") || "—"}`);
console.log(`مستثنى UNRESOLVED_SOURCE: ${excludedUnresolved.length} صف — ${[...UNRESOLVED_SOURCE].join(" · ")}`);
console.log(`مستثنى بصمة منقولة: ${excludedMovedSha.length} صف — ${[...SHA_CONFLICT_ROWS.keys()].join(" · ")}`);
for (const [k, why] of SHA_CONFLICT_ROWS) console.log(`   ${k}: ${why}`);
console.log(`صفوف دخلت من جدول المديات: ${usableRangeRows.length}`);
console.log(`أكواد متعددة الصفوف (بصمة لكل جزء): ${multiPartCodes.length} — ${multiPartCodes.join(" · ")}`);
console.log(`صفوف قديمة اتشالت (تغطية كاملة): ${replaced.length}`);
console.log(`صفوف قديمة فضلت رغم إن كودها في الجدول (تغطية ناقصة): ${legacyKeptForRangeCode.length} صف في ${new Set(legacyKeptForRangeCode.map((r) => r.code.trim())).size} كود`);
console.log(`صفوف قديمة لأكواد مش في الجدول: ${legacy.length - legacyKeptForRangeCode.length} صف`);
console.log(`الناتج: ${all.length} صف · ${new Set(all.map((r) => r.code.trim())).size} كود`);
console.log(`بالمصدر: measured ${bySource.measured || 0} · index_vote ${bySource.index_vote || 0} · csv-legacy ${bySource["csv-legacy"] || 0}`);
console.log(`بالأصل: ${JSON.stringify(byOrigin)}`);
console.log(`صفوف إزاحتها غير رقمية (مستثناة من أي جمع): ${all.filter((r) => !isNumericOffset(r.offset)).length}`);
console.log(`صفوف عليها تحذير: ${all.filter((r) => r.warning).length}`);
console.log(`sha_status: ${JSON.stringify(countBy(all, "sha_status"))}`);
console.log(`أعمدة الناتج: ${outHeader.length} (كانت ${curHeader.length})`);

const rowsArgIdx = process.argv.indexOf("--rows");
const sampleRows = rowsArgIdx > -1 ? Number(process.argv[rowsArgIdx + 1]) || 0 : 5;
if (sampleRows) {
  console.log(`\n--- أول ${sampleRows} صفوف من الناتج ---`);
  for (const r of all.slice(0, sampleRows)) console.log(JSON.stringify(r));
}

if (process.argv.includes("--write")) {
  fs.writeFileSync(OUT, toCsv(outHeader, all), "utf8");
  console.log(`\nاتكتب: ${OUT} · ${all.length} صف`);
} else {
  console.log(`\n--check: مفيش كتابة. للكتابة: --write`);
}
