// بوابة ٢٣: page-edition — رقم الصفحة على طبعة تانية.
//
// بوابة check-offset-range بتقول «الرقم مش على أي صفحة» (الإزاحة غلط).
// البوابة دي بتقول حاجة تانية: «الرقم على طبعة تانية، أو على وثيقة مفيش لها نص».
// الاتنين لازم يعدّوا.
//
// ⚠ حد البوابة: عمود doc_status مبني على نسخة المكتبة اللي عندنا. `measured` معناها
// «مقيس على نسختنا»، مش «مطابق للطبعة الرسمية». البوابة بتمنع الحالات المعروفة،
// ومش بتثبت التطابق. متتقراش أعلى من كده.
//
// المدخل: docs/doc-status.csv من وكيل المكتبة (بيتغير — بيتقرا وقت البناء، مفيش نسخة جوه الكود):
//   code · doc_title_file · doc_status · pages_library · pages_official_printed · max_cited_page · cards · has_text · verify_against
//
// القاعدة:
//   measured          → رقم الصفحة مسموح.
//   edition-mismatch  → رقم الصفحة ممنوع إلا لو البطاقة بتحيل على قسم/بند أو معلّمة page_reference_unverified.
//   no-text / extract → مفيش نص نقيس عليه: كل إحالة صفحة لازم تكون معلّمة page_reference_unverified.
//                       استثناء (قرار فريد ٨ ديسمبر): extract + ترقيم باب-صفحة (II.5-20) = مسموح —
//                       ده ترقيم الوثيقة نفسها، محصّن ضد الطبعة زي ترقيم FAR؛ extract معناها نسختنا مقتطف،
//                       مش إن الترقيم غلط.
//   FAIL لو غير كده · NOT_MEASURED لو الملف مش موجود أو عمود لازم ناقص (مش تعدّي بصمت).
//
// النطاق: بطاقات الموسوعة (٨٥٩١) بس. ادعاءات الدروس في src/data/lessons.ts (٦٧٦) ليها نظام SRC
// مختلف مفروض باختبار تاني، ومشكلة رقم الصفحة مش مشكلتها — فمش داخلة هنا. الأخضر هنا مش بيغطيها.
import fs from "node:fs";
import path from "node:path";
import { readCsvObjects } from "./lib/csv.mjs";
import { notMeasured } from "./lib/gate.mjs";
import { classifyRef } from "./lib/page-edition.mjs";

const GATE = "check-page-edition";
const ROOT = process.cwd();
const STATUS_FILE = path.join(ROOT, "docs/doc-status.csv");
const EDITON_MISMATCH = "edition-mismatch";
const NO_TEXT = new Set(["no-text", "extract"]);

if (!fs.existsSync(STATUS_FILE)) {
  notMeasured(GATE, "docs/doc-status.csv مش موجود — مفيش حالة وثائق تتقارن بيها (مش تعدّي بصمت)");
}

const { header, rows: statusRows } = readCsvObjects(fs.readFileSync(STATUS_FILE, "utf8"));
const pick = (names) => {
  for (const n of names) {
    const i = header.findIndex((h) => h.toLowerCase() === n.toLowerCase());
    if (i >= 0) return header[i];
  }
  return null;
};
const colCode = pick(["code", "code_id", "src_code", "كود", "الكود"]);
const colStatus = pick(["doc_status", "status", "الحالة"]);
const colVerify = pick(["verify_against", "verify", "verified_against"]);
const colPagesLib = pick(["pages_library", "pages", "صفحات نسخة المكتبة"]);
const colPagesOff = pick(["pages_official_printed", "pages_official", "صفحات الطبعة الرسمية"]);

for (const [name, col] of [["code", colCode], ["doc_status", colStatus]]) {
  if (!col) {
    notMeasured(GATE, `عمود ${name} مش في ترويسة docs/doc-status.csv — الترويسة: ${header.join(" · ") || "(فاضية)"}`);
  }
}

const norm = (s) => String(s || "").trim().replace(/^0+(?=\d)/, "");
const byCode = new Map();
for (const r of statusRows) {
  const code = norm(r[colCode]);
  if (!code) continue;
  byCode.set(code, {
    status: String(r[colStatus] || "").trim().toLowerCase().replace(/_/g, "-"),
    verify: colVerify ? String(r[colVerify] || "").trim() : "",
    pages: [colPagesLib, colPagesOff]
      .filter(Boolean)
      .map((c) => `${c}=${String(r[c] || "").trim() || "—"}`)
      .join(" · "),
  });
}
const counts = {};
for (const v of byCode.values()) counts[v.status] = (counts[v.status] || 0) + 1;
const watched = [...byCode.entries()].filter(([, v]) => v.status === EDITON_MISMATCH || NO_TEXT.has(v.status));
if (!watched.length) {
  notMeasured(GATE, `مفيش وثيقة edition-mismatch أو no-text/extract في ${statusRows.length} صف — مفيش حاجة تتقاس`, { count: statusRows.length });
}

// بطاقات الموسوعة: المرجع في source_ref («كود N · ص N · القسم N.N»).
const cardFiles = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === "cards.json") cardFiles.push(p);
  }
};
const cardsDir = path.join(ROOT, "content/encyclopedia");
if (fs.existsSync(cardsDir)) walk(cardsDir);

const PAGE_RE = /(?:^|[\s·(])ص(?:فحة|فحات)?\s*[٠-٩\d]+/;
const SECTION_RE = /(?:القسم|قسم|البند|بند|§|section)\s*[٠-٩\d]/i;
const CODE_RE = /كود\s*([٠-٩\d]+)/;
// ترقيم باب-صفحة (II.5-20 · IV.3-7): ترقيم الوثيقة نفسها، مش رقم على طبعة.
const PART_PAGE_RE = /[IVX]{1,4}\s*\.\s*\d+\s*-\s*\d+/;
const toAsciiDigits = (s) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

const stat = {
  scanned: 0,
  measuredCards: 0,
  mmPageSection: 0, // edition-mismatch · صفحة + قسم → مسموح (الموضع مستقل عن الطبعة)
  mmPageFlagged: 0, // edition-mismatch · صفحة معلّمة
  mmPageBare: 0, // edition-mismatch · صفحة بلا علامة وبلا قسم → FAIL
  ntPageFlagged: 0, // no-text/extract · ممنوع ومعلّم
  ntPageBare: 0, // no-text/extract · ممنوع ومش معلّم → FAIL
  partPage: 0, // extract · باب-صفحة (II.5-20) → مسموح
  noPage: 0,
};
const failMm = [];
const failNt = [];
const samples = { mmPageSection: [], mmPageFlagged: [], ntPageFlagged: [], partPage: [] };

for (const file of cardFiles) {
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    failNt.push({ id: file, why: `JSON مكسور: ${e.message}`, kind: "json" });
    continue;
  }
  const cards = Array.isArray(parsed) ? parsed : parsed.cards || [];
  for (const c of cards) {
    const ref = String(c.source_ref || "");
    const m = CODE_RE.exec(ref);
    if (!m) continue;
    const code = norm(toAsciiDigits(m[1]));
    const row = byCode.get(code);
    if (!row) continue;
    const isMm = row.status === EDITON_MISMATCH;
    const isNt = NO_TEXT.has(row.status);
    if (!isMm && !isNt) continue;
    stat.scanned++;
    const id = `${path.relative(ROOT, file)} · ${c.unit_id || "?"} · كود ${code}`;
    const cls = classifyRef(ref, row.status);
    if (!cls.hasPage) { stat.noPage++; continue; }
    // العلامة بتتعرض للطالب من نفس القاعدة اللي في scripts/lib/page-edition.mjs (الصفحة بتقراها).
    const shown = cls.needsFlag;
    if (row.status === "edition-mismatch") {
      if (cls.hasSection) { stat.mmPageSection++; if (samples.mmPageSection.length < 5) samples.mmPageSection.push(`${id} — ${ref}`); }
      else if (shown) { stat.mmPageFlagged++; if (samples.mmPageFlagged.length < 5) samples.mmPageFlagged.push(`${id} — ${ref}`); }
      else { stat.mmPageBare++; failMm.push(`${id}: ${ref} (حالته ${row.status} · ${row.pages})`); }
    } else {
      if (cls.partPage && cls.status === "extract") {
        stat.partPage++;
        if (samples.partPage.length < 5) samples.partPage.push(`${id} — ${ref}`);
      } else if (shown) { stat.ntPageFlagged++; if (samples.ntPageFlagged.length < 5) samples.ntPageFlagged.push(`${id} — ${ref}`); }
      else { stat.ntPageBare++; failNt.push(`${id}: ${ref} (حالته ${row.status} · ${row.pages})`); }
    }
  }
}
stat.measuredCards = 0;
for (const [, v] of byCode) if (v.status === "measured") stat.measuredCards++;

console.log(`المدخل: docs/doc-status.csv · ${statusRows.length} صف · ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(" · ")}`);
console.log(`حد البوابة: doc_status مبني على نسخة المكتبة — «measured» = مقيس على نسختنا، مش مطابق للطبعة الرسمية. البوابة بتمنع الحالات المعروفة، مش بتثبت التطابق.`);
console.log(`بطاقات اتفحصت في الوثائق المحظورة: ${stat.scanned} في ${cardFiles.length} ملف · بلا إحالة صفحة: ${stat.noPage}`);
console.log(`edition-mismatch: صفحة+قسم ${stat.mmPageSection} (مسموح، الموضع مش صفحة) · صفحة معلّمة ${stat.mmPageFlagged} · صفحة بلا علامة ${stat.mmPageBare} ← FAIL`);
console.log(`no-text/extract: ممنوع ومعلّم ${stat.ntPageFlagged} · ممنوع ومش معلّم ${stat.ntPageBare} ← FAIL · extract بترقيم باب-صفحة ${stat.partPage} (مسموح)`);
console.log(`النطاق: بطاقات الموسوعة بس (${cardFiles.length} ملف). ادعاءات الدروس (٦٧٦) مش داخلة — الأخضر هنا مش بيغطيها.`);
for (const s of samples.mmPageSection) console.log(`   ↪ mm صفحة+قسم: ${s}`);
for (const s of samples.mmPageFlagged) console.log(`   ↪ mm معلّمة: ${s}`);
for (const s of samples.ntPageFlagged) console.log(`   ↪ nt معلّمة: ${s}`);
for (const s of samples.partPage) console.log(`   ↪ extract باب-صفحة: ${s}`);
for (const b of failMm.slice(0, 8)) console.log(`   ✗ ${b}`);
for (const b of failNt.slice(0, 8)) console.log(`   ✗ ${b}`);

// ١٥ ديسمبر ٢٠٢٦: جسم الفصل اتنقل لـChapterView (موسوعة التحلية بتعرض نفس البطاقات على مسار تاني)،
// فالبوابة بتقيس الملف اللي بيرسم البطاقة فعلًا + صفحة المجلد. المطلوب: العلامة تفضل معروضة للطالب.
const pageFiles = [
  path.join(ROOT, "src/components/encyclopedia/ChapterView.tsx"),
  path.join(ROOT, "src/app/encyclopedia/[vol]/[chapter]/page.tsx"),
];
const pageUsesLib = pageFiles.some((f) => fs.existsSync(f) && /page-edition/.test(fs.readFileSync(f, "utf8")));
if (!pageUsesLib) console.log(`   ✗ الصفحة مش بتستورد scripts/lib/page-edition.mjs — العلامة مش بتتعرض للطالب`);
const fails = (pageUsesLib ? 0 : 1) + stat.mmPageBare + stat.ntPageBare + failNt.filter((f) => f.kind === "json").length;
console.log(`RESULT: ${fails ? "FAIL" : "OK"} · ${stat.scanned} بطاقة في ${watched.length} وثيقة محظورة · FAIL ${fails} (mm ${stat.mmPageBare} · no-text/extract ${stat.ntPageBare}) · مسموح ${stat.mmPageSection + stat.mmPageFlagged + stat.ntPageFlagged + stat.partPage} (mm قسم ${stat.mmPageSection} · معلّم ${stat.mmPageFlagged + stat.ntPageFlagged} · باب-صفحة ${stat.partPage})`);
process.exitCode = fails ? 1 : 0;
