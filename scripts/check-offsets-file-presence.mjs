#!/usr/bin/env node
// السؤال: صفوف الإزاحة بتشاور على ملفات موجودة على الديسك فعلًا؟
// السبب: صف بإزاحة صح على ملف مش موجود = صفحة بتتقري على الهوا، والبوابات التانية بتفضل خضرا.
// القرار (المالك ١٦/١٢/٢٠٢٦): الرقم يظهر في كل بناء، وميزيدش. مفيش لمس صف ولا بطاقة.
//
// ملاحظة لازم تتطبع مع الرقم: «ملف مش موجود» ≠ «اقتباس ميت».
// check-quote-verbatim بيرجع لنص مرجعي معاد بناؤه (docs/reference-text) أو لصورة الصفحة،
// فبعض الصفوف دي مقاسة بطريق تانية. الرقم بيقيس الحاجة الوحيدة اللي مفيش عليها خلاف:
// مفيش ملف على الديسك بالبصمة اللي الصف بيقولها.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { parseCsvLine } from "./lib/csv.mjs";

const ROOT = process.cwd();
const OFFSETS = path.join(ROOT, "docs/page-offsets.csv");
const BASELINE = path.join(ROOT, "docs/offsets-file-presence-baseline.json");
const UPDATE = process.argv.includes("--update-baseline");
const ROOTS = process.env.MAJRA_LIBRARY_ROOTS
  ? process.env.MAJRA_LIBRARY_ROOTS.split(path.delimiter).filter(Boolean)
  : ["/downloads", path.join(ROOT, "library"), "/downloads/library"];
const SKIP = /(^|\/)(node_modules|\.git|out|\.next|\.deploy|\.cache)(\/|$)/;

const AR = (s) => String(s || "").replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));

function walkPdfs() {
  const byName = new Map();
  const bySize = new Map();
  const seen = new Set();
  const visit = (dir) => {
    let ents;
    try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      const p = path.join(dir, e.name);
      if (SKIP.test(p)) continue;
      if (e.isDirectory()) visit(p);
      else if (e.isFile() && e.name.toLowerCase().endsWith(".pdf")) {
        const real = (() => { try { return fs.realpathSync(p); } catch { return p; } })();
        if (seen.has(real)) continue;
        seen.add(real);
        if (!byName.has(e.name)) byName.set(e.name, real);
        let size = 0;
        try { size = fs.statSync(real).size; } catch { continue; }
        if (!bySize.has(size)) bySize.set(size, []);
        bySize.get(size).push(real);
      }
    }
  };
  for (const r of ROOTS) if (fs.existsSync(r)) visit(r);
  return { byName, bySize };
}

const CACHE_PATH = path.join(os.tmpdir(), "majra-offset-hash-cache.json");
let cache = {};
try { cache = JSON.parse(fs.readFileSync(CACHE_PATH, "utf8")); } catch { cache = {}; }
let cacheDirty = false;

function shaOf(p) {
  let st;
  try { st = fs.statSync(p); } catch { return null; }
  const hit = cache[p];
  if (hit && hit.size === st.size && hit.mtimeMs === st.mtimeMs) return hit.sha;
  const h = crypto.createHash("sha256");
  const fd = fs.openSync(p, "r");
  const buf = Buffer.allocUnsafe(1 << 20);
  try {
    let n;
    while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) h.update(buf.subarray(0, n));
  } finally { fs.closeSync(fd); }
  const sha = h.digest("hex");
  cache[p] = { size: st.size, mtimeMs: st.mtimeMs, sha };
  cacheDirty = true;
  return sha;
}

const { byName, bySize } = walkPdfs();

function rowPresent(row) {
  const name = path.basename(String(row.file || "").trim());
  if (!name) return { state: "no_file_field" };
  if (byName.has(name)) return { state: "present", path: byName.get(name) };
  const bytes = AR(row.file_bytes || "").trim();
  const sha = String(row.file_sha256 || "").trim().toLowerCase();
  if (/^\d+$/.test(bytes) && sha) {
    for (const p of bySize.get(Number(bytes)) || []) {
      if (shaOf(p) === sha) return { state: "present_other_name", path: p };
    }
  }
  return { state: "missing" };
}

function readCsv(file) {
  const text = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/).filter((l) => l.length);
  const head = parseCsvLine(lines[0]);
  return lines.slice(1).map((l) => {
    const cells = parseCsvLine(l);
    const o = {};
    head.forEach((k, i) => { o[k] = cells[i] ?? ""; });
    return o;
  });
}

const rows = readCsv(OFFSETS);
const byCode = new Map();
for (const r of rows) {
  const c = String(r.code || "").trim();
  if (!c) continue;
  if (!byCode.has(c)) byCode.set(c, []);
  byCode.get(c).push(r);
}

// ── البطاقات: كل بطاقة ليها «كود N · ص P»
const cardCats = { backed: 0, only_missing: 0, chapter_page: 0, outside: 0, no_rows: 0 };
const missingCardCodes = new Map();
const noRowCardCodes = new Map();
const cardsNoRef = { count: 0 };

function cardFiles() {
  const out = [];
  const enc = path.join(ROOT, "content/encyclopedia");
  for (const v of fs.readdirSync(enc).filter((d) => /^v\d+$/.test(d))) {
    for (const ch of fs.readdirSync(path.join(enc, v)).filter((d) => /^(ch\d+|apx\w+)$/.test(d))) {
      const p = path.join(enc, v, ch, "cards.json");
      if (fs.existsSync(p)) out.push(p);
    }
  }
  return out;
}

const presence = new Map(); // row -> bool, memo
function rowOk(r) {
  if (!presence.has(r)) presence.set(r, rowPresent(r).state.startsWith("present"));
  return presence.get(r);
}

const RE_REF = /كود\s*([0-9٠-٩]+)\s*·\s*ص\s*([0-9٠-٩]+)/;
for (const f of cardFiles()) {
  let doc;
  try { doc = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
  for (const c of doc.cards || []) {
    const m = RE_REF.exec(String(c.source_ref || ""));
    if (!m) { cardsNoRef.count++; continue; }
    const code = AR(m[1]);
    const page = Number(AR(m[2]));
    const rs = byCode.get(code) || [];
    if (!rs.length) { cardCats.no_rows++; noRowCardCodes.set(code, (noRowCardCodes.get(code) || 0) + 1); continue; }
    const covering = rs.filter((r) => /^\d+$/.test(AR(r.page_from || "")) && /^\d+$/.test(AR(r.page_to || ""))
      && Number(AR(r.page_from)) <= page && page <= Number(AR(r.page_to)));
    if (!covering.length) {
      if (rs.some((r) => !/^\d+$/.test(AR(r.page_from || "")))) cardCats.chapter_page++;
      else cardCats.outside++;
      continue;
    }
    if (covering.some(rowOk)) cardCats.backed++;
    else { cardCats.only_missing++; missingCardCodes.set(code, (missingCardCodes.get(code) || 0) + 1); }
  }
}

// البوابة دي بتقيس الملفات اللي على الديسك، مش الريبو. على CI أو على أي جهاز
// مفيهوش مكتبة المصادر الأرقام كلها بتطلع «مش موجود» — وده «مش قادر أقيس» مش «فيه مشكلة».
// القرار (المالك ١٦/١٢/٢٠٢٦): لو المكتبة مش موجودة، NOT_MEASURED برسالة واضحة، مش رقم مفقودات.
const pdfsOnDisk = byName.size;
const rootsPresent = ROOTS.filter((r) => fs.existsSync(r));
const MIN_LIBRARY_PDFS = 100;
if (pdfsOnDisk < MIN_LIBRARY_PDFS) {
  console.log(`الملفات اللي اتلاقت: ${pdfsOnDisk} PDF · جذور موجودة: ${rootsPresent.join(" · ") || "مفيش"}`);
  console.log("الملاحظة: البوابة بتقيس مكتبة المصادر على الديسك. البيئة دي مفيهاش المكتبة، فالقياس مش متاح — مش إن الصفوف بايظة.");
  console.log(`RESULT: NOT_MEASURED — مكتبة المصادر مش على الديسك في البيئة دي (${pdfsOnDisk} ملف PDF · الحد الأدنى ${MIN_LIBRARY_PDFS}) · القياس محتاج ملفات المصدر`);
  // exit 2 = «مقدرتش أقيس» · exit 1 = «قست ولقيت مشكلة» · exit 0 = «قست وسليمة».
  // لو NOT_MEASURED رجعت 0، البوابة بتعدّي على CI وهي مش قادرة تقيس — وكل أخضر بعدها بلا قيمة.
  process.exit(2);
}

const counts = { rows: rows.length, rows_no_file_field: 0, rows_missing: 0, rows_present_other_name: 0, rows_present: 0 };
const missingRows = [];
for (const r of rows) {
  const st = rowPresent(r).state;
  if (st === "no_file_field") counts.rows_no_file_field++;
  else if (st === "missing") { counts.rows_missing++; missingRows.push(r); }
  else if (st === "present_other_name") counts.rows_present_other_name++;
  else counts.rows_present++;
}

const noExt = rows.filter((r) => String(r.file || "").trim() && !String(r.file).trim().toLowerCase().endsWith(".pdf"));
if (noExt.length) console.log(`⚠ صفوف باسم ملف بلا امتداد .pdf (${noExt.length}): ${noExt.slice(0, 5).map((r) => `${r.code}:${r.file}`).join(" · ")} — الفهرس بيدوّر على *.pdf، فالصف ده مش هيتلاقى حتى لو الملف موجود.`);

const unreadablePages = missingRows.reduce((n, r) => {
  const a = AR(r.page_from || ""), b = AR(r.page_to || "");
  return n + (/^\d+$/.test(a) && /^\d+$/.test(b) ? Number(b) - Number(a) + 1 : 0);
}, 0);

const current = {
  rows_missing: counts.rows_missing,
  cards_only_missing: cardCats.only_missing,
  cards_no_offset_rows: cardCats.no_rows,
};

let baseline = null;
try { baseline = JSON.parse(fs.readFileSync(BASELINE, "utf8")); } catch { baseline = null; }

// لو خط الأساس اتقاس على مكتبة أكبر من اللي على الديسك، القياس مش قابل للمقارنة.
if (baseline && Number(baseline.library_pdfs || 0) > pdfsOnDisk) {
  console.log(`الملفات اللي اتلاقت: ${pdfsOnDisk} PDF · خط الأساس اتقاس على ${baseline.library_pdfs}`);
  console.log("الملاحظة: المكتبة ناقصة في البيئة دي، فالرقم مش قابل للمقارنة — مش إن الصفوف بايظة.");
  console.log(`RESULT: NOT_MEASURED — مكتبة المصادر ناقصة (${pdfsOnDisk} من ${baseline.library_pdfs} ملف)`);
  process.exit(2);
}

console.log("▶ فحص وجود ملفات صفوف الإزاحة · docs/page-offsets.csv");
console.log(`صفوف: ${counts.rows} · بلا حقل ملف: ${counts.rows_no_file_field} · ملف موجود: ${counts.rows_present}`
  + ` · نفس الملف باسم تاني (بصمة): ${counts.rows_present_other_name} · **ملف مش موجود: ${counts.rows_missing}**`);
console.log(`صفحات مطبوعة في الصفوف الناقصة: ${unreadablePages}`);
console.log(`بطاقات: مدفوعة بملف موجود: ${cardCats.backed} · **صفوفها كلها على ملف مش موجود: ${cardCats.only_missing}**`
  + ` · ترقيم باب-صفحة (مش محسوبة): ${cardCats.chapter_page} · صفحة بره كل مدى: ${cardCats.outside}`
  + ` · **كودها مالوش صف إزاحة: ${cardCats.no_rows}** · بلا كود+صفحة: ${cardsNoRef.count}`);
const topCards = [...missingCardCodes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
if (topCards.length) console.log(`أكتر أكواد متأثرة بالبطاقات: ${topCards.map(([c, n]) => `${c}=${n}`).join(" · ")}`);
const topNoRows = [...noRowCardCodes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
if (topNoRows.length) console.log(`أكواد مالهاش صف إزاحة: ${topNoRows.map(([c, n]) => `${c}=${n}`).join(" · ")}`);
if (missingRows.length) {
  const topRows = [...missingRows].sort((a, b) => {
    const pa = AR(a.page_to) - AR(a.page_from), pb = AR(b.page_to) - AR(b.page_from);
    return (Number.isFinite(pb) ? pb : 0) - (Number.isFinite(pa) ? pa : 0);
  }).slice(0, 6).map((r) => `${r.code}:${r.file || "—"}`);
  console.log(`أكبر الصفوف الناقصة: ${topRows.join(" · ")}`);
}
console.log("ملاحظة: «ملف مش موجود» ≠ «اقتباس ميت» — بعض البوابات بتحكم من نص مرجعي معاد بناؤه (docs/reference-text) أو من صورة الصفحة.");

if (UPDATE || !baseline) {
  fs.writeFileSync(BASELINE, JSON.stringify({ ...current, library_pdfs: pdfsOnDisk, updated_at: new Date().toISOString().slice(0, 10) }, null, 2) + "\n");
  console.log(`📌 خط الأساس اتكتب: ${JSON.stringify(current)}`);
  console.log(`RESULT: OK — خط أساس جديد · صفوف مش موجودة ${counts.rows_missing} · بطاقات متأثرة ${cardCats.only_missing} · بطاقات بلا صف ${cardCats.no_rows}`);
  process.exit(0);
}

const worse = Object.keys(current).filter((k) => current[k] > (baseline[k] ?? 0));
const better = Object.keys(current).filter((k) => current[k] < (baseline[k] ?? 0));
if (better.length) console.log(`✅ نزل: ${better.map((k) => `${k} ${baseline[k]}→${current[k]}`).join(" · ")} (حدّث خط الأساس بـ--update-baseline)`);
if (worse.length) console.log(`🔴 زاد: ${worse.map((k) => `${k} ${baseline[k] ?? 0}→${current[k]}`).join(" · ")}`);
console.log(`RESULT: ${worse.length ? "FAIL" : "OK"} — صفوف بتشاور على ملف مش موجود: ${counts.rows_missing}`
  + ` · بطاقات متأثرة: ${cardCats.only_missing} · بطاقات كودها بلا صف إزاحة: ${cardCats.no_rows}`
  + ` · خط الأساس: ${baseline.rows_missing}/${baseline.cards_only_missing}/${baseline.cards_no_offset_rows}`);
if (cacheDirty) { try { fs.writeFileSync(CACHE_PATH, JSON.stringify(cache)); } catch { /* الكاش مش شرط */ } }
process.exit(worse.length ? 1 : 0);
