#!/usr/bin/env node
// بوابة بصمة المانيفست: المطابقة بالبصمة مش بالاسم.
//
// الاسم بيتكرر: «Part-II_Ch-02» و«Part-I_Ch-01» بيبانوا نفس الوثيقة، و«Ch04» بيبان «Ch16».
// القارئ بيمشي على الجدول بأمانة، فلو الصف بيشاور على ملف تاني بيحكم على صفحة مش موجودة.
// البصمة هي اللي بتقول إن الصف والملف نفس الحاجة.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const line = (s) => console.log(s);
let fail = 0;

function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
function readTable(rel) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) return null;
  const rows = parseCsv(fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
  const head = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || "").trim()])));
}

const MANIFEST = readTable("docs/source-manifest.csv");
const OFFSETS = readTable("docs/page-offsets.csv");
if (!MANIFEST) notMeasured("check-manifest-fingerprint", "docs/source-manifest.csv مش موجود — مفيش مانيفست تتقارن بصماته");

// ملف مجزأ: مقطع من وثيقة أكبر. الاستشهاد على مقطع بيحكم على صفحة مش في المقطع.
const FRAGMENT = [
  /part[-_ ]?[ivx]+[-_ ]?ch[-_]?\d+/i,          // Part-II_Ch-02
  /\bch[-_]?\d{1,2}\b(?=[-_ ]*(?:extract|excerpt|part))/i,
  /\bpdf\d+[-_]\d+\b/i,                          // pdf1-30
  /\bpart\s*\d+\s*(?:of|من)\s*\d+/i,             // part 1 of 2
  /(?:الجزء|جزء)\s*[\d\u0660-\u0669]+\s*من\s*[\d\u0660-\u0669]+/, // الجزء ١ من ٣
  /(?:^|[-_ ])toc(?:[-_ .]|$)/i,                 // toc
  /\b(?:excerpt|extract)\b/i,
  /\bpages?[-_ ]?\d+[-_]\d+\b/i,
];
const isFragment = (name) => !!name && FRAGMENT.some((re) => re.test(name));

// ١. بصمة لكل صف: صف بلا بصمة مش صف قابل للتحقق.
// صف الوثيقة اللي مش عندنا ملهوش بصمة حالية — البصمة اللي اتقاست وقت ما كانت عندنا بتتحفظ في
// sha256_historical، والغياب مكتوب في file_state والسببه في note. دي حالة صحيحة مش خطأ:
// مفيش بايتات تتقاس. اللي بيفشّل هو صف بلا بصمة ولا تاريخ ولا سبب.
const ABSENT_STATE = new Set(["مش موجود", "not_on_disk", "no_file", "missing"]);
const noShaAll = MANIFEST.filter((r) => !r.sha256);
const noSha = noShaAll.filter((r) => {
  const st = (r.file_state || "").trim();
  return !(ABSENT_STATE.has(st) && (r.sha256_historical || "").trim() && (r.note || "").trim());
});
const histSha = noShaAll.length - noSha.length;
line(noSha.length
  ? `FAIL ١. ${noSha.length} صف مانيفست بلا sha256 — ${noSha.slice(0, 6).map((r) => r.code).join(" · ")}`
  : `OK ١. كل صف مانيفست له بصمة${histSha ? ` · ${histSha} صف وثيقته مش عندنا وبصمته التاريخية محفوظة (sha256_historical)` : ""}`);
if (noSha.length) fail += 1;

// صف الملف مش على الديسك مالوش بصمة مقيسة، وده مش تناقض: الغياب بيتسجل في file_state
// (not_on_disk · no_file) والصف بيدخل بـsha_from_log. اللي بيفشّل هو صف ملفه على الديسك وبلا بصمة.
const offNoShaAll = OFFSETS ? OFFSETS.filter((r) => r.file && !r.file_sha256) : [];
const offNoSha = offNoShaAll.filter((r) => {
  const st = (r.file_state || "").trim();
  // `not_measured` (قرار ١٤ ديسمبر ٢٠٢٦): الحالة مش مقيسة، فمفيش دليل إن الملف على الديسك.
  // طلب بصمة لملف مش مثبت وجوده بيحوّل «مش مقيس» لـ«فشل» — وهو نفس الغلط اللي بنصلحه.
  return st !== "not_on_disk" && st !== "no_file" && st !== "not_measured";
});
const offNoShaAbsent = offNoShaAll.length - offNoSha.length;
line(offNoSha.length ? `FAIL ٢. ${offNoSha.length} صف إزاحات بملف على الديسك وبلا file_sha256 — ${[...new Set(offNoSha.map((r) => r.code))].slice(0, 6).join(" · ")}` : `OK ٢. كل صف إزاحات ملفه على الديسك له بصمة${offNoShaAbsent ? ` · ${offNoShaAbsent} صف حالته مش مقيسة وبلا بصمة` : ""}`);
if (offNoSha.length) fail += 1;

// ٣. المطابقة على (code, doc) مش على code لوحده.
// الكود مش وثيقة: الكود الواحد ممكن يكون عليه صف إزاحات لوثيقة ومانيفست لوثيقة تانية
// (كود 172: البطاقات على الطبعة الأولى، والمكتبة ماسكة الطبعتين). المفتاح اسم الوثيقة،
// والبصمة تحقق إضافي على الصف المطابق — مش مفتاح المطابقة.
const normName = (v) => String(v || "").trim().toLowerCase().replace(/\.pdf$/, "").replace(/[\s_]+/g, "-");
const manByKey = new Map();
for (const r of MANIFEST) {
  const key = `${(r.code || "").trim()}|${normName(r.file)}`;
  if (!manByKey.has(key)) manByKey.set(key, []);
  manByKey.get(key).push(r);
}
const manByCode = new Map();
for (const r of MANIFEST) {
  const c = (r.code || "").trim();
  if (!manByCode.has(c)) manByCode.set(c, []);
  manByCode.get(c).push(r);
}
const mismatch = [];
const declaredOtherDoc = [];
for (const r of OFFSETS || []) {
  const code = (r.code || "").trim();
  if (!code || !r.file_sha256) continue;
  const key = `${code}|${normName(r.file || r.doc)}`;
  const sameDoc = manByKey.get(key);
  if (sameDoc && sameDoc.length) {
    // نفس منطق الشرط ١: صف وثيقته مش عندنا بصمته الحالية فاضية والتاريخية هي الحكم.
    const shaOf = (m) => (m.sha256 || "").trim() || (ABSENT_STATE.has((m.file_state || "").trim()) ? (m.sha256_historical || "").trim() : "");
    if (!sameDoc.some((m) => shaOf(m) && shaOf(m) === r.file_sha256))
      mismatch.push({ code, doc: r.file || r.doc, m: (sameDoc[0].sha256 || "").slice(0, 12), o: r.file_sha256.slice(0, 12) });
    continue;
  }
  const codeRows = manByCode.get(code) || [];
  if (codeRows.some((m) => m.sha256 && m.sha256 === r.file_sha256)) continue;
  if (codeRows.length) declaredOtherDoc.push({ code, doc: r.file || r.doc, shas: codeRows.map((m) => (m.sha256 || "").slice(0, 12)).filter(Boolean), mf: codeRows.map((m) => m.file).filter(Boolean) });
}
if (declaredOtherDoc.length) {
  line(`ℹ ٣. ${declaredOtherDoc.length} صف إزاحات بيوصف وثيقة غير اللي المانيفست بيسجّلها لنفس الكود (معلن، مش تعارض)`);
  for (const d of declaredOtherDoc.slice(0, 10)) line(`    كود ${d.code}: إزاحات «${d.doc}» · مانيفست ${d.shas.join("/")} «${d.mf.join(" · ")}»`);
}
if (mismatch.length) {
  fail += 1;
  line(`FAIL ٣. ${mismatch.length} كود بصمة مانيفسته مش في صفوفه بالإزاحات — المطابقة بالاسم بتخفي ده`);
  for (const d of mismatch.slice(0, 15)) line(`    كود ${d.code}: مانيفست ${String(d.m).slice(0, 12)} · إزاحات ${Array.isArray(d.o) ? d.o.map((x) => String(x).slice(0, 12)).join("/") : String(d.o).slice(0, 12)} · «${d.mf ?? d.doc}»`);
} else line("OK ٣. بصمة كل صف مانيفست موجودة في صفوفه بجدول الإزاحات");

// ٤. ملف مجزأ: صف بيشاور على مقطع من وثيقة أكبر.
const frags = [];
for (const r of MANIFEST) if (isFragment(r.file)) frags.push(`مانيفست كود ${r.code}: «${r.file}»`);
for (const r of OFFSETS || []) if (isFragment(r.file)) frags.push(`إزاحات كود ${r.code}: «${r.file}»`);
// التجزئة المسجّلة بصفوف منفصلة مش عيب في نفسها: العيب إن الجزء يتسجل كإنه الوثيقة.
// البند ٨ هو اللي بيمنع ده (استشهاد فوق المدى المسجّل).
if (frags.length) {
  line(`ℹ ٤. ${frags.length} صف باسم مجزأ — مسموح لو كل جزء مسجّل بمداه وغطّى استشهاداته (البند ٨) · ${frags.length} صف`);
  for (const f of frags.slice(0, 6)) line(`    ${f}`);
} else line("OK ٤. مفيش صف باسم مجزأ");

// ٥. اسم واحد ببصمتين في نفس الجدول: ملف واحد مالوش بصمتين.
function sameNameDiffSha(rows, label) {
  const by = new Map();
  for (const r of rows) {
    if (!r.file || !r.file_sha256) continue;
    if (!by.has(r.file)) by.set(r.file, new Set());
    by.get(r.file).add(r.file_sha256);
  }
  return [...by.entries()].filter(([, s]) => s.size > 1).map(([n, s]) => `${label}: «${n}» ب${s.size} بصمة (${[...s].map((x) => x.slice(0, 8)).join("/")})`);
}
const dupSha = [...sameNameDiffSha(MANIFEST, "مانيفست"), ...sameNameDiffSha(OFFSETS || [], "إزاحات")];
if (dupSha.length) { fail += 1; line(`FAIL ٥. ${dupSha.length} اسم ببصمتين — البصمة بتقول الملف اتغير والاسم ما اتغيرش`); for (const d of dupSha.slice(0, 10)) line(`    ${d}`); }
else line("OK ٥. مفيش اسم واحد ببصمتين");

// ٦. وجود الملف في المكتبة: بيتقارن بلستة بصمات المكتبة. مفيش لستة = مش قادر يقارن، مش عدّى.
const LIB = path.join(ROOT, "docs/library-fingerprints.csv");
if (fs.existsSync(LIB)) {
  const lib = new Set(readTable("docs/library-fingerprints.csv").map((r) => (r.sha256 || "").trim()).filter(Boolean));
  const missing = MANIFEST.filter((r) => r.sha256 && !lib.has(r.sha256));
  if (missing.length) { fail += 1; line(`FAIL ٦. file_not_in_library: ${missing.length} صف بصمته مش في المكتبة — ${missing.slice(0, 8).map((r) => r.code).join(" · ")}`); }
  else line(`OK ٦. كل بصمة مانيفست موجودة في المكتبة (${lib.size} بصمة)`);
} else {
  line("ℹ ٦. مفيش docs/library-fingerprints.csv — الوجود في المكتبة مش متقارن (ده مش عدّى، ده مقدرش يقارن)");
}

// ٧. عمود file_state: الصفوف اللي مش «موجود» بتتعدّ باسمها.
const notThere = MANIFEST.filter((r) => r.file_state && r.file_state !== "موجود");
line(notThere.length ? `ℹ ٧. file_state مش «موجود»: ${notThere.length} صف — ${notThere.slice(0, 8).map((r) => `${r.code}(${r.file_state})`).join(" · ")}` : "OK ٧. كل صف file_state = موجود");

// ٨. استشهاد فوق المدى المطبوع المسجّل.
// المقارنة بعدد صفحات الملف غلط: كود 295 ملفه 156 صفحة وترقيمه على مستوى المجلد (1055–1210)،
// فبطاقة «ص 1141» صح وهي على PDF 87. المدى المطبوع هو المرجع، ومفيش مدى = مقدرش أقارن.
import { fileURLToPath } from "node:url";
import { notMeasured } from "./lib/gate.mjs";
const here = path.dirname(fileURLToPath(import.meta.url));
const toEn = (s) => String(s).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
const numOf = (s) => {
  const m = toEn(String(s || "")).match(/(\d+)\s*$/);
  return m ? Number(m[1]) : null;
};
const KEYED = new Set(["chapter_page", "appendix_page", "part_page"]);
const keyedCodes = new Set((OFFSETS || []).filter((r) => KEYED.has((r.scheme || "").trim())).map((r) => (r.code || "").trim()));
const printedSpan = new Map();
for (const r of OFFSETS || []) {
  const c = (r.code || "").trim();
  if (!c || keyedCodes.has(c)) continue;
  const a = numOf(r.page_from), b = numOf(r.page_to);
  if (a == null && b == null) continue;
  const cur = printedSpan.get(c) || { lo: Infinity, hi: -Infinity };
  printedSpan.set(c, { lo: Math.min(cur.lo, a ?? Infinity), hi: Math.max(cur.hi, b ?? -Infinity) });
}
const maxCited = new Map();
function cite(code, pageText) {
  const c = String(code || "").trim();
  const n = Number(toEn(String(pageText)).trim());
  if (!c || !Number.isFinite(n)) return;
  maxCited.set(c, Math.max(maxCited.get(c) || 0, n));
}
const encyc = path.join(here, "..", "content", "encyclopedia");
if (fs.existsSync(encyc)) {
  for (const vol of fs.readdirSync(encyc)) {
    const vdir = path.join(encyc, vol);
    if (!fs.statSync(vdir).isDirectory()) continue;
    for (const ch of fs.readdirSync(vdir)) {
      const f = path.join(vdir, ch, "cards.json");
      if (!fs.existsSync(f)) continue;
      let d;
      try { d = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
      for (const card of d.cards || []) {
        const m = String(card.source_ref || "").match(/كود\s*(\d+)\s*·\s*ص(?:فحة)?\s*([0-9\u0660-\u0669]+)\s*(?:$|[),])/);
        if (m) cite(m[1], m[2]);
      }
    }
  }
}
const beyond = [], noSpan = [];
for (const [code, max] of maxCited) {
  if (keyedCodes.has(code)) continue;
  const span = printedSpan.get(code);
  if (!span || !Number.isFinite(span.hi)) { noSpan.push(code); continue; }
  if (max > span.hi) beyond.push({ code, max, hi: span.hi });
}
if (beyond.length) {
  fail += 1;
  line(`FAIL ٨. ${beyond.length} كود بطاقاته بتستشهد بصفحة فوق المدى المطبوع المسجّل`);
  for (const b of beyond.sort((a, b) => b.max - b.hi - (a.max - a.hi)).slice(0, 15))
    line(`    كود ${b.code}: أقصى استشهاد ص${b.max} · المدى المسجّل لحد ص${b.hi} (فرق ${b.max - b.hi})`);
} else line("OK ٨. مفيش استشهاد فوق المدى المطبوع المسجّل");
line(`ℹ ٨ب. ${noSpan.length} كود له استشهادات ومالوش مدى مطبوع مسجّل — مقدرش أقارن (مش عدّى)${noSpan.length ? ": " + noSpan.slice(0, 10).join(" · ") : ""}`);

// ٩. عمود bytes منسوخ: نفس الحجم بالحرف وعدد صفحات مختلف مستحيل.
// ولما الحجم بيتكرر، كل مقارنة بالحجم بتعدّي وهي مش بتقيس حاجة.
const byBytes = new Map();
for (const r of MANIFEST) {
  const b = (r.bytes || "").trim();
  if (!b) continue;
  if (!byBytes.has(b)) byBytes.set(b, []);
  byBytes.get(b).push(r);
}
const copied = [...byBytes.entries()].filter(([, v]) => new Set(v.map((r) => r.pages)).size > 1);
if (copied.length) {
  fail += 1;
  line(`FAIL ٩. ${copied.length} حجم متكرر بعدد صفحات مختلف — عمود bytes منسوخ بالنسخ مش مقيس`);
  for (const [b, v] of copied) line(`    ${b} بايت · ${v.length} صف · ${v.map((r) => `${r.code}(${r.pages}ص)`).join(" · ")}`);
} else line("OK ٩. مفيش حجم متكرر بعدد صفحات مختلف");

// ١٠. ملف واحد بأكتر من كود: نفس الحجم ونفس الصفحات وبصمة واحدة = تكرار أسماء، مش نسخ.
const aliasGroups = [...byBytes.entries()].filter(([, v]) => v.length > 1 && new Set(v.map((r) => r.pages)).size === 1 && new Set(v.map((r) => r.sha256)).size === 1);
if (aliasGroups.length) {
  const rowsN = aliasGroups.reduce((a, [, v]) => a + v.length, 0);
  line(`ℹ ١٠. ${aliasGroups.length} ملف بأكتر من كود (${rowsN} صف · بصمة واحدة لكل ملف) — تكرار أسماء، مش عمود منسوخ`);
  for (const [, v] of aliasGroups.slice(0, 8)) line(`    ${v.map((r) => r.code).join(" · ")} — ${v[0].pages} صفحة`);
} else line("OK ١٠. مفيش ملف مسجّل بأكتر من كود");

// ١١. نفس البصمة بعدد صفحات مختلف: ملف واحد مسجّل بمدين — الترقيم غلط في واحد منهم.
// بند ٩ بيمسك عمود bytes المنسوخ، وده بيمسك الحالة المعاكسة: بصمة واحدة على صفحتين.
{
  const bySha = new Map();
  for (const r of MANIFEST) {
    const s = String(r.sha256 || "").trim().toLowerCase();
    if (!s) continue;
    if (!bySha.has(s)) bySha.set(s, []);
    bySha.get(s).push(r);
  }
  const bad = [...bySha.entries()].filter(([, v]) => v.length > 1 && new Set(v.map((r) => String(r.pages || "").trim())).size > 1);
  if (bad.length) {
    fail += 1;
    line(`FAIL ١١. ${bad.length} بصمة بعدد صفحات مختلف — نفس الملف بمدين، واحد منهم غلط`);
    for (const [s, v] of bad.slice(0, 8)) line(`    ${s.slice(0, 12)}… · ${v.map((r) => `${r.code}(${r.pages}ص)`).join(" · ")}`);
  } else line("OK ١١. مفيش بصمة واحدة بعدد صفحات مختلف");
}

// ١٢. المانيفست هو الحكم: بصمة صف بيقول «موجود ببصمة مطابقة» لازم تكون من بصمات القرص
// المسجّلة لنفس الكود. المقارنة على مستوى الكود، لأن العمل الواحد ممكن يكون عدة أجزاء
// وكل جزء له صف — الشرط اتفاق، مش تطابق صف بصف.
{
  const offSha = new Map();
  for (const r of OFFSETS || []) {
    const c = (r.code || "").trim();
    const sh = (r.file_sha256 || "").trim().toLowerCase();
    if (!c || !sh) continue;
    if (!offSha.has(c)) offSha.set(c, new Set());
    offSha.get(c).add(sh);
  }
  const manSha = new Map();
  for (const r of MANIFEST) {
    const c = (r.code || "").trim();
    const sh = (r.sha256 || "").trim().toLowerCase();
    if (!c || !sh) continue;
    if (!manSha.has(c)) manSha.set(c, new Set());
    manSha.get(c).add(sh);
  }
  // ١٥ ديسمبر ٢٠٢٦: نفس الكود بيدل على وثيقة مختلفة في السجلين (٣٣٦ = MLIT pamphlet
  // في source-manifest وUSBR Water Measurement Manual في library-manifest). الشرط
  // نفسه ما اتغيّرش — بصمة القرص لازم تكون مسجّلة لنفس الكود — بس في أي من السجلين.
  try {
    const lib = readTable("docs/library-manifest.csv");
    for (const r of lib || []) {
      const c = (r.code || "").trim();
      const sh = (r.sha256 || "").trim().toLowerCase();
      if (!c || !sh) continue;
      if (!manSha.has(c)) manSha.set(c, new Set());
      manSha.get(c).add(sh);
    }
  } catch { /* مفيش سجل مكتبة: الشرط على سجل المصادر بس */ }
  const bad = [];
  for (const [c, shas] of offSha) {
    const held = MANIFEST.filter((r) => (r.code || "").trim() === c && (r.file_state || "").trim() === "موجود ببصمة مطابقة");
    if (!held.length) continue;
    const ms = manSha.get(c) || new Set();
    if (![...ms].some((x) => shas.has(x))) bad.push(`${c}: المانيفست ${[...ms].map((x) => x.slice(0, 12)).join("/") || "—"} · القرص ${[...shas].map((x) => x.slice(0, 12)).join("/")}`);
  }
  if (bad.length) {
    fail += 1;
    line(`FAIL ١٢. ${bad.length} كود بصمة القرص بتاعته مش من بصمات المانيفست — المانيفست هو الحكم`);
    for (const b of bad.slice(0, 10)) line(`    ${b}`);
  } else line("OK ١٢. كل كود بصمة القرص بتاعته موجودة في المانيفست");
}

// ١٣. رقم حجم بلا أي بصمة = رقم مش مقيس. الصف المقيس (حاليًا أو تاريخيًا) بيحمل بصمته،
// فاللي بيفشّل هو bytes على صف مفيش له sha256 ولا sha256_historical.
{
  const bad = MANIFEST.filter((r) => (r.bytes || "").trim() && !(r.sha256 || "").trim() && !(r.sha256_historical || "").trim());
  if (bad.length) {
    fail += 1;
    line(`FAIL ١٣. ${bad.length} صف فيه bytes وبلا أي بصمة (حالية أو تاريخية) — رقم مش مقيس · ${bad.slice(0, 6).map((r) => r.code).join(" · ")}`);
  } else line("OK ١٣. كل حجم على صف مقيس (بصمة حالية أو تاريخية)");
}

// ١٤. قرار المالك ١١ ديسمبر ٢٠٢٦: عمود manifest_sha_match اتشال من page-offsets.csv.
// كان إدخالًا يدويًا بيتعارض مع القرص في ٦ صفوف، والبوابة كانت بتقارنه بالحقيقة.
// الحقيقة بقت في مكان واحد: sha256 + file_state في المانيفست، والمقارنة بالديسك
// في البنود ١–١٣ فوق. فالبوابة بتتأكد بس إن العمود رجع تاني بالغلط.
{
  const back = (OFFSETS || []).some((r) => Object.prototype.hasOwnProperty.call(r, "manifest_sha_match"));
  if (back) {
    fail += 1;
    line("FAIL ١٤. عمود manifest_sha_match رجع للترويسة — الحقل ده اتشال بقرار، والمقارنة بالديسك هي الحكم");
  } else line("OK ١٤. manifest_sha_match مش موجود (اتشال بقرار) — المقارنة بالديسك هي الحكم");
}

console.log(fail ? `RESULT: FAIL (${fail})` : "RESULT: OK");
process.exit(fail ? 1 : 0);
