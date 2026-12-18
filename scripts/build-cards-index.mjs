#!/usr/bin/env node
/**
 * فهرس البطاقات المشتق — cards-index.json
 *
 * ليه: الكود ورقم الصفحة مش أعمدة، هما نثر عربي جوّه `source_ref`
 * («كود 43 · الباب ٢ · ص II-2-1»). كل بوابة بتقرا النثر بـregex فبتفشل بصمت
 * لما الشكل يختلف. الفهرس ده بيقرا النثر **مرة واحدة** بقواعد صريحة، وكل بطاقة
 * بتظهر فيه: اللي اتفك بحالة `parsed`، واللي مش اتفك بحالة `unresolved` أو
 * `malformed` **والسبب مكتوب**. مفيش بطاقة بتتشال.
 *
 * وثلاث حالات مش عيب في القارئ:
 *  - `not_document`: البطاقة نفسها بتعلن إن مصدرها مش وثيقة (`source_kind`)،
 *    زي «إحالة داخلية · V1.0.001» أو «قياس داخلي · المانيفست · كود 5» أو
 *    «مؤلَّف · بلا إسناد». مفيش كود ولا صفحة تتقري، وده مش نقص بيانات.
 *  - `unresolved` بلا صفحة: البطاقة بتحيل على وثيقة بكود، بس مفيش رقم صفحة
 *    (اسم ورقة، رقم فصل، أو مرجع خارجي بلا كود). ده محتاج بيانات، مش قاعدة.
 *  - `malformed`: خانة الصفحة فيها نثر مش رقم (ملاحظات فحص).
 *
 * المخرج: public/data/cards-index.json
 * الاستخدام: node scripts/build-cards-index.mjs [--check]
 */
import fs from "node:fs";
import { emitCoverage } from "./lib/gate-coverage.mjs";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public/data/cards-index.json");
const AR = (s) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[–—]/g, "-");

/**
 * صفحات مركّبة: «630-4.25» = مفتاح الوثيقة «630-4» + الصفحة 25 جوّاه.
 * المفتاح والإزاحة مقروءين من docs/page-offsets.csv (عمود `key` بشرط صف متحقَّق)،
 * وصفحة الملف = صفحة المفتاح + الإزاحة. القاعدة بتتطبّق بس على مفتاح مقيس:
 * مفتاح مش في الجدول يفضل unresolved، عشان القاعدة ما تخترعش ترقيم.
 */
const COMPOSITE = loadCompositeKeys();

/** حالة الملف لكل كود من نفس الجدول: on_disk / not_on_disk / no_file / "" (مش مقيس). */
const FILE_EVIDENCE = loadFileEvidence();

/** قارئ CSV بسيط بيحترم علامات التنصيص، عشان أعمدة النثر فيها فواصل. */
function csvRow(line) {
  const out = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

function loadCompositeKeys() {
  const p = path.join(ROOT, "docs/page-offsets.csv");
  const out = new Map();
  if (!fs.existsSync(p)) return out;
  const lines = fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/);
  const head = csvRow(lines[0]).map((h) => h.trim());
  const iCode = head.indexOf("code");
  const iKey = head.indexOf("key");
  const iOff = head.indexOf("offset");
  const iSt = head.indexOf("status");
  if (iCode < 0 || iKey < 0 || iOff < 0 || iSt < 0) return out;
  for (const line of lines.slice(1)) {
    if (!line.trim()) continue;
    const c = csvRow(line);
    const key = (c[iKey] || "").trim();
    if (!key || (c[iSt] || "").trim() !== "متحقق") continue;
    const m = /^([+-]?\d+)$/.exec((c[iOff] || "").trim());
    if (!m) continue;
    out.set(`${(c[iCode] || "").trim().replace(/^0+(?=\d)/, "")}|${key}`, { offset: Number(m[1]) });
  }
  return out;
}

/**
 * حالة الملف لكل كود، من عمودين مش عمود واحد.
 * `file_state` لوحده مش دليل: فيه صفوف بتقول `not_on_disk` وفي نفس الصف
 * `sha_status = verified_on_disk` وأثر قياس على الملف الفعلي (كود 41).
 * فالحكم: «مش عندنا» بس لما الصف يقول غايب ومفيش أي أثر إيجابي على وجوده.
 */
function loadFileEvidence() {
  const p = path.join(ROOT, "docs/page-offsets.csv");
  const out = new Map();
  if (!fs.existsSync(p)) return out;
  const lines = fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/);
  const head = csvRow(lines[0]).map((h) => h.trim());
  const iCode = head.indexOf("code");
  const iState = head.indexOf("file_state");
  const iSha = head.indexOf("sha_status");
  const iMeas = head.indexOf("library_measured");
  if (iCode < 0 || iState < 0) return out;
  for (const line of lines.slice(1)) {
    if (!line.trim()) continue;
    const c = csvRow(line);
    const code = (c[iCode] || "").trim().replace(/^0+(?=\d)/, "");
    if (!code) continue;
    const st = (c[iState] || "").trim();
    const sha = iSha >= 0 ? (c[iSha] || "").trim() : "";
    const meas = iMeas >= 0 ? (c[iMeas] || "").trim() : "";
    const cur = out.get(code) || { absent: false, present: false, unrecorded: false };
    if (st === "on_disk") cur.present = true;
    else if (st === "not_on_disk" || st === "no_file") cur.absent = true;
    // `not_measured`: الحالة مش مقيسة — مش غياب ومش حضور. بتتعامل زي الصف الساكت،
    // عشان ما تتحولش لـ`source_not_held` بحكم مش عندنا عليه دليل (قرار ١٤ ديسمبر ٢٠٢٦).
    else if (st === "not_measured") cur.unrecorded = true;
    else cur.unrecorded = true;
    if (sha === "verified_on_disk") cur.present = true;
    if (meas) cur.measured = true;
    out.set(code, cur);
  }
  return out;
}

/** أنواع المصدر اللي البطاقة بتعلنها بنفسها ومش وثيقة: مفيش صفحة تتقري. */
const NON_DOCUMENT = [
  // «إحالة داخلية · V1.2.003» = معرّف البطاقة نفسها، مش إحالة على بطاقة تانية ومش سند.
  // الاسم القديم كان بيوحي بحاجة مش موجودة، فبقى واضح: عنصر نائب بيشاور على نفسه.
  { re: /^إحالة داخلية/, kind: "self-reference-placeholder" },
  { re: /^مش ادعاء/, kind: "not-a-claim" },
  { re: /^فجوة/, kind: "gap" },
  { re: /^مؤلَّف/, kind: "authored" },
  { re: /^قياس داخلي/, kind: "internal-measurement" },
  { re: /^مفهوم/, kind: "concept-explainer" },
  { re: /^إرشاد/, kind: "guidance" },
];

/** قواعد الصفحة، مرتبة: أول قاعدة تطابق هي الحكم. */
const RULES = [
  { re: /^\d+$/, scheme: "book_page" },
  { re: /^(I{1,3}|IV|V|VI)[.-]\d+([.-]\d+)?$/i, scheme: "section_page" },
  { re: /^\d+-\d+$/, scheme: "section_page" },
  { re: /^\d+\.\d+-\d+$/, scheme: "section_page" },
  { re: /^\d+\.\d+$/, scheme: "section_page" },
  { re: /^\d+[A-Za-z\u0621-\u064A]-\d+$/, scheme: "appendix_page" },
  { re: /^[A-Z]{2,3}\d+\.\d+$/, scheme: "appendix_page" },
  { re: /^[A-Za-z][.-]?\d+$/, scheme: "letter_page" },
  { re: /^(x{0,3})(ix|iv|v?i{0,3})$/i, scheme: "roman_page" },
];
/** مش صفحة أصلاً: نص في خانة الصفحة. */
const MALFORMED = [
  { re: /^PDF/i, reason: "page-token-not-a-page" },
  { re: /^ل(،|$)/, reason: "page-token-not-a-page" },
  { re: /^[)（(]/, reason: "page-token-not-a-page" },
];
/** شكل صفحة، بس مش شكل واحد مقروء: بيتسجّل unresolved بسبب مسمّى. */
const COMPOUND = [
  { re: /^\d+-\d+\.\d+$/, reason: "compound-three-part" },
  { re: /^\d+(\.\d+)?-\d+-\d+/, reason: "compound-multi-part" },
  { re: /\(/, reason: "compound-with-parenthetical" },
];

const shapeOf = (t) => t.replace(/\d/g, "#").replace(/[A-Za-z\u0621-\u064A]+/g, "A");

/**
 * خانة الصفحة لما تسمّي أكتر من صفحة: الفهرس بيسجّل **أول** صفحة،
 * والنص الأصلي بيفضل زي ما هو في `printed_page_raw`.
 * الأشكال: «344، 345» · «147و148» · «4-52-4-53» · «من 1 إلى 15».
 */
function firstPage(tok, ref) {
  if (tok === "من") {
    const m = /ص\s+من\s+(\d+)\s+إلى\s+\d+/.exec(ref);
    if (m) return m[1];
  }
  const list = /^(\d+(?:-\d+)?)[،,]/.exec(tok);
  if (list) return list[1];
  const glued = /^(\d+(?:-\d+)?)و\d+$/.exec(tok);
  if (glued) return glued[1];
  const range = /^(\d+-\d+)-(\d+-\d+)$/.exec(tok);
  if (range) return range[1];
  return tok;
}

function classify(ref, type) {
  const codeM = /كود\s*(\d+)/.exec(ref);
  let code = codeM ? codeM[1] : "";
  // ملاحظة فحص بتمسح الوثيقة كلها: دي سجل غياب مش ادعاء بصفحة، فمش «صفحة مشوّهة».
  if (/فحص كود/.test(ref) || /لا قيمة/.test(ref)) {
    const n = /\((\d+)\s*ص/.exec(ref);
    return { code, printed_page: "", page_scheme: "", parse_status: "not_document", unresolved_reason: "", source_kind: "absence", audit_pages: n ? n[1] : "" };
  }
  // موضع في ملف PDF مش رقم صفحة مطبوع (docs/card-audit-method.md §21): pdf:5
  const pdfM = /(?:^|[\s·])pdf\s*:\s*(\d+)/i.exec(ref);
  if (pdfM) return { code, printed_page: `pdf:${pdfM[1]}`, page_scheme: "pdf_page", parse_status: "parsed", unresolved_reason: "" };
  let tok = "";
  let m = /(?:^|[\s·])ص\s+([^\s·]+)/.exec(ref);
  if (m) tok = m[1];
  else {
    m = /ص\s*(\d[\d.–—-]*)/.exec(ref);
    if (m) tok = m[1];
  }
  tok = firstPage(tok.replace(/[،,]+$/, ""), ref);
  // عقد advisory (docs/card-audit-method.md): تعليق من فريق المنصة، ممنوع يكون معاه source_ref.
  // بطاقة مالهاش سند بقاعدة معلنة مش فشل قراءة — والفهرس كان بيسمّيها no-code.
  if (type === "advisory" && !tok) return { code, printed_page: "", page_scheme: "", parse_status: "not_document", unresolved_reason: "", source_kind: "advisory" };
  const kind = NON_DOCUMENT.find((x) => x.re.test(ref));
  if (kind && !tok) return { code, printed_page: "", page_scheme: "", parse_status: "not_document", unresolved_reason: "", source_kind: kind.kind };
  if (!code) {
    const bare = /^[^·]+·\s*(\d{2,3})\s+§/.exec(ref);
    if (bare) code = bare[1];
  }
  if (!code) return { code: "", printed_page: tok, page_scheme: "", parse_status: "unresolved", unresolved_reason: /^مرجع خارجي/.test(ref) ? "external-reference" : "no-code" };
  if (!tok) {
    // ورقة بيانات مسماة (شيت في ملف بيانات) مش صفحة: المرجع كامل، والموضع اسم مش رقم.
    const sheet = /ورقة\s+([^\s·]+)/.exec(ref);
    if (sheet) return { code, printed_page: sheet[1], page_scheme: "sheet", parse_status: "parsed", unresolved_reason: "" };
    return { code, printed_page: "", page_scheme: "", parse_status: "unresolved", unresolved_reason: /(?:^|[\s·])ص\s*\S/.test(ref) ? "page-token-glued" : "no-page-field" };
  }
  for (const x of MALFORMED) if (x.re.test(tok)) return { code, printed_page: tok, page_scheme: "", parse_status: "malformed", unresolved_reason: x.reason };
  const compM = /^(\d+-\d+)\.(\d+)$/.exec(tok);
  if (compM) {
    const hit = COMPOSITE.get(`${code.replace(/^0+(?=\d)/, "")}|${compM[1]}`);
    if (hit) {
      return {
        code,
        printed_page: tok,
        page_scheme: "composite",
        parse_status: "parsed",
        unresolved_reason: "",
        page_key: compM[1],
        pdf_page: String(Number(compM[2]) + hit.offset),
      };
    }
  }
  // مدى بين صفحتين مركّبتين ببادئة رومانية: «II.5-4–II.5-6» يعني من II.5-4 إلى II.5-6.
  // الصفحة الأولى هي موضع السند، والمدى كله يتسجّل في printed_page عشان يفضل مقروء.
  const romRange = /^([IVX]+\.\d+-\d+)\s*[–—-]\s*([IVX]+\.\d+-\d+)$/i.exec(tok);
  if (romRange) return { code, printed_page: tok, page_scheme: "section_page", parse_status: "parsed", unresolved_reason: "", page_range_start: romRange[1], page_range_end: romRange[2] };
  for (const x of COMPOUND) if (x.re.test(tok)) return { code, printed_page: tok, page_scheme: "", parse_status: "unresolved", unresolved_reason: x.reason };
  for (const x of RULES) if (x.re.test(tok)) return { code, printed_page: tok, page_scheme: x.scheme, parse_status: "parsed", unresolved_reason: "" };
  return { code, printed_page: tok, page_scheme: "", parse_status: "unresolved", unresolved_reason: `unrecognized-shape:${shapeOf(tok)}` };
}

const dirs = fs.existsSync(path.join(ROOT, "content/encyclopedia"))
  ? fs.readdirSync(path.join(ROOT, "content/encyclopedia")).sort()
  : [];
// هاش محتوى ملفات الكروت: هوية الفهرس هي البيانات اللي دخلته، مش الكوميت اللي كان HEAD وقت البناء.
import crypto from "node:crypto";
const cardFileHashes = [];
const cards = [];
for (const vol of dirs) {
  const vdir = path.join(ROOT, "content/encyclopedia", vol);
  if (!fs.statSync(vdir).isDirectory()) continue;
  for (const ch of fs.readdirSync(vdir).sort()) {
    const f = path.join(vdir, ch, "cards.json");
    if (!fs.existsSync(f)) continue;
    cardFileHashes.push(`${vol}/${ch}:` + crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex"));
    for (const c of JSON.parse(fs.readFileSync(f, "utf8")).cards || []) {
      const rawRef = String(c.source_ref || "");
      const ref = AR(rawRef);
      const rawTokM = /(?:^|[\s·])ص\s+([^\s·]+)/.exec(rawRef);
      const rawTok = rawTokM ? rawTokM[1] : "";
      const cls = classify(ref, c.type);
      const row = { card_id: c.unit_id, volume: vol, chapter: ch, source_ref: ref, printed_page_raw: rawTok, printed_page_kind: /^[A-Za-z\u0621-\u064A]+\s*-/.test(rawTok) ? "section" : "page", ...cls };
      // بطاقة مصدرها معرّفها هي: المعرّف ده مش سند، فميتعرضش في خانة المصدر.
      if (cls.source_kind === "self-reference-placeholder") {
        row.source_ref_raw = ref;
        row.source_ref = "بلا مصدر";
        row.printed_page_raw = "";
        row.printed_page_kind = "";
      }
      for (const k of ["page_key", "pdf_page", "audit_pages"]) if (row[k] === "" || row[k] === undefined) delete row[k];
      // الوثيقة اللي رقم صفحتها معروف والملف نفسه مش على الديسك: الصفحة مش قابلة للتحقق.
      if (row.parse_status === "parsed" && row.code) {
        const ev = FILE_EVIDENCE.get(row.code.replace(/^0+(?=\d)/, ""));
        // source_not_held: الصف يقول الملف غايب ومفيش أثر إيجابي على وجوده.
        // unverified_file_state: الجدول ساكت، أو بيناقض نفسه — محتاج فحص مكتبة واحد.
        if (ev && ev.absent && !ev.present) row.source_not_held = true;
        else if (ev && !ev.present) row.unverified_file_state = true;
      }
      cards.push(row);
    }
  }
}

const count = (k, v) => cards.filter((c) => c[k] === v).length;
const byReason = {};
for (const c of cards) if (c.unresolved_reason) byReason[c.unresolved_reason] = (byReason[c.unresolved_reason] || 0) + 1;
const byScheme = {};
for (const c of cards) if (c.page_scheme) byScheme[c.page_scheme] = (byScheme[c.page_scheme] || 0) + 1;
const bySourceKind = {};
for (const c of cards) if (c.source_kind) bySourceKind[c.source_kind] = (bySourceKind[c.source_kind] || 0) + 1;

const doc = {
  generated_from: "content/encyclopedia/*/*/cards.json",
  // قرار المالك ١٤ ديسمبر ٢٠٢٦: الفهرس لازم يقول مبني على أنهي كوميت، عشان أي صفحة
  // تعرض رقمًا يعرف القارئ إن اللي على الشاشة هو اللي في الريبو.
  head_sha: execSync("git rev-parse HEAD", { encoding: "utf8" }).trim(),
  cards_hash: crypto.createHash("sha256").update(cardFileHashes.sort().join("\n")).digest("hex"),
  total: cards.length,
  parsed: count("parse_status", "parsed"),
  not_document: count("parse_status", "not_document"),
  unresolved: count("parse_status", "unresolved"),
  malformed: count("parse_status", "malformed"),
  by_scheme: byScheme,
  by_source_kind: bySourceKind,
  by_reason: byReason,
  source_not_held: cards.filter((c) => c.source_not_held).length,
  unverified_file_state: cards.filter((c) => c.unverified_file_state).length,
  cards,
};
const body = JSON.stringify(doc, null, 1) + "\n";

if (process.argv.includes("--check")) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
  // ١٥ ديسمبر ٢٠٢٦: head_sha بيتغيّر مع كل كوميت — بما فيهم الكوميت اللي بيخزّن الملف نفسه —
  // فمقارنته بالحرف بتخلّي البوابة تقدر تبقى حمرا أو خضرا على نفس المحتوى (فخ في أي دفع).
  // البوابة بتقارن المحتوى؛ والـsha المخزّن بيتطبع للعلم، مش للفشل.
  const strip = (t) => { try { const o = JSON.parse(t); delete o.head_sha; return JSON.stringify(o); } catch { return t; } };
  const same = strip(cur) === strip(body);
  // الفحص بيقارن هاش محتوى الكروت. head_sha بيتطبع للتاريخ بس، مش شرط.
  let contentOk = true, storedHash = "—", nowHash = doc.cards_hash;
  try {
    storedHash = JSON.parse(cur).cards_hash || "—";
    contentOk = storedHash === nowHash;
    const storedSha = JSON.parse(cur).head_sha || "—";
    console.log(`cards_hash المخزّن: ${storedHash.slice(0, 12)} · الحالي: ${nowHash.slice(0, 12)} · head_sha المخزّن (للعلم): ${storedSha.slice(0, 10)}`);
  } catch {}
  if (!contentOk) {
    console.log(`🔴 cards_hash المخزّن مش مطابق لمحتوى ملفات الكروت — الفهرس قديم. شغّل node scripts/build-cards-index.mjs وارفع الناتج.`);
    process.exit(1);
  }
  if (!same) {
    console.log(`🔴 cards-index.json قديم: المولّد أنتج ${body.length} بايت والمخزّن ${cur.length}. شغّل node scripts/build-cards-index.mjs.`);
    process.exit(1);
  }
  console.log(`cards-index.json محدّث: ${doc.total} بطاقة (${doc.parsed} parsed · ${doc.not_document} not_document · ${doc.unresolved} unresolved · ${doc.malformed} malformed).`);
    emitCoverage({ gate: "cards-index", measured: doc.total, total: doc.total, status: doc.total ? "ok" : "not_measured",
    reason: `نطاق البوابة: كل بطاقة في الشجرة (${doc.total}) — parsed ${doc.parsed} · not_document ${doc.not_document} · unresolved ${doc.unresolved} · malformed ${doc.malformed}` });
process.exit(0);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, body);
console.log(`فهرس البطاقات: ${doc.total} بطاقة · parsed ${doc.parsed} · not_document ${doc.not_document} · unresolved ${doc.unresolved} · malformed ${doc.malformed}`);
console.log(`بالصيغة: ${JSON.stringify(byScheme)}`);
console.log(`بنوع المصدر: ${JSON.stringify(bySourceKind)}`);
console.log(`بالسبب: ${JSON.stringify(byReason)}`);
console.log(`الوثيقة مش عندنا (الصف يقول غايب ومفيش أثر على وجوده): ${doc.source_not_held}`);
console.log(`حالة الملف مش متحققة (الجدول ساكت أو بيناقض نفسه): ${doc.unverified_file_state}`);
const bad = cards.filter((c) => c.parse_status === "malformed");
if (bad.length) {
  // قرار المالك ١١ ديسمبر ٢٠٢٦: malformed مش رقم للعرض — رقم يفشل النشر.
  // بطاقة رقم صفحتها مش صفحة بتطلع للناس، فالبناء لازم يبقى أحمر مش يعدّي.
  console.error(`🔴 malformed (${bad.length}) — فشل البناء: ${bad.map((c) => `${c.card_id}=${c.printed_page}`).join(" · ")}`);
  process.exitCode = 1;
} else {
  console.log("malformed: 0");
}
