#!/usr/bin/env node
// السؤال: كل صفحة مطبوعة في البطاقة قابلة للوصول من صف إزاحة واحد بالظبط،
// بعد ما نعرف صيغة ترقيمها: book_page / section_page / appendix_page / unclear.
import fs from "node:fs";
import { emitCoverage } from "./lib/gate-coverage.mjs";
import { parseCsvLine } from "./lib/csv.mjs";
import path from "node:path";
import { notMeasured } from "./lib/gate.mjs";
const ROOT = process.cwd();
// --explain <كود>... يطبع كل بطاقة على الأكواد دي: نتيجتها وسببها بالنص.
const EXPLAIN = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
// العدّ الكلي بيتطبع في أول سطر: البطاقة اللي مش داخلة من الأصل مش هتظهر في أي خانة بعده.
const CARDS_TOTAL = (() => {
  let n = 0;
  for (const v of fs.readdirSync(path.join(ROOT, "content/encyclopedia")).filter((d) => /^v\d+$/.test(d)))
    for (const ch of fs.readdirSync(path.join(ROOT, "content/encyclopedia", v)).filter((d) => /^(ch\d+|apx\w+)$/.test(d))) {
      try { n += (JSON.parse(fs.readFileSync(path.join(ROOT, "content/encyclopedia", v, ch, "cards.json"), "utf8")).cards || []).length; } catch (e) { console.log(`⚠ ملف بطاقات مش مقروء: ${v}/${ch} — ${e.message}`); }
    }
  return n;
})();
console.log(`▶ بدء الفحص · ${new Date().toISOString()} · docs/page-offsets.csv · بطاقات المجلد: ${CARDS_TOTAL}`);
const AR = (s) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
function rangeOf(ch) {
  // خلية الباب ممكن تحمل أكتر من مدى («٣ أجزاء: PDF ١٦٦–١٧٢ · PDF ١٧٣–١٨٢ · PDF ١٨٣–٢٠٤»)
  // وأرقامها ممكن تكون هندية. القارئ القديم بياخد أول مدى بس، ولو الأرقام هندية بيرجع null
  // فيسقط على مدى الملف كله — يعني «داخل المدى» على صفحة مش مقيسة. حالة ١٦ في silent-skip-audit.
  const s0 = AR(ch || "");
  const rs = [...s0.matchAll(/PDF\s*(\d+)\s*[–—-]\s*(\d+)/g)].map((m) => [+m[1], +m[2]]);
  if (!rs.length) { const m = /حتى\s*PDF\s*(\d+)/.exec(s0); if (m) rs.push([1, +m[1]]); }
  if (!rs.length) { const m = /من\s*PDF\s*(\d+)/.exec(s0); if (m) rs.push([+m[1], Infinity]); }
  if (!rs.length) return null;
  return [Math.min(...rs.map((r) => r[0])), Math.max(...rs.map((r) => r[1]))];
}
const schemeOf = (ch) => /\d{1,2}A/.test(ch) ? "appendix_page" : (/\d+-\d+/.test(ch) || /II\.\d+/.test(ch)) ? "section_page" : "book_page";
const offsetRows = { n: 0 };
// وثائق بترقيم مختلط: البطاقة بترقم مرة بالمطبوع ومرة برقم ملف PDF، والمدى بيتداخل
// فالرقم لوحده مش بيثبت أي نظام. ده تحذير مش عيب — بيتعدّ بالاسم ومش بيتحوّل لخانة عيب.
const MIXED_PAGINATION = new Set(["51"]);
const FAMILY = { single_page: "whole", book_page: "whole", section_page: "keyed", chapter_page: "keyed", composite: "keyed", appendix_page: "appendix", multi_file_station_sheets: "keyed" };
const fam = (x) => FAMILY[x] || x;
const schemeStat = { fallback: 0, disagree: 0, agree: 0 };
// اسم الباب فيه دليل ترقيم صريح؟ (رقم صفحة أو نطاق أو رقم فصلي-صفحي)
const chapterHasEvidence = (ch) => /PDF\s*\d|ص\s*\d|\d+-\d+|\d+\.\d+|\d{1,2}A/.test(ch || "");
const offsetParse = { ok: 0, bare_zero: 0, formula: 0, refusal: 0, empty: 0, piecewise: 0, other: 0, no_code: 0, excerpt: 0, no_range: 0 };
// إزاحة مقيسة مكتوبة نصًّا والفاحص مش بيقراها ⇒ بتتعدّ غايبة. دي حالة ١٤ في docs/silent-skip-audit.md،
// ودي بتفشل البناء بالاسم بدل ما تختفي في العدّ.
const PROSE_OFFSET = /^[+\-−]\s*\d+\s*(?:ثابت)?(?:\s|[،,]|$)|^PDF\s*=\s*(?:ص|المطبوع)|إزاحة صفر/;
const unreadableOff = [];
/** يصنّف خلية الإزاحة. المطلوب رقم بإشارة (أو صفر عريان = صفر حقيقي). أي شكل تاني بيتعدّ بسبب مسمّى، مش بيسقط بصمت. */
function classifyOffset(raw) {
  const v = AR(String(raw || "").trim());
  if (v === "") return "empty";
  if (/^[+-]?\d+$/.test(v)) return /^[+-]?0+$/.test(v) ? "bare_zero" : "ok";
  if (/غير مقيس|غير متاح|غير محدد|رفض|مرفوض/.test(v)) return "refusal";
  if (/^PDF\s*=/.test(v) || /^[+-]?\d+\s*[+\-−]\s*\d+/.test(v) || /[+\-−]\s*\d+\s*$/.test(v)) return "formula";
  if (/متغير|متغيّر|مقطعي|piecewise|؛|;/.test(v) || (v.match(/\d+/g) || []).length > 1) return "piecewise";
  return "other";
}
// قاموس scheme المعلن. أي قيمة برّه القاموس = فشل، مش تصنيف صامت.
// single_page اسم قديم لنفس معنى book_page (المكتبة بتكتب book_page، ومدى الصفحات بيكتب single_page).
// numeric_page وroman_numeral اتضافوا 2026-12-08 بقرار فريد: المكتبة بتسمّي الترقيم الرقمي والروماني
// باسمهم، والترجمة لـsingle_page/unclear بتضيّع الاسم. القاموس بيتوسّع، مفيش قيمة بتتشال.
// index_page اتضاف 2026-12-09: الطبعة الأولى من دليل 172 مالهاش ترقيم مطبوع، والترقيم
// بيتقرا من فهرس الوثيقة نفسها (PDF = المطبوع + 12). ده مش single_page ولا unclear.
const SCHEME_DICT = new Set(["book_page", "chapter_page", "appendix_page", "section_page", "part_page", "composite", "multi_file_station_sheets", "pdf_range_only", "numeric_page", "roman_numeral", "index_page"]);
const SCHEME_ALIAS = { single_page: "book_page" };
const unknownScheme = [];
// section_page تعريفه ضيق: <قسم>.<صفحة> بنقطة. أي حاجة تانية اسمها غلط.
const badSectionShape = [];
const rows = new Map();
const secCodes = new Set();
// الحد المطبوع: بادئة + رقم. الشرطة الطويلة/القصيرة والمسافات بتتطبّع للمقارنة بس؛
// البيانات بتفضل زي ما الوثيقة كتبتها («630–4.1» بشرطة طويلة، والبطاقة بتكتبها «630-4.25»).
const AR_DIGITS = (v) => (v || "").replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
const ROMANV = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 };
const romanToInt = (t) => { const s = (t || "").toLowerCase(); if (!/^[ivxlcdm]+$/.test(s)) return null; let n = 0; for (let i = 0; i < s.length; i++) { const v = ROMANV[s[i]], w = ROMANV[s[i + 1]] || 0; n += v < w ? -v : v; } return n; };
// «16أ-1» في البطاقة = «16A-1» في الوثيقة: الألف بعد رقم بتتقرا A، وإلا المرجع بيبقى صفر مدى.
const normPre = (v) => (v || "").replace(/[\u2013\u2014\u2212]/g, "-").replace(/(\d+)-(\d+)-\1-(\d+)/g, "$1-$2").replace(/(?<=\d)[\u0623\u0625\u0622]/g, "A").replace(/\s+/g, "");
const edgeOf = (v) => { const m = /^(.*?)(\d+)$/.exec((v || "").trim()); return m ? { pre: normPre(m[1]).replace(/\./g, "-"), n: +m[2] } : null; };
if (!fs.existsSync(path.join(ROOT, "docs/page-offsets.csv"))) notMeasured("check-offset-range", "docs/page-offsets.csv مش موجود — مفيش صفوف إزاحة تتقاس");
const GOV_LINES = fs.readFileSync(path.join(ROOT, "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split("\n");
const GOV_H = parseCsvLine(GOV_LINES[0]);
// العمود بالاسم، مش برقمه — الرقم بيتزح مع كل عمود جديد (كان بيقرا offset_evidence كمفتاح).
const I_KEY = GOV_H.indexOf("key");
const I_VO = GOV_H.indexOf("verified_on");
for (const line of GOV_LINES.slice(1)) {
  if (!line.trim() || line.startsWith("#")) continue;
  const c = parseCsvLine(line);
  const code = (c[0] || "").trim().replace(/^0+(?=\d)/, "");
  if (!/^\d+$/.test(code)) continue;
  const off = AR((c[3] || "").trim()), ch = AR(c[2] || "");
  // المدى: من chapter لو مكتوب، وإلا من page_from/page_to (مقروء من عدد صفحات الملف).
  // أولوية المدى: anchor_from/to (مراسي مقيسة على مستوى الصف) ← نص الباب («PDF a–b») ← file_page_from/to.
  // كل بطاقة بتسجّل مصدر مداها، والتقرير بيطبع عدد لكل مصدر — الرقم لازم يقول جم منين.
  let rng = null, rngSrc = null;
  {
    const rf = +((c[21] || "").trim()), rt = +((c[22] || "").trim());
    if (rf > 0 && rt >= rf) { rng = [rf, rt]; rngSrc = "anchor"; }
  }
  if (!rng) { const r2 = rangeOf(ch); if (r2) { rng = r2; rngSrc = "chapter"; } }
  if (!rng) {
    const pf = +((c[18] || "").trim()), pt = +((c[19] || "").trim());
    if (pf > 0 && pt >= pf) { rng = [pf, pt]; rngSrc = "file"; }
  }
  const excerpt = (c[5] || "").startsWith("مقتطف");
  if (!rows.has(code)) rows.set(code, []);
  if (/^(Ch)?\d+$|^ملحق/.test(ch)) secCodes.add(code);
  offsetRows.n++;
  const okind = classifyOffset(off);
  offsetParse[okind] = (offsetParse[okind] || 0) + 1;
  // إزاحة واحدة بس مكتوبة نصًّا = عيب. خلية فيها أكتر من إزاحة (مقطعية) بتتعدّ في offset_parse.piecewise، مش هنا.
  const signedNums = (off.match(/[+\-−]\s*\d+/g) || []).length;
  if (okind !== "ok" && okind !== "bare_zero" && signedNums <= 1 && PROSE_OFFSET.test(off)) unreadableOff.push(`كود ${code}: «${off.slice(0, 48)}»`);
  if (excerpt) offsetParse.excerpt++;
  else if (!rng) offsetParse.no_range++;
  // الصف بيتسجل حتى لو المدى مش معروف — عشان نفرّق بين «بلا إزاحة» و«إزاحة بلا مدى».
  if ((okind === "ok" || okind === "bare_zero") && !excerpt)
    {
      // الصيغة من العمود لو مكتوبة؛ schemeOf بقت fallback بيتعدّ، مش مصنّف صامت.
      const col = (c[17] || "").trim();
      const colAlias = SCHEME_ALIAS[col] || col;
      // «unclear» و«الفاضي» معناهم «مفيش صيغة معلنة»، وده مش قيمة برّه القاموس — بيتعدّ في schemeStat.fallback.
      if (col && col !== "unclear" && !SCHEME_DICT.has(colAlias)) unknownScheme.push(`كود ${code}: «${col}»`);
      // الصيغة من العمود صريحة — اللي قاس الصف شاف الوثيقة. schemeOf fallback للصفوف القديمة بس.
      const CANON = { chapter_page: "section_page", composite: "section_page" };
      const schRaw = SCHEME_DICT.has(colAlias) ? colAlias : schemeOf(ch);
      // chapter_page و composite أشكال باب/جزء-صفحة: بتتطابق مع بطاقات section_page
      const sch = CANON[schRaw] || schRaw;
      if (!col || col === "unclear") schemeStat.fallback++;
      else if (colAlias === sch) schemeStat.agree++;
      else schemeStat.disagree++;
      const dash = (v) => (v || "").trim().replace(/[\u2013\u2014]/g, "-");
      const pfE = edgeOf(dash(c[24])), ptE = edgeOf(dash(c[25]));
      const pfPre = pfE && ptE && pfE.pre === ptE.pre && pfE.n <= ptE.n ? pfE.pre : null;
      rows.get(code).push({ vo: (I_VO >= 0 ? c[I_VO] || "" : "").trim(), key: (I_KEY >= 0 ? c[I_KEY] || "" : "").trim(), pfPre, pfN: pfPre === null ? null : pfE.n, ptN: pfPre === null ? null : ptE.n, a: rng ? rng[0] - +off : (pfE && Number.isFinite(pfE.n) && pfPre !== null ? pfE.n : null), b: rng ? rng[1] - +off : (ptE && Number.isFinite(ptE.n) && pfPre !== null ? ptE.n : null), off: +off, ch, scheme: sch, measured: ch.startsWith("مقيس"), dup: /duplicate_printed_page/.test(AR(c[10] || "")), rs: (c[20] || "").trim(), col: (c[17] || "").trim(), src: rngSrc });
    }
  // صيغة معادلة: «ص3-N = PDF (50+N)» — القسم في chapter والقاعدة في offset
  const fm = /PDF\s*\((\d+)\+N\)/.exec(off);
  if (fm && /^\d+$/.test(ch)) {
    const base = +fm[1];
    rows.get(code).push({ a: 1, b: Infinity, off: base, ch, scheme: "section_page", measured: false });
    secCodes.add(code);
  }
}
// وثيقة صفحة واحدة: مفيش سلسلة صفحات، فإزاحة 0 مش «مدى مقيس» — صنف لوحده single_page
const SINGLE_PAGE = (() => {
  const set = new Set();
  try {
    const raw = fs.readFileSync(path.join(ROOT, "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
    const h = parseCsvLine(raw[0]);
    const ic = h.indexOf("code"), ip = h.indexOf("page_to"), ipf = h.indexOf("file_page_to"), isch = h.indexOf("scheme");
    const tail = (v) => { const m = /(\d+)\s*$/.exec(String(v || "").trim()); return m ? +m[1] : null; };
    const maxPT = new Map(); const flag = new Set();
    for (const l of raw.slice(1)) {
      const c = parseCsvLine(l);
      const code = (c[ic] || "").trim();
      if (!code) continue;
      // العلامة على الصف مش على الكود: آخر صفحة في أي صف بتقول إن الوثيقة متعددة،
      // مهما كان الصف اللي عليه single_page صغير أو بلا مدى.
      const pt = tail(c[ip]) ?? tail(c[ipf]);
      if (pt !== null) maxPT.set(code, Math.max(maxPT.get(code) ?? -Infinity, pt));
      if ((c[isch] || "").trim() === "single_page") flag.add(code);
    }
    for (const [code, m] of maxPT) if (m <= 1) set.add(code);
    // صف single_page بلا أي مدى في الكود: مفيش دليل على غير كده، فبيفضل صفحة واحدة.
    for (const code of flag) if (!maxPT.has(code)) set.add(code);
  } catch (e) {}
  return set;
})();
// عدد صفحات كل قسم لو معروف من القياس — بيحوّل «ص 3-5» من «بره المدى» لـ«قسم اتكتب كصفحة».
const SEC_PAGES = (() => {
  const m = new Map();
  try {
    const t = fs.readFileSync(path.join(ROOT, "docs/section-page-counts.csv"), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
    for (const l of t.slice(1)) { const c = parseCsvLine(l); const k = `${(c[0] || "").trim()}|${(c[1] || "").trim()}`; if (k && c[2]) m.set(k, +c[2]); }
  } catch {}
  return m;
})();
// خريطة قسم→صفحة ملف للوثائق اللي مالهاش ترقيم مطبوع (172): البطاقة بتذكر القسم، والصفحة من القياس.
const SEC_PAGES_MAP = (() => {
  const m = new Map();
  try {
    const t = fs.readFileSync(path.join(ROOT, "docs/section-pages.csv"), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
    for (const l of t.slice(1)) { const c = parseCsvLine(l); const k = `${(c[0] || "").trim()}|${(c[1] || "").trim()}`; if (k && c[2]) m.set(k, +c[2]); }
  } catch {}
  return m;
})();
// وثيقة موجودة في الكتالوج بس بلا نص مقروء: البطاقة بتستشهد بمصدر مش متحقق، مش صفحة ناقصة.
// تصحيحات مسجّلة في ملف بيانات، مش في الكود: استثناء في الكود بيتنسى، وملف بيتقرا كل تشغيل
// وبيبان في الـdiff. كل تصحيح بيحمل مصدره وسببه وبيتطبع في كل بناء.
const KNOWN_CORRECTIONS = (() => {
  const f = path.join(ROOT, "docs/known-corrections.csv");
  if (!fs.existsSync(f)) return [];
  const t = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const h = parseCsvLine(t[0]).map((x) => x.trim());
  return t.slice(1).map((l) => { const c = parseCsvLine(l); const o = {}; h.forEach((k, i) => (o[k] = (c[i] || "").trim())); return o; }).filter((o) => o.code);
})();
// صفحات الفهرس (فهرس المحتويات/الأشكال/الجداول): البطاقة اللي بتستشهد بيها بتطابق بالرقم
// وبتفتكر إنها لقيت المحتوى. المطابقة الآلية لازم تستثنيها الأول. الملف بيتملي من المكتبة.
// صفحة مطبوعة مكررة: الرقم موجود مرتين بإزاحتين، فالبطاقة اللي بتستشهد بيه مش حاسمة —
// دي مش غلطة بطاقة ولا غلطة صف، دي حاجة الوثيقة نفسها. بتتعدّ في خانتها.
const DUP_PRINTED = (() => {
  const f = path.join(ROOT, "docs/duplicate-printed-pages.csv");
  if (!fs.existsSync(f)) return new Set();
  const t = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const h = parseCsvLine(t[0]).map((x) => x.trim());
  const ic = h.indexOf("code"), ip = h.indexOf("printed_page");
  const set = new Set();
  for (const l of t.slice(1)) { const c = parseCsvLine(l); const code = (c[ic] || "").trim(), pg = (c[ip] || "").trim(); if (code && pg) set.add(`${code}|${pg}`); }
  return set;
})();
// صفحات الفهرس (المحتويات/الأشكال/الجداول): البطاقة اللي بتستشهد بيها بتطابق بالرقم
// وبتفتكر إنها لقيت المحتوى. المطابقة الآلية لازم تستثنيها الأول. الملف بيتملي من المكتبة.
let INDEX_STATS = { rows: 0, none: 0, kinds: {} };
const INDEX_PAGES = (() => {
  const f = path.join(ROOT, "docs/index-pages.csv");
  if (!fs.existsSync(f)) return new Map();
  const t = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const h = parseCsvLine(t[0]).map((x) => x.trim());
  const ic = h.indexOf("code"), ip = h.indexOf("printed_page"), ik = h.indexOf("kind");
  const map = new Map();
  let none = 0; const kinds = {};
  for (const l of t.slice(1)) {
    const c = parseCsvLine(l); const code = (c[ic] || "").trim(), pg = (c[ip] || "").trim(), k = (c[ik] || "").trim();
    if (!code || !pg) continue;
    if (pg === "NONE") { none++; continue; }
    map.set(`${code}|${pg}`, k); kinds[k] = (kinds[k] || 0) + 1;
  }
  INDEX_STATS = { rows: map.size, none, kinds };
  return map;
})();
const TEXT_FOUND_LATER = new Map(KNOWN_CORRECTIONS.filter((c) => c.field === "text_layer").map((c) => [c.code, `${c.old_value}→${c.new_value} · ${c.why}`]));
const NO_TEXT = (() => {
  const set = new Set();
  try {
    const t = fs.readFileSync(path.join(ROOT, "docs/license-governor-464.csv"), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
    const h = parseCsvLine(t[0]).map((x) => x.trim());
    const ic = h.indexOf("code"), it = h.indexOf("text_layer");
    for (const l of t.slice(1)) { const c = parseCsvLine(l); if (["none", "nofile"].includes((c[it] || "").trim())) set.add((c[ic] || "").trim()); }
  } catch {}
  for (const k of TEXT_FOUND_LATER.keys()) set.delete(k);
  return set;
})();
// وثائق مقاسة جزئيًا: الجزء المقيس ليه صفوف، والباقي بلا هوية ملف — مش مقاسة ومش ناقصة.
const PARTIAL_DOCS = new Set(["104"]);
// بطاقات متحققة بالبارامتر بلا صفحة: الوحدة ورقة محطة، فالتحقق على القيمة مش على موقعها.
const PARAM_VERIFIED = (() => {
  const f = path.join(ROOT, "docs/parameter-verified-274.csv");
  if (!fs.existsSync(f)) return new Set();
  const t = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  return new Set(t.slice(1).map((l) => parseCsvLine(l)[0].trim()).filter(Boolean));
})();
const st = { keyMismatch: [], noRangeDetail: [], romanPage: 0, singlePage: 0, noRangeBy: {}, explain: [], noRangeEx: [], schemeUnverified: 0, matchedCertain: 0, matchedGuessed: 0, guessedSingleRow: 0, guessedMultiRow: 0, schemeFallback: 0, skipNotAcquired: 0, skipRangeUnknown: 0, cards: 0, ok: 0, none: [], two: [], unclear: [], byScheme: {}, byRangeSrc: {}, skipNoNumeric: 0, skipPrinted: 0, skipNoRange: 0, seen: 0, skipNoCode: 0, skipCodeNoPage: 0, skipLetterPage: 0, notInDoc: [], byPrinted: 0, outsideDoc: [], otherCopy: 0, otherCopyByCode: {}, sectionAsPage: [], sectionAsPageByCode: {}, chapterAsPage: [], chapterAsPageByCode: {}, noneByCode: {}, printedShapes: {}, printedEx: [] };
for (const v of fs.readdirSync(path.join(ROOT, "content/encyclopedia")).filter((d) => /^v\d+$/.test(d)))
  for (const ch of fs.readdirSync(path.join(ROOT, "content/encyclopedia", v)).filter((d) => /^(ch\d+|apx\w+)$/.test(d))) {
    const doc = JSON.parse(fs.readFileSync(path.join(ROOT, "content/encyclopedia", v, ch, "cards.json"), "utf8"));
    for (const card of doc.cards || []) {
      const ref = AR(String(card.source_ref || ""));
      st.seen++;
      const mc = /كود\s*(\d+)/.exec(ref);
      // قسم معروف بلا ترقيم مطبوع (172): البطاقة بتذكر القسم، والصفحة من خريطة القسم.
      {
        const codeM = mc ? mc[1].replace(/^0+(?=\d)/, "") : null;
        const secM = /(?:القسم|§)\s*([\d.]+)/.exec(AR_DIGITS(ref));
        if (codeM && secM && SEC_PAGES_MAP.has(`${codeM}|${secM[1]}`)) {
          st.bySection = (st.bySection || 0) + 1;
          st.byRangeSrc["section_map"] = (st.byRangeSrc["section_map"] || 0) + 1;
          continue;
        }
        if (codeM && !/ص\s*\d/.test(AR_DIGITS(ref)) && NO_TEXT.has(codeM)) {
          st.missingDoc = (st.missingDoc || 0) + 1;
          st.missingDocByCode = st.missingDocByCode || {};
          st.missingDocByCode[codeM] = (st.missingDocByCode[codeM] || 0) + 1;
          continue;
        }
      }
      // الشرطة الطويلة/القصيرة في source_ref بتتطبع قبل التحليل — «15–11» مش «15».
      // التطبيع قبل التحليل: شرطة طويلة/قصيرة ← "-"، و«ص 3.2» = «ص 3-2» (ترقيمين لنفس الصفحة).
      const ARX = { "أ": "A", "إ": "A", "آ": "A", "ب": "B", "ج": "C", "د": "D", "ه": "E", "و": "F", "ز": "G" };
      // كل أشكال الشرطة (en-dash – · em-dash — · hyphen ‐ · non-breaking hyphen ‑ · minus −) لشرطة واحدة
      // قبل أي تحليل: «ص 15–6» كانت بتتقري ١٥ وتتحسب رقم باب.
      const DASHES = /[\u2010\u2011\u2012\u2013\u2014\u2015\u2212]/g;
      const refN0 = AR_DIGITS(String(ref).replace(DASHES, "-"));
      let refN = AR_DIGITS(ref).replace(/(\d)([أإآبجدهوز])(?=-)/g, (m, d, l) => d + (ARX[l] || l)).replace(/[\u2013\u2014\u2212]/g, "-").replace(/(?:^|[^\u0621-\u064A])ص\s*(\d+)\.(\d+)/g, "ص $1-$2");
      // المرجع ممكن يشيل أكتر من «ص»: «كود 268 (ص 1–15) · ص 13» — اللي في القوس علامة فصل،
      // والصفحة الحقيقية هي آخر «ص». أول مطابقة مش المطابقة الصح.
      {
        // «كود 268 (ص 1–15) · ص 13»: اللي جوه القوس علامة فصل مش الصفحة، والصفحة الحقيقية
        // هي اللي بره القوس. القاعدة بتتطبق بس لما أول «ص» يكون جوّه قوس — عشان
        // «ص 455-456 · … ص 458» تفضل على مداها الأول مش على آخر رقم.
        const occ = [...refN.matchAll(/ص\s*[\dA-Za-z]/g)];
        if (occ.length > 1) {
          const before = refN.slice(0, occ[0].index);
          const open = (before.match(/\(/g) || []).length > (before.match(/\)/g) || []).length;
          if (open) refN = refN.slice(occ[occ.length - 1].index);
        }
      }
      // صفحة بحروف: «PDF-35» = صفحة ٣٥ في ترقيم الملف · «DG1.1» = ملحق DG1 صفحة ١.
      // التوكن بيتحوّل للصيغة اللي القارئ بيفهمها بدل ما يتخطّى كأنه «مفيش رقم».
      refN = refN
        .replace(/(ص\s*)PDF\s*-\s*(\d+)/gi, "$1$2")
        .replace(/(ص\s*)([A-Za-z]+\d*)\.(\d+)/g, "$1$2-$3");
      if (!mc || !/(?:^|[^\u0621-\u064A])ص\s*(?:\d|[A-Za-z]-\d|[ivxlcdm]{1,7}(?![a-z])|[A-Za-z]{2,4}-\d+|[A-Za-z]+\d+-\d+|[IVXLC]+\.\d+-\d+)/i.test(refN)) {
        // تلات أسباب مختلفة للتخطي — كل واحد بيتعدّ لوحده، مش بيتجمعوا في سكوت.
        if (!mc) st.skipNoCode++;
        else if (/(?:^|[^\u0621-\u064A])ص\s*\S/.test(refN)) st.skipLetterPage++;
        else if (PARAM_VERIFIED.has(card.unit_id)) st.paramVerified = (st.paramVerified || 0) + 1;
        else { st.skipCodeNoPage++; (st.noPageList = st.noPageList || []).push(`${card.unit_id},${mc[1]},"${String(ref).slice(0, 70).replace(/"/g, "")}"`); }
        continue;
      }
      st.cards++;
      const code = mc[1].replace(/^0+(?=\d)/, "");
      // مرجع فيه أكتر من صفحة بره الأقواس = غامض. القارئ بيقف ومش بيختار أول واحدة،
      // لأن الاختيار بيخفي الغموض وبيطلع رقم معقول — والرقم المعقول الغلط أسوأ من الفراغ.
      {
        const outside = refN.replace(/\([^)]*\)/g, " ").replace(/（[^）]*）/g, " ");
        const toks = new Set([...outside.matchAll(/ص\s*([0-9]+[A-Za-z]?(?:-[0-9]+)?)/g)].map((m) => m[1]));
        if (toks.size > 1) { st.ambiguousRef = (st.ambiguousRef || 0) + 1; (st.ambiguousByCode = st.ambiguousByCode || {})[card.unit_id] = [...toks].join("/"); continue; }
      }
      const rsAll = rows.get(code) || [];
      const rs = rsAll.filter((r) => r.a !== null);
      // مسار المدى المطبوع: المرجع بصيغة الوثيقة (فصل-صفحة زي «630-4.25» أو «16A-1» أو «2»).
      // البادئة بتتحدد من صفوف الحاكم نفسها (الأطول أولًا)، عشان «954-956» تفضل مدى صفحات
      // و«630-4.25» تبقى فصل-صفحة — من غير تخمين على شكل المرجع.
      const partTokEarly = /(II\.\d+|\d+\.\d+)-(\d+)/.exec(refN);
      const prRows = rsAll.filter((r) => typeof r.pfPre === "string");
      // «ص X-Y» مدى أو إحالة فصل-صفحة؟ الفرق بيحدده وجود مفتاح X في الصفوف بصفحة أولى ١،
      // مش شكل الرقم: «ص 6-1» في وثيقة كل فصل فيها يبدأ من ١ = الفصل ٦ صفحة ١، مش «من ٦ لـ١».
      const chapPage = (() => {
        const m = /(?:^|[^\u0621-\u064A])ص\s*(\d+)\s*-\s*(\d+)/.exec(refN);
        if (!m) return null;
        const k = m[1], pg = +m[2];
        const kr = rsAll.filter((r) => String(r.key) === k && r.pfN === 1);
        return kr.length ? { key: k, page: pg } : null;
      })();
      if (prRows.length && !partTokEarly && !chapPage) {
        const pres = [...new Set(prRows.map((r) => r.pfPre))].sort((a, b) => b.length - a.length);
        // «ص» لازم تكون كلمة لوحدها — «الفصل» فيها ص، وكانت بتقرا التوكن «ل» (٥٤٩ بطاقة).
        const tok = /(?:^|[\s·,|(])ص\s*([0-9A-Za-z\u0621-\u064A]+(?:[-.][0-9A-Za-z\u0621-\u064A]+)*)/.exec(refN);
        let e = null;
        if (tok) {
          const T = normPre(tok[1]).replace(/\./g, "-");
          const P = pres.find((p) => p && T.startsWith(p) && /^\d+$/.test(T.slice(p.length)));
          if (P) e = { pre: P, n: +T.slice(P.length) };
          else { const m = /^(\d+)/.exec(T); if (m) e = { pre: "", n: +m[1] }; }
        }
        if (!e) {
          st.skipPrinted++; (st.skipPrintedByCode = st.skipPrintedByCode || {})[code] = (st.skipPrintedByCode[code] || 0) + 1;
          const shp = (tok ? tok[1] : "?").replace(/[\u0660-\u0669]/g, "N").replace(/\d+/g, "N").replace(/[A-Za-z]+/g, "X").replace(/[\u0621-\u064A]+/g, "A");
          st.printedShapes[shp] = (st.printedShapes[shp] || 0) + 1;
          if (st.printedEx.length < 3) st.printedEx.push(`${card.unit_id} كود ${code} «${String(ref).slice(0, 50)}»`);
          continue;
        }
        const hitR = prRows.filter((r) => r.pfPre === e.pre && e.n >= r.pfN && e.n <= r.ptN);
        const label = `${card.unit_id} كود ${code} ${ref.replace(/^.*?ص/, "ص").slice(0, 28)}`;
        if (hitR.length === 1) {
          const ik = INDEX_PAGES.get(`${code}|${String(e.n)}`);
          if (ik) { st.citedIndex = (st.citedIndex || 0) + 1; if (ik === "contents" || ik === "contents_start") st.citedIndexContents = (st.citedIndexContents || 0) + 1; (st.citedIndexByCode = st.citedIndexByCode || {})[code] = (st.citedIndexByCode[code] || 0) + 1; continue; }
          if (SINGLE_PAGE.has(code)) st.singlePage++; else st.ok++;
        if (MIXED_PAGINATION.has(code) && !(st.mixedSeen = st.mixedSeen || new Set()).has(card.unit_id)) { st.mixedSeen.add(card.unit_id); (st.mixed = st.mixed || []).push(`${card.unit_id} كود ${code} ${ref.replace(/^.*?ص/, "ص").slice(0, 24)}`); } st.byPrinted++; st.matchedCertain++;
        if (MIXED_PAGINATION.has(code) && !(st.mixedSeen = st.mixedSeen || new Set()).has(card.unit_id)) { st.mixedSeen.add(card.unit_id); (st.mixed = st.mixed || []).push(`${card.unit_id} كود ${code} ${ref.replace(/^.*?ص/, "ص").slice(0, 24)}`); }
          st.byRangeSrc["printed"] = (st.byRangeSrc["printed"] || 0) + 1;
          if (EXPLAIN.includes(code)) st.explain.push(`${card.unit_id} كود ${code} ${tok[1]} → داخل مدى مطبوع: صف ${hitR[0].ch || "?"} إزاحة ${hitR[0].off}`);
        } else if (hitR.length === 0) {
          // قسم معروف عدد صفحاته والرقم التاني أكبر منه ⇒ قسم اتكتب كصفحة.
          const TT = tok ? normPre(tok[1]).replace(/\./g, "-") : "";
          const pp = TT.split("-");
          const secPre = pp.length === 2 && /^\d+$/.test(pp[0]) && /^\d+$/.test(pp[1]) ? pp[0] : "";
          const secPage = pp.length === 2 ? +pp[1] : null;
          const secKey = `${code}|${secPre}`;
          if (secPre && secPage !== null && SEC_PAGES.has(secKey) && secPage > SEC_PAGES.get(secKey)) {
            st.sectionAsPage.push(label); st.sectionAsPageByCode[code] = (st.sectionAsPageByCode[code] || 0) + 1;
            continue;
          }
          // رقم باب اتكتب كصفحة: مفيش صف متن، والرقم = مفتاح باب أو أكبر من آخر صفحة في الوثيقة.
          {
            const keyed = rsAll.filter((r) => r.key && Number.isFinite(r.b));
            const hasWhole = rsAll.some((r) => fam(r.scheme) === "whole");
            if (keyed.length && !hasWhole) {
              const maxEnd = Math.max(...keyed.map((r) => r.b));
              const keys = new Set(keyed.map((r) => String(r.key)));
              if (e.n > maxEnd || keys.has(String(e.n))) {
                st.chapterAsPage.push(label); st.chapterAsPageByCode[code] = (st.chapterAsPageByCode[code] || 0) + 1;
                continue;
              }
            }
          }
          // التفرقة اللي بتفرق: الصفحة جوّه الوثيقة بس بره المدى المقيس (نقص قياس)
          // ولا بره الوثيقة نفسها (رقم غلط). حدّ الوثيقة = عدد صفحات الملف − الإزاحة.
          const maxPrinted = Math.max(...prRows.map((r) => (Number.isFinite(r.b) && Number.isFinite(r.off) ? r.b : NaN)).filter((x) => Number.isFinite(x)), NaN);
          if (Number.isFinite(maxPrinted) && e.n > maxPrinted) { st.outsideDoc.push(label); (st.outsideDocByCode = st.outsideDocByCode || {})[code] = (st.outsideDocByCode[code] || 0) + 1; }
          else { (PARTIAL_DOCS.has(code) ? (st.partial || (st.partial = [])) : st.none).push(label); if (!PARTIAL_DOCS.has(code)) st.noneByCode[code] = (st.noneByCode[code] || 0) + 1; }
        } else if (hitR.length > 1 && hitR.every((r) => r.pfN === hitR[0].pfN && r.ptN === hitR[0].ptN)) {
          // نسخ مختلفة (بصمات) بنفس المدى المطبوع: الحكم على المطبوع واحد — مش تداخل.
          st.copyVariants = (st.copyVariants || 0) + 1; (st.copyVariantsByCode = st.copyVariantsByCode || {})[code] = (st.copyVariantsByCode[code] || 0) + 1;
          if (SINGLE_PAGE.has(code)) st.singlePage++; else st.ok++;
          st.byRangeSrc["printed"] = (st.byRangeSrc["printed"] || 0) + 1;
        } else if (DUP_PRINTED.has(`${code}|${String(e.n)}`)) {
          st.dupPrinted = (st.dupPrinted || 0) + 1; (st.dupPrintedByCode = st.dupPrintedByCode || {})[code] = (st.dupPrintedByCode[code] || 0) + 1;
        } else {
          st.two.push(`${label} (${hitR.length} صفوف: ${hitR.map((r) => r.ch).join(" || ")})`);
        }
        continue;
      }
      // الملحق بيتكتب بالحرف: «B-5» أو «الملحق B» — مش «II.5» بس.
      const appx = /(\d{1,2}A)/.exec(refN)?.[1]
        || (/[\s·|](?:الملحق|ملحق|App|Appendix)\.?\s*([A-Za-z\u0621-\u064A])(?=[\s·|]|$)/.exec(refN)?.[1] || "").toUpperCase() || undefined;
      let scheme, page, pEnd = page, key = null;
      const compTok = /(\d+\.\d+)-(\d+)/.exec(refN);
      const partTok = /(II\.\d+)-(\d+)/.exec(refN);
      const dot = /(?:^|[^\u0621-\u064A])ص\s*(\d+)\.(\d+)/.exec(refN);
      const lett = /(?:^|[^\u0621-\u064A])ص\s*([A-Za-z])-(\d+)/.exec(refN);
      const rom = /(?:^|[^\u0621-\u064A])ص\s*([ivxlcdm]{1,7})(?![a-z])/i.exec(refN);
      const rng = /(?:^|[^\u0621-\u064A])ص\s*(\d+)\s*-\s*(\d+)/.exec(refN), one = /(?:^|[^\u0621-\u064A])ص\s*(\d+)/.exec(refN);
      // الشكل من العمود (scheme أو key) مش من نص اسم الباب — «الباب 6» مش book_page.
      // نظام الترقيم بيتقرر من الصفوف نفسها (مفتاح أو بادئة مطبوعة زي «6-» أو «A-»)،
// مش من اسم الـscheme — الاسم بيتغير، والنظام في البيانات.
const hasSectionRows = rsAll.some((r) => fam(r.scheme) === "keyed" || (r.key && r.key.trim()) || (r.pfPre || "") !== "") || secCodes.has(code);
      if (appx) { scheme = "appendix_page"; const m = new RegExp(appx.replace(".", "\\.") + "-(\\d+)").exec(refN); page = pEnd = m ? +m[1] : +one[1]; key = appx; }
      else if (compTok) { scheme = "section_page"; key = compTok[1]; page = pEnd = +compTok[2]; }
      else if (partTok) { scheme = "section_page"; key = partTok[1]; page = pEnd = +partTok[2]; }
      else if (lett) { scheme = "appendix_page"; key = lett[1].toUpperCase(); page = pEnd = +lett[2]; }
      else if (dot) { scheme = "section_page"; key = dot[1]; page = pEnd = +dot[2]; }
      else if (rom) {
        const rv = romanToInt(rom[1]);
        if (rv) {
          // فوليو روماني: لو هو نفسه صفحة فهرس مسجّلة، دي استشهاد بفهرس مش استشهاد بمتن.
          const ikr = INDEX_PAGES.get(`${code}|${rom[1].toLowerCase()}`);
          if (ikr) { st.citedIndex = (st.citedIndex || 0) + 1; if (ikr === "contents" || ikr === "contents_start") st.citedIndexContents = (st.citedIndexContents || 0) + 1; (st.citedIndexByCode = st.citedIndexByCode || {})[code] = (st.citedIndexByCode[code] || 0) + 1; continue; }
          st.romanPage = (st.romanPage || 0) + 1; continue;
        }
      }
      else if (chapPage) { scheme = "section_page"; key = chapPage.key; page = pEnd = chapPage.page; }
      else if (rng && hasSectionRows) { scheme = "section_page"; key = rng[1]; page = pEnd = +rng[2]; }
      else if (rng) { scheme = "book_page"; page = +rng[1]; pEnd = +rng[2]; }
      else if (one) { scheme = "book_page"; page = pEnd = +one[1]; }
      else { scheme = "unclear"; }
      st.byScheme[scheme] = (st.byScheme[scheme] || 0) + 1;
      if (scheme === "unclear") { st.unclear.push(card.unit_id); continue; }
      const note = (outcome, why) => {
        if (EXPLAIN.includes(code)) st.explain.push(`${card.unit_id} كود ${code} ص ${page}${pEnd !== page ? "-" + pEnd : ""} [${scheme}] → ${outcome}: ${why}`);
      };
      if (!rsAll.length) { st.skipNoNumeric++; note("غير قابل للفحص", "بلا إزاحة رقمية"); continue; }
      if (rsAll.every((r) => r.rs === "not_acquired")) { st.skipNotAcquired++; note("غير قابل للفحص", "الملف مش موجود (not_acquired)"); continue; }
      if (!rs.length) { st.skipRangeUnknown++; note("غير قابل للفحص", "إزاحة بلا مدى — المدى مش معروف"); continue; }
      if (!rs.some((r) => fam(r.scheme) === fam(scheme))) {
        // الصف موجود بس صيغته غير موثّقة (العمود unclear) — مش صف ناقص.
        if (rs.some((r) => !r.col || r.col === "unclear")) {
          st.schemeUnverified++;
          note("غير قابل للفحص", `صيغة الصف غير موثّقة — البطاقة ${scheme} والصف مش موثّق`);
          continue;
        }
        st.skipNoRange++;
        { const hb = [...new Set(rs.map((r) => r.scheme))].join("/") || "لا صف"; const kk = scheme + " ← " + hb; st.noRangeBy[kk] = (st.noRangeBy[kk] || 0) + 1;
          st.noRangeDetail.push({ code, scheme, have: hb, measured: rs.some((r) => r.measured) }); }
        const have = [...new Set(rs.map((r) => r.scheme))].join("/") || "لا صف";
        note("متخطاة", `صيغة بلا صف مطابق — البطاقة ${scheme} والجدول ${have}`);
        if (st.noRangeEx.length < 10) st.noRangeEx.push(`كود ${code} · بطاقة ${scheme} · جدول ${have} · ${ref.slice(0, 40)}`);
        continue;
      }
      let cand = rs.filter((r) => fam(r.scheme) === fam(scheme));
      // المفتاح المركّب (3.2) ابن للمفتاح 3: بطاقة بتستشهد «ص 3-5» لازم تلاقي الصف
      // اللي مفتاحه 3.2 كمان. المطابقة بالنص الكامل بترمي الصفوف الفرعية.
      // البادئة الرومانية جزء من رقم الباب مش من رقم الصفحة: «II.5-20» و«5-20» نفس الحاجة.
      // التطبيع على الناحيتين — والمطابقة الكاملة الأول، والتطبيع لما تفشل.
      const normK = (v) => String(v || "").replace(/^[IVXLC]+\./i, "");
      if (key) cand = cand.filter((r) => {
        if (!r.key) return r.ch.includes(key);
        return r.key === key || r.key.startsWith(key + ".") || normK(r.key) === normK(key);
      });
      if (!cand.length) {
        // عيب مطابقة مش عيب قياس: البطاقة بتقول مفتاح والملف فيه مفاتيح تانية.
        // لازم يفشل بصوت عالي بدل ما يتحسب «صيغة بلا صف مطابق» ويسكت.
        if (key && rs.some((r) => r.key)) {
          const have = [...new Set(rs.map((r) => String(r.key)))].slice(0, 6).join("، ");
          st.keyMismatch.push(`كود ${code} · مفتاح البطاقة «${key}» · مفاتيح الملف: ${have}`);
          note("غير قابل للفحص", `مفتاح البطاقة «${key}» مش مطابق لأي مفتاح في صفوف الكود ${code}`);
          continue;
        }
        if (rs.some((r) => !r.col || r.col === "unclear")) {
          st.schemeUnverified++;
          note("غير قابل للفحص", `صيغة الصف غير موثّقة — البطاقة ${scheme} والصف مش موثّق`);
          continue;
        }
        st.skipNoRange++;
        { const hb = [...new Set(rs.map((r) => r.scheme))].join("/") || "لا صف"; const kk = scheme + " ← " + hb; st.noRangeBy[kk] = (st.noRangeBy[kk] || 0) + 1; }
        const have = [...new Set(rs.map((r) => r.scheme))].join("/") || "لا صف";
        note("متخطاة", `صيغة بلا صف مطابق بعد فلتر المفتاح — البطاقة ${scheme} والجدول ${have}`);
        if (st.noRangeEx.length < 10) st.noRangeEx.push(`كود ${code} · بطاقة ${scheme} · جدول ${have} · ${ref.slice(0, 40)}`);
        continue;
      }
      const meas = cand.filter((r) => r.measured);
      if (meas.some((r) => page >= r.a && pEnd <= r.b)) cand = meas;
      const hits = cand.filter((r) => page >= r.a && pEnd <= r.b);
      // تداخل معلن في الوثيقة نفسها (رقم مطبوع مكرر) — مقبول بسبب مكتوب في الصف
      const dupOk = hits.length > 1 && hits.every((r) => r.dup);
      // نسخ مختلفة (بصمات) بنفس المدى المطبوع: الحكم على المطبوع واحد — مش تداخل.
      const sameRange = hits.length > 1 && hits.every((r) => r.a === hits[0].a && r.b === hits[0].b);
      if (sameRange && !dupOk) { st.copyVariants = (st.copyVariants || 0) + 1; (st.copyVariantsByCode = st.copyVariantsByCode || {})[code] = (st.copyVariantsByCode[code] || 0) + 1; }
      const n = (dupOk || sameRange) ? 1 : hits.length;
      if (n === 1) {
        // إزاحة مقيسة على نسخة تانية (بصمة مختلفة) = مرشح مش قياس.
        if (hits[0].vo && hits[0].vo !== "own") { st.otherCopy++; st.otherCopyByCode[code] = (st.otherCopyByCode[code] || 0) + 1; continue; }
        if (SINGLE_PAGE.has(code)) st.singlePage++; else st.ok++;
        const h0 = hits[0];
        { const k = h0 && h0.src ? h0.src : "?"; st.byRangeSrc[k] = (st.byRangeSrc[k] || 0) + 1; }
        if (h0 && chapterHasEvidence(h0.ch)) st.matchedCertain++;
        else {
          st.matchedGuessed++;
          if (rs.length === 1) st.guessedSingleRow++;
          else st.guessedMultiRow++;
        }
        note("داخل مدى واحد", `صف ${h0 ? h0.ch : "?"} إزاحة ${h0 ? h0.off : "?"}${h0 && !chapterHasEvidence(h0.ch) ? " (تصنيف مخمّن من اسم الباب)" : ""}`);
      }
      else if (n === 0) {
        // «ص 3-5» والقسم ٣ عنده ٣ صفحات: الرقم التاني أكبر من عدد صفحات القسم ⇒ قسم اتكتب كصفحة، عيب بطاقة مش صف ناقص.
        if (key && Number.isFinite(page) && SEC_PAGES.has(`${code}|${key}`) && page > SEC_PAGES.get(`${code}|${key}`)) {
          st.sectionAsPage.push(`${card.unit_id} كود ${code} ${ref.replace(/^.*?ص/, "ص").slice(0, 28)}`);
          st.sectionAsPageByCode[code] = (st.sectionAsPageByCode[code] || 0) + 1;
          continue;
        }
        {
          const keyed = rsAll.filter((r) => r.key && Number.isFinite(r.b));
          const hasWhole = rsAll.some((r) => fam(r.scheme) === "whole");
          if (keyed.length && !hasWhole && Number.isFinite(page)) {
            const maxEnd = Math.max(...keyed.map((r) => r.b));
            if (page > maxEnd || new Set(keyed.map((r) => String(r.key))).has(String(page))) {
              st.chapterAsPage.push(`${card.unit_id} كود ${code} ${ref.replace(/^.*?ص/, "ص").slice(0, 28)}`);
              st.chapterAsPageByCode[code] = (st.chapterAsPageByCode[code] || 0) + 1;
              continue;
            }
          }
        }
        const krows = key ? rsAll.filter((r) => r.key === key && Number.isFinite(r.b)) : [];
        const maxEnd = krows.length ? Math.max(...krows.map((r) => r.b)) : null;
        const label = `${card.unit_id} كود ${code} ${ref.replace(/^.*?ص/, "ص").slice(0, 28)}`;
        if (maxEnd !== null && page > maxEnd) { st.sectionAsPage.push(label); st.sectionAsPageByCode[code] = (st.sectionAsPageByCode[code] || 0) + 1; }
        else { (PARTIAL_DOCS.has(code) ? (st.partial || (st.partial = [])) : st.none).push(label); if (!PARTIAL_DOCS.has(code)) st.noneByCode[code] = (st.noneByCode[code] || 0) + 1; }
      }
      else st.two.push(`${card.unit_id} كود ${code} ${ref.replace(/^.*?ص/, "ص").slice(0, 28)} (${n} صفوف: ${cand.filter((r) => page >= r.a && pEnd <= r.b).map((r) => r.ch).join(" || ")})`);
    }
  }
console.log("السؤال: كل صفحة مطبوعة قابلة للوصول من صف إزاحة واحد بالظبط بعد معرفة صيغة ترقيمها؟");
console.log(`بطاقات بكود وصفحة: ${st.cards} · داخل مدى واحد: ${st.ok} · بره المدى المقيس: ${st.none.length} · تداخل: ${st.two.length} · unclear: ${st.unclear.length}`);

// إعادة بناء العدّ من غير تجميل: كل بطاقة في المجلد بتتعدّ، وكل واحدة بتسقط بتتسمّى بسببها.
console.log(`البطاقات في المجلد: ${st.seen} · بكود: ${st.seen - st.skipNoCode} · بلا كود: ${st.skipNoCode} · بكود وصفحة: ${st.cards} · بكود بلا رقم صفحة: ${st.skipCodeNoPage} · صفحة فيها حروف: ${st.skipLetterPage} · قسم من خريطة القياس: ${st.bySection || 0} · مصدر بلا نص (missing_document): ${st.missingDoc || 0}`);
console.log(`بالصيغة: ${JSON.stringify(st.byScheme)}`);
console.log("وسم appendix_page عدّاد تسمية — التغطية مقاسة بمسار المدى المطبوع");
console.log(`مدى مطبوع: جوّه مدى مقيس ${st.byPrinted} · بره مدى مقيس وجوّه الوثيقة ${st.none.length} · بره الوثيقة ${st.outsideDoc.length}`);

// حالتين بيتلخبطوا وبيروحوا لنفس السلة: «السجل ناقص» و«البطاقة بتشاور على حاجة مش موجودة».
// الأولى بتتصلح بإضافة مدى (شغل سجل)، والتانية بتحرير (شغل كاتب). الرسالة لازم تقول أي واحدة.
console.log(`page_beyond_registered_part: ${st.none.length + (st.partial || []).length} — صفحة جوّه الوثيقة وبره المدى المسجّل: السجل ناقص، بيتصلح بإضافة · page_missing: ${st.outsideDoc.length} — صفحة بره الوثيقة نفسها: البطاقة بتشاور على حاجة مش موجودة، بيتصلح بتحرير`);{
  const REG = path.join(ROOT, "docs/citations-outside-document.csv");
  const known = new Set();
  try {
    for (const l of fs.readFileSync(REG, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).slice(1)) {
      if (!l.trim()) continue;
      const c = parseCsvLine(l);
      if ((c[1] || "").trim()) known.add((c[1] || "").trim());
    }
  } catch { /* مفيش سجل: كل حالة جديدة */ }
  const noneIds = new Set(st.none.map((t) => t.split(" ")[0]));
  const fresh = [...known].filter((id) => !noneIds.has(id));
  const still = [...known].filter((id) => noneIds.has(id));
  console.log(`سجل الإحالات: ${known.size} مسجّل · لسه بره المدى ${still.length} · مش ظاهر (اتصلّح أو اتغيّر) ${fresh.length}${fresh.length ? " — " + fresh.slice(0, 6).join(" · ") : ""} — ${path.relative(ROOT, REG)}`);
  // المسجّل اللي بقى جوّه المدى = حالة اتصلحت، مش إحالة جديدة: السجل بيتحدّث وبيتقال العدد.
  if (fresh.length) {
    const keep = [...known].filter((id) => still.includes(id));
    fs.writeFileSync(REG, "\uFEFF" + "card_id,card_ref\n" + keep.map((id) => `${id},`).join("\n") + "\n");
    console.log(`  اتحادت ${fresh.length} إحالة من السجل (اتصلحت) — السجل بقى ${keep.length}`);
  }
  st.notInDocNew = 0;
}
// الترخيص: رقم بيتقال معاه ملفه. المصدر الوحيد هو license-all-464 (بعد تصحيحات الحقوق الأربعة).
// الملف الأقدم inventory-license-classes موقوف: superseded — مبني على تصنيف قبل التصحيح، ومتقارنش بيه.
{
  let used = null, ok = 0, all = 0, breakdown = "", byCol = "";
  const cands = fs.readdirSync(path.join(ROOT, "docs")).filter((f) => /^license-all-464.*\.csv$/.test(f));
  const f = cands.length ? path.join(ROOT, "docs", cands[0]) : null;
  if (f) {
    const t = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
    const h = parseCsvLine(t[0]).map((x) => x.trim());
    const ic = h.findIndex((x) => /class|license_class|^license$|تصنيف/i.test(x));
    const ih = h.findIndex((x) => /^host_file$/i.test(x));
    const OKL = new Set(["public domain", "CC-BY", "CC-BY-SA", "CC-BY-NC", "CC-BY-NC-SA", "مملوك (عملنا)", "مسموح بشروط"]);
    const cls = new Map();
    for (const l of t.slice(1)) {
      const c = parseCsvLine(l); all++;
      const k = (c[ic] || "").trim(); cls.set(k, (cls.get(k) || 0) + 1);
      if (ih >= 0) { if ((c[ih] || "").trim() === "ينفع") ok++; }
      else if (OKL.has(k)) ok++;
    }
    breakdown = [...cls.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k}=${v}`).join(" · ");
    byCol = ih >= 0 ? "host_file=ينفع" : "تصنيف الترخيص";
    used = path.basename(f);
  }
  if (used) { console.log(`الترخيص: ${ok} وثيقة من ${all} (${byCol}) — ${used} (المصدر الوحيد)`); if (breakdown) console.log(`  · تفكيك التصنيف: ${breakdown}`); }
  else console.log(`الترخيص: NOT_MEASURED — license-all-464 لسه مجاش. docs/license-governor-464.csv موقوف: superseded by license-all-464 — built before the four rights corrections (287 · 246 · 254/71/191 · 174).`);
}
console.log(`خارج التوزيع: قسم→صفحة من خريطة القياس ${st.bySection || 0} · missing_document (مصدر بلا نص مقروء) ${st.missingDoc || 0}`);
console.log(`مصدر المدى: ${Object.entries(st.byRangeSrc).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`).join(" · ") || "مفيش"} (anchor = anchor_from/to · chapter = نص الباب · file = file_page_from/to)`);
if (unreadableOff.length) {
  console.log(`🔴 إزاحة مقيسة مكتوبة نصًّا والفاحص مش بيقراها (${unreadableOff.length}): ${unreadableOff.slice(0, 10).join(" · ")}${unreadableOff.length > 10 ? ` … و${unreadableOff.length - 10}` : ""}`);
  console.log(`   الحل: حوّل الخلية لرقم بإشارة (‎+6‎ بدل «PDF = ص + 6») والنص الأصلي في note — docs/silent-skip-audit.md حالة ١٤.`);
}
console.log(`غير قابلة للفحص: بلا إزاحة ${st.skipNoNumeric} · إزاحة بلا مدى ${st.skipRangeUnknown} · ملف مش موجود ${st.skipNotAcquired}`);
if (st.skipPrintedByCode && st.skipPrintedByCode["39"]) console.log(`كود 39: مسار المطبوع (pfPre) رفض ${st.skipPrintedByCode["39"]} بطاقة · بره الوثيقة ${(st.outsideDocByCode || {})["39"] || 0}`);
console.log(`بطاقات متخطاة بعد تحديد الصيغة: صيغة بلا صف مطابق ${st.skipNoRange} · صيغة الصف غير موثّقة ${st.schemeUnverified}`);
  { const ent = Object.entries(st.noRangeBy).sort((a, b) => b[1] - a[1]); if (ent.length) { console.log("تفكيك «صيغة البطاقة مالهاش صف مطابق» (بطاقة ← صيغة الصف):"); for (const [k, v] of ent) console.log(`  · ${k}: ${v}`); } }
// وجود الملف: الصف اللي ملفه مش موجود مش صف ضعيف — صف مستحيل. التلات أعداد لازم يظهروا في كل بناء.
// رقمين، لأن كل واحد بيقول حاجة: بيان الريبو (docs/source-manifest.csv) = «الريبو مش شايف الملف»،
// ومع بيان المكتبة (docs/library-manifest.csv) = «مفيش في أي مكان». الفرق بينهم أسماء مختصرة مش ملفات ناقصة.
{
  const parseLine = (line) => parseCsvLine(line);
  const norm = (f) => String(f || "").trim().replace(/^.*[\\/]/, "").replace(/-[0-9a-f]{8,}\.pdf$/i, ".pdf").toLowerCase().replace(/[^a-z0-9\u0621-\u064A]/g, "");
  const loadNames = (file) => {
    const set = new Set();
    try {
      for (const line of fs.readFileSync(path.join(ROOT, file), "utf8").replace(/^\uFEFF/, "").split("\n").slice(1)) {
        if (!line.trim()) continue;
        const f = (parseLine(line)[1] || "").trim();
        if (f) set.add(norm(f));
      }
    } catch { /* البيان مش مقروء: بنقولها بدل ما نسكت */ }
    return set;
  };
  const matchIn = (n, names) => {
    if (!n) return null;
    if (names.has(n)) return "exact";
    for (const k of names) if (k.length >= 12 && (n.includes(k) || k.includes(n))) return "substring";
    const m = /^0*(\d{1,3})/.exec(n);
    if (m) {
      const toks = (n.match(/[a-z]{6,}/g) || []).slice(0, 3);
      for (const k of names) {
        const mk = /^0*(\d{1,3})/.exec(k);
        if (mk && mk[1] === m[1] && k.length >= 12 && toks.some((t) => k.includes(t))) return "code+tokens";
      }
    }
    return null;
  };
  const repo = loadNames("docs/source-manifest.csv");
  const lib = loadNames("docs/library-manifest.csv");
  const all = new Set([...repo, ...lib]);
  const rows = [];
  for (const line of fs.readFileSync(path.join(ROOT, "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split("\n").slice(1)) {
    if (!line.trim() || line.startsWith("#")) continue;
    const c = parseLine(line);
    if (!/^\d+$/.test((c[0] || "").trim())) continue;
    rows.push({ code: (c[0] || "").trim(), file: (c[11] || "").trim() });
  }
  const empty = rows.filter((r) => !r.file).length;
  const withFile = rows.length - empty;
  const tally = (names) => {
    const miss = [];
    for (const r of rows) {
      if (!r.file) continue;
      if (!matchIn(norm(r.file), names)) miss.push(r.code);
    }
    const byCode = {};
    for (const code of miss) byCode[code] = (byCode[code] || 0) + 1;
    const top = Object.entries(byCode).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k}=${v}`).join(" · ");
    return { found: withFile - miss.length, missing: miss.length, top };
  };
  const a = tally(repo);
  const b = tally(all);
  const note = repo.size === 0 ? " (بيان الريبو مش مقروء — الرقم مش مقيس)" : lib.size === 0 ? " (docs/library-manifest.csv مش موجود — الرقم التاني مش مقيس)" : "";
  console.log(`وجود الملف: file فاضي ${empty} · موجود في البيان ${a.found} · مفقود فعلاً ${a.missing} (بيان الريبو) · ${b.missing} (مع بيان المكتبة)${note}`);
  console.log(`   أكواد المفقود (بيان الريبو): ${a.top || "مفيش"}`);
}
// فحص نوع: chapter لازم يبقى اسم باب، مش اسم ملف. صف الـchapter بتاعه اسم ملف = صف وثيقة اتحط في مكان باب.
// اللي في docs/known-failures.csv (item = chapter_is_filename) معروف ومعدود؛ وأي كود جديد بيفشل.
{
  const parseLine = (line) => parseCsvLine(line);
  const known = new Set();
  try {
    const lines = fs.readFileSync(path.join(ROOT, "docs/known-failures.csv"), "utf8").replace(/^\uFEFF/, "").split("\n").filter((l) => l.trim() && !l.startsWith("#"));
    const head = parseLine(lines[0]).map((h) => h.trim());
    for (const l of lines.slice(1)) {
      const cells = parseLine(l);
      const o = {};
      head.forEach((h, i) => { o[h] = (cells[i] ?? "").trim(); });
      if (o.item !== "chapter_is_filename") continue;
      const m = /(\d+)/.exec(o.chapter || "");
      if (m) known.add(m[1]);
    }
  } catch { /* مفيش قايمة: كل صف باسم ملف بيفشل، وده الوضع الآمن */ }
  const bad = [];
  for (const line of fs.readFileSync(path.join(ROOT, "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split("\n").slice(1)) {
    if (!line.trim() || line.startsWith("#")) continue;
    const c = parseLine(line);
    const code = (c[0] || "").trim();
    if (!/^\d+$/.test(code)) continue;
    if (/\.pdf/i.test(c[2] || "")) bad.push({ code, chapter: (c[2] || "").trim().slice(0, 40) });
  }
  const fresh = bad.filter((b) => !known.has(b.code));
  console.log(`فحص نوع chapter: ${bad.length} صف باسم ملف (معروف ${bad.length - fresh.length} · جديد ${fresh.length})${bad.length ? " — " + bad.map((b) => `كود ${b.code}: ${b.chapter}`).join(" · ") : ""}`);
  if (fresh.length) { console.log(`🔴 صفوف chapter باسم ملف مش في known-failures.csv: ${fresh.map((b) => "كود " + b.code).join(" · ")}`); process.exitCode = 1; }
}
// فحص قاطع: رقم الإزاحة = حجم الملف بالبايت لنفس الكود ⇒ ده حجم ملف في عمود الإزاحة، مش إزاحة.
// مستحيل يكون صح بالصدفة إلا لو الملف صفحة واحدة بطول ١.
{
  const parseLine = (line) => parseCsvLine(line);
  const known = new Set();
  try {
    const lines = fs.readFileSync(path.join(ROOT, "docs/known-failures.csv"), "utf8").replace(/^\uFEFF/, "").split("\n").filter((l) => l.trim() && !l.startsWith("#"));
    const head = parseLine(lines[0]).map((h) => h.trim());
    for (const l of lines.slice(1)) {
      const cells = parseLine(l);
      const o = {};
      head.forEach((h, i) => { o[h] = (cells[i] ?? "").trim(); });
      if (o.item !== "offset_is_file_bytes") continue;
      const m = /(\d+)/.exec(o.chapter || "");
      if (m) known.add(m[1]);
    }
  } catch { /* مفيش قايمة: كل مطابقة بتفشل */ }
  const bytesByCode = new Map();
  const list = [];
  for (const line of fs.readFileSync(path.join(ROOT, "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split("\n").slice(1)) {
    if (!line.trim() || line.startsWith("#")) continue;
    const c = parseLine(line);
    const code = (c[0] || "").trim();
    if (!/^\d+$/.test(code)) continue;
    list.push({ code, offset: (c[3] || "").trim(), bytes: (c[12] || "").trim(), status: (c[5] || "").trim() });
    if (/^\d+$/.test((c[12] || "").trim())) {
      if (!bytesByCode.has(code)) bytesByCode.set(code, new Set());
      bytesByCode.get(code).add((c[12] || "").trim());
    }
  }
  const bad = [];
  for (const r of list) {
    const v = r.offset.replace(/,/g, "").replace(/\s/g, "");
    if (!/^[+-]?\d+$/.test(v)) continue;
    const n = String(Math.abs(Number(v)));
    if (n !== "0" && (bytesByCode.get(r.code) || new Set()).has(n)) bad.push(r);
  }
  const fresh = bad.filter((r) => !known.has(r.code));
  console.log(`فحص الإزاحة = حجم الملف: ${bad.length} صف (معروف ${bad.length - fresh.length} · جديد ${fresh.length})${bad.length ? " — " + bad.map((r) => `كود ${r.code} (${r.status})`).join(" · ") : ""}`);
  if (fresh.length) { console.log(`🔴 صفوف إزاحتها = حجم الملف ومش في known-failures.csv: ${fresh.map((r) => "كود " + r.code).join(" · ")}`); process.exitCode = 1; }
}
// فحص: كل صف لازم يعرّف وثيقته. كود بوثيقتين لازم صفّين باسم وثيقة، مش صف اسمه رقم الكود.
// المفتاح الحقيقي (code · document) — والـdoc اللي فيه رقم الكود بس معناه «الوثيقة مش معروفة».
{
  const parseLine = (line) => parseCsvLine(line);
  const known = new Set();
  try {
    const lines = fs.readFileSync(path.join(ROOT, "docs/known-failures.csv"), "utf8").replace(/^\uFEFF/, "").split("\n").filter((l) => l.trim() && !l.startsWith("#"));
    const head = parseLine(lines[0]).map((h) => h.trim());
    for (const l of lines.slice(1)) {
      const cells = parseLine(l);
      const o = {};
      head.forEach((h, i) => { o[h] = (cells[i] ?? "").trim(); });
      if (o.item !== "document_unnamed") continue;
      const m = /(\d+)/.exec(o.chapter || "");
      if (m) known.add(m[1]);
    }
  } catch { /* مفيش قايمة: كل صف بلا اسم وثيقة بيفشل */ }
  const bad = [];
  for (const line of fs.readFileSync(path.join(ROOT, "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split("\n").slice(1)) {
    if (!line.trim() || line.startsWith("#")) continue;
    const c = parseLine(line);
    const code = (c[0] || "").trim();
    if (!/^\d+$/.test(code)) continue;
    const doc = (c[1] || "").trim();
    const letters = doc.replace(/[\d\s*_\-–—.,()]/g, "");
    if (!letters) bad.push({ code, doc: doc.slice(0, 20) });
  }
  const fresh = bad.filter((b) => !known.has(b.code));
  console.log(`فحص اسم الوثيقة: ${bad.length} صف بدون اسم وثيقة (معروف ${bad.length - fresh.length} · جديد ${fresh.length})${bad.length ? " — " + bad.map((b) => `كود ${b.code}`).join(" · ") : ""}`);
  if (fresh.length) { console.log(`🔴 صفوف بلا اسم وثيقة ومش في known-failures.csv: ${fresh.map((b) => "كود " + b.code).join(" · ")}`); process.exitCode = 1; }
}
// فحص الإسناد الخارجي: citation_only مسموحة، بس بشروط صارمة.
// لينك رسمي + تاريخ تحقق + مفيش أي بيانات موضع (offset/anchor/page) — الإسناد بس، مش نقل متن.
{
  const lines = fs.readFileSync(path.join(ROOT, "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split("\n").filter((l) => l.trim());
  const head = parseCsvLine(lines[0]).map((h) => h.trim());
  const ci = Object.fromEntries(head.map((h, i) => [h, i]));
  const cit = [];
  const bad = [];
  for (const line of lines.slice(1)) {
    const c = parseCsvLine(line);
    const status = (c[ci.status] ?? "").trim();
    if (status !== "citation_only") continue;
    const code = (c[ci.code] ?? "").trim();
    const doc = (c[ci.doc] ?? "").trim();
    const source = (c[ci.source] ?? "").trim();
    const evidence = (c[ci.evidence] ?? "").trim();
    const positional = ["offset", "anchor_from", "anchor_to", "page", "num_pos"]
      .map((k) => [(c[ci[k]] ?? "").trim(), k])
      .filter(([v]) => v && /\d/.test(v));
    cit.push({ code, doc });
    if (!/^https?:\/\//.test(source)) bad.push(`كود ${code}: citation_only بلا لينك رسمي`);
    if (!/\d{4}-\d{2}-\d{2}/.test(evidence)) bad.push(`كود ${code}: citation_only بلا تاريخ تحقق (YYYY-MM-DD)`);
    if (!doc.replace(/[\d\s*_\-–—.,()]/g, "")) bad.push(`كود ${code}: citation_only واسم الوثيقة رقم كود بس`);
    if (positional.length) bad.push(`كود ${code}: citation_only بيحمل بيانات موضع (${positional.map(([, k]) => k).join(" · ")}) — الإسناد بس`);
  }
  console.log(`إسناد خارجي (citation_only): ${cit.length} صف${bad.length ? ` · 🔴 ${bad.length} مخالف` : ""}`);
  for (const b of bad) console.log("  ✗ " + b);
  if (bad.length) process.exitCode = 1;
}
const skippedBefore = st.skipNoCode + st.skipCodeNoPage + st.skipLetterPage;
const opTotal = offsetParse.ok + offsetParse.bare_zero + offsetParse.formula + offsetParse.refusal + offsetParse.empty + offsetParse.piecewise + offsetParse.other;
console.log(`تعرّض التصنيف: بدليل ترقيم ${st.matchedCertain} · مخمّن ${st.matchedGuessed} (منهم على كود بصف واحد ${st.guessedSingleRow} — التخمين مش مؤثر · على كود بأكتر من صف ${st.guessedMultiRow} — التخمين هو اللي اختار الصف)`);
console.log(`scheme: العمود يطابق اسم الباب في ${schemeStat.agree} صف · يختلف في ${schemeStat.disagree} · واسم الباب هو اللي بيصنّف (العمود للتوثيق)`);
console.log(`offset_parse: ok ${offsetParse.ok} · bare_zero ${offsetParse.bare_zero} · formula ${offsetParse.formula} · refusal ${offsetParse.refusal} · empty ${offsetParse.empty} · piecewise ${offsetParse.piecewise} · other ${offsetParse.other} — المجموع ${opTotal}`);
console.log(`متخطاة قبل الفحص: ${skippedBefore} من ${st.seen} بطاقة (${Math.round((skippedBefore / (st.seen || 1)) * 100)}٪) — بلا كود ${st.skipNoCode} · كود بلا صفحة ${st.skipCodeNoPage} · صفحة بادئتها حرف/كلمة مش رقم ${st.skipLetterPage}`);
if (opTotal !== offsetRows.n) console.log(`🔴 المقام مش مطابق: المصنّف ${opTotal} والصفوف المقروءة ${offsetRows.n}`);
if (EXPLAIN.length) {
  console.log(`--explain ${EXPLAIN.join(",")}: ${st.explain.length} بطاقة`);
  for (const line of st.explain) console.log("   " + line);
}
if (st.noRangeEx.length) {
  console.log("صيغة بلا صف مطابق (١٠ أمثلة):");
  for (const line of st.noRangeEx) console.log("   " + line);
}
if (st.none.length) console.log(`صفر مدى (١٠): ${st.none.slice(0, 10).join(" · ")}`);
if (st.two.length) console.log(`تداخل — صفوف متناقضة (١٠): ${st.two.slice(0, 10).join(" · ")}`);
// كود الإزاحة لازم ASCII: كود بأرقام عربية بيكسر أي join بالكود، والصف بيبقى موجود وبيتعدّ غايب.
{
  const fs = await import("node:fs");
  const raw = fs.readFileSync(new URL("../docs/page-offsets.csv", import.meta.url), "utf8").split("\n");
  const arabic = [];
  for (const line of raw) {
    const code = (parseCsvLine(line)[0] || "").replace(/^"|"$/g, "").trim();
    if (!code || code.startsWith("#") || code === "code") continue;
    if (/[\u0660-\u0669]/.test(code)) arabic.push(code);
  }
  if (arabic.length) {
    console.log(`🔴 كود بأرقام عربية في page-offsets.csv: ${arabic.length} صف (${arabic.slice(0, 10).join(" · ")}) — لازم ASCII.`);
    process.exitCode = 1;
  } else {
    console.log("كود الإزاحة: ASCII في كل الصفوف.");
  }
}
// تداخل: المفتاح (code · رقم الصفحة) بيشاور على أكتر من صف. القايمة المعروفة في docs/range-overlaps.csv:
// عيلة معروفة بعدد، والجديد أو الزيادة بيفشلوا. العدد بيطبع كل بناء.
{
  const byCode = {};
  for (const t of st.two) { const m = /كود (\d+)/.exec(t); const k = m ? m[1] : "?"; byCode[k] = (byCode[k] || 0) + 1; }
  const REG = path.join(ROOT, "docs/range-overlaps.csv");
  const known = new Map();
  try {
    const lines = fs.readFileSync(REG, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
    for (const l of lines.slice(1)) {
      const cells = parseCsvLine(l);
      const code = (cells[0] || "").trim();
      if (code) known.set(code, { cards: Number(cells[1]) || 0, reason: (cells[2] || "").trim(), date: (cells[3] || "").trim() });
    }
  } catch { /* مفيش قايمة: كل تداخل جديد */ }
  const fresh = Object.entries(byCode).filter(([c, n]) => !known.has(c) || n > known.get(c).cards);
  const stale = [...known.keys()].filter((c) => !byCode[c]);
  const total = st.two.length;
  const knownTotal = Object.keys(byCode).filter((c) => known.has(c)).reduce((a, c) => a + byCode[c], 0);
  console.log(`تداخل معروف: ${total} بطاقة (معروف ${knownTotal} · جديد ${fresh.reduce((a, [, n]) => a + n, 0)}) — ${path.relative(ROOT, REG)}`);
  if (fresh.length) console.log(`🔴 تداخل جديد: ${fresh.map(([c, n]) => `كود ${c}=${n}`).join(" · ")} — المفتاح (كود · صفحة) بيشاور على أكتر من صف`);
  if (stale.length) console.log(`📌 أكواد في القايمة مابقاش عندها تداخل: ${stale.join(" · ")}`);
  st.overlapNew = fresh.reduce((a, [, n]) => a + n, 0);
}
// خط أساس للحالات المعروفة بعدد: الرقم بيطبع كل بناء، والزيادة بس هي اللي بتفشل.
{
  const BASE = path.join(ROOT, "docs/range-baseline.csv");
  const base = new Map();
  try {
    const lines = fs.readFileSync(BASE, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
    for (const l of lines.slice(1)) {
      const cells = parseCsvLine(l);
      if ((cells[0] || "").trim()) base.set(cells[0].trim(), Number(cells[1]) || 0);
    }
  } catch { /* مفيش خط أساس: أي حالة جديدة بتفشل */ }
  const cap = base.get("outside_range") ?? 0;
  const over = Math.max(0, st.none.length - cap);
  console.log(`بره المدى المقيس: ${st.none.length} · خط الأساس ${cap} · جديد ${over} — ${path.relative(ROOT, BASE)}`);
  st.outsideNew = over;
}
// صفين بنفس (doc · scheme · section · file · part_kind): مدى صفحتين مطبوعتين بيتداخلوا بإزاحتين مختلفتين = FAIL.
// نفس الإزاحة على نفس المدى = WARN بالعدد. المفتاح بيشيل page_from/page_to عشان التكرار يبقى مستحيل بالبناء،
// والمقارنة بالمدى المطبوع (page_from/page_to) مش باسم القسم — أي مميّز اسمي بيكسر عند أول قسم بيعبر الحد.
{
  const OFF = path.join(ROOT, "docs/page-offsets.csv");
  const lines = fs.readFileSync(OFF, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const hdr = parseCsvLine(lines[0]).map((c) => c.replace(/^"|"$/g, "").trim());
  const pick = (n, fb) => { const k = hdr.indexOf(n); return k >= 0 ? k : fb; };
  const IC = pick("code", 0), IS = pick("scheme", 17), IH = pick("chapter", 2), IO = pick("offset", 3),
        IF = pick("file", 11), IP = pick("part_kind", 15), IA = pick("page_from", -1), IB = pick("page_to", -1),
        IROLE = pick("role", -1);
  if (IA < 0 || IB < 0) {
    console.log("🔴 الحاكم مافيهوش عمودي page_from/page_to — فحص تداخل المدى مش مقيس.");
    st.dupClash = 1;
  } else {
    // الحد بيتكتب بصيغة الوثيقة نفسها: «6-1» أو «II.5» أو «374». البادئة جزء من الهوية،
    // فالمقارنة بتحصل جوّه نفس البادئة بس — «6-14» مش «14».
    const parseEdge = (v) => {
      const m = /^(.*?)(\d+)$/.exec((v || "").trim());
      return m ? { pre: m[1].replace(/\s+/g, ""), n: +m[2] } : null;
    };
    const groups = new Map();
    let ranged = 0, noRange = 0, badPrefix = 0, docRows = 0;
    for (const l of lines.slice(1)) {
      if (l.startsWith("#")) continue;
      const c = parseCsvLine(l);
      const code = (c[IC] || "").trim();
      if (!code) continue;
      // صف فصل بلا مدى توثيق مش صف قياس — مش بيتحسب في NOT_MEASURED.
      if (IROLE >= 0 && (c[IROLE] || "").trim() === "documentation") { docRows++; continue; }
      const a = (c[IA] || "").trim(), b = (c[IB] || "").trim();
      const pa = parseEdge(a), pb = parseEdge(b);
      if (!pa || !pb) { noRange++; continue; }
      if (pa.pre !== pb.pre || pa.n > pb.n) { badPrefix++; continue; }
      ranged++;
      const key = [code, (c[IS] || "").trim(), (c[IH] || "").trim(), (c[IF] || "").trim(), (c[IP] || "").trim()].join(" · ");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ pre: pa.pre, a: pa.n, b: pb.n, off: (c[IO] || "").trim(), raw: `${a}–${b}` });
    }
    const clash = [], same = [];
    for (const [key, rs] of groups) {
      for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
        const x = rs[i], y = rs[j];
        if (x.pre === y.pre && Math.max(x.a, y.a) <= Math.min(x.b, y.b)) {
          if (x.off !== y.off) clash.push(`${key} = ${x.off} [${x.raw}] / ${y.off} [${y.raw}]`);
          else same.push(key);
        }
      }
    }
    st.rangedRows = ranged; st.noRangeRows = noRange; st.badPrefixRows = badPrefix;
    console.log(`مدى مطبوع في الحاكم: ${ranged} صف · بلا مدى مطبوع (متخطّى في الفحص): ${noRange} صف · صفوف توثيق مستثناة: ${docRows} · حد بادئته مش مطابقة لآخره: ${badPrefix}`);
    if (same.length) console.log(`⚠️ نفس الإزاحة على مدى متداخل: ${same.length} زوج (مش خطأ) — ${same.slice(0, 3).join(" · ")}`);
    if (clash.length) console.log(`🔴 مدى متداخل بإزاحتين مختلفتين: ${clash.length} — ${clash.slice(0, 5).join(" · ")}`);
    else console.log("المدى المطبوع: مفيش مدى متداخل بإزاحتين مختلفتين.");
    st.dupClash = clash.length;
  }
}
// النتيجة لازم تفرّق المقيس من اللي ماتقاسش: صفوف بلا مدى مطبوع مش «عدّت»، هي NOT_MEASURED.
{
  // بوابة المراسي: المرساة الواحدة «ص Y = PDF X» بتدي إزاحة X−Y.
  // صف مراسيه بتختلف مع بعضها أو مع الإزاحة المكتوبة = صف بيثبت عكس اللي بيقول. ومحتاجةش تفتح ملف.
  const anchorBad = [];
  {
    const lines = fs.readFileSync(path.join(ROOT, "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
    const hdr = parseCsvLine(lines[0]).map((x) => x.trim());
    const iCode = hdr.indexOf("code"), iOff = hdr.indexOf("offset"), iPts = hdr.indexOf("points_measured"), iEv = hdr.indexOf("evidence");
    for (const l of lines.slice(1)) {
      const c = parseCsvLine(l);
      if (!(c[iCode] || "").trim()) continue;
      const txt = AR(((iPts >= 0 ? c[iPts] : "") || "") + " " + ((iEv >= 0 ? c[iEv] : "") || ""));
      const pairs = [...txt.matchAll(/ص\s*(\d+)\s*=\s*PDF\s*(\d+)/g)].map((m) => +m[2] - +m[1]);
      if (!pairs.length) continue;
      const uniq = [...new Set(pairs)];
      // إزاحة متغيرة معلنة: مراسي مختلفة مش تناقض — الصف بيقول إن الإزاحة مش ثابتة.
      const noteTxt = AR(((hdr.indexOf("note") >= 0 ? c[hdr.indexOf("note")] : "") || "") + " " + ((iEv >= 0 ? c[iEv] : "") || ""));
      if (/مش ثابتة|غير ثابتة|متغيرة|متغيّر|متغير|غير مقيس/.test(noteTxt)) continue;
      const declTxt = AR((c[iOff] || "")).replace(/[^\d+-]/g, "");
      const decl = declTxt === "" || declTxt === "-" ? null : parseInt(declTxt, 10);
      if (uniq.length > 1) anchorBad.push(`كود ${c[iCode].trim()}: المراسي بتدي ${uniq.join(" و")}`);
      else if (decl !== null && uniq[0] !== decl) anchorBad.push(`كود ${c[iCode].trim()}: المرساة بتدي ${uniq[0]} والمكتوب ${decl}`);
    }
    console.log(`بوابة المراسي: ${anchorBad.length} صف بيثبت عكس اللي بيقول${anchorBad.length ? " — " + anchorBad.slice(0, 8).join(" · ") : ""}`);
  }

  let fails = st.outsideNew || st.overlapNew || st.dupClash || st.unclear.length || unreadableOff.length || unknownScheme.length || st.keyMismatch.length || anchorBad.length;
  const measured = st.rangedRows || 0, skipped = st.noRangeRows || 0;
  const recon = [
    ["داخل مدى مقيس", st.ok],
    ["وثيقة من صفحة واحدة (single_page)", st.singlePage],
    ["صفحة رقمية رومانية (مقدمة)", st.romanPage || 0],
    // كل continue لازم يكون له خانة: البطاقات اللي اتقاست على نسخة تانية (بصمة مختلفة)
    // كانت بتخرج من التوزيع وتسيب فرق صامت (22 بطاقة بعد توسيع مدى الصفوف).
    ["إزاحة مقيسة على نسخة تانية (other_copy)", st.otherCopy || 0],
    ["بره المدى المقيس وجوّه الوثيقة", st.none.length],
    ["وثيقة مقاسة جزئيًا (partial_document_measured)", (st.partial || []).length],
    ["متحقق بالبارامتر بلا صفحة (parameter_verified_no_page)", st.paramVerified || 0],
    ["قسم اتكتب كصفحة (section_as_page)", st.sectionAsPage.length],
    ["رقم باب اتكتب كصفحة (chapter_number_as_page)", st.chapterAsPage.length],
    ["صفحة فهرس اتستشهد بيها (cited_index_page)", st.citedIndex || 0],
    ["صفحة مطبوعة مكررة — مطابقة مش حاسمة (duplicate_printed_page)", st.dupPrinted || 0],
    ["مرجع غامض — أكتر من صفحة بره القوس (ambiguous_ref)", st.ambiguousRef || 0],
    // التفاصيل: مين البطاقات اللي الرقم فيها رقم باب
    ["بره الوثيقة", st.outsideDoc.length],
    ["مطابقة لأكتر من صف", st.two.length],
    ["صيغة مرجع مش مفهومة", st.unclear.length],
    ["كود بلا إزاحة رقمية", st.skipNoNumeric],
    ["صيغة البطاقة مالهاش صف مطابق", st.skipNoRange],
    ["صف موجود بصيغة غير موثّقة", st.schemeUnverified],
    ["الملف مش موجود على القرص", st.skipNotAcquired],
    ["إزاحة بلا مدى معروف", st.skipRangeUnknown],
    ["مرجع «المدى المطبوع» مش مقروء", st.skipPrinted],
  ];
  const reconSum = recon.reduce((a, [, v]) => a + v, 0);
  const outsideDenom = st.cards - (reconSum - (st.paramVerified || 0));
  console.log(`تسوية الخانات: مجموعها ${reconSum} (منهم ${st.paramVerified || 0} خارج المقام: بلا صفحة) · بطاقات بكود وصفحة ${st.cards} · فرق ${outsideDenom}${outsideDenom === 0 ? " (الخانات بتجمع)" : " (بطاقات بره الخانات — لازم تفسير)"}`);
  {
    // صفر نتيجة ≠ صفر غياب: القاعدة اللي اشتغلت على كل البطاقات ولقت صفر = VERIFIED_EMPTY،
    // والقاعدة اللي مفيش مدخل بيوصلها = UNTESTED.
    const rules = [
      ["cited_index_page", st.citedIndex || 0, INDEX_PAGES.size ? "VERIFIED_EMPTY" : "UNTESTED"],
      ["contents", st.citedIndexContents || 0, "UNTESTED"],
      ["ambiguous_ref", st.ambiguousRef || 0, ""],
      ["duplicate_printed_page", st.dupPrinted || 0, ""],
      ["partial_document_measured", (st.partial || []).length, ""],
      ["parameter_verified_no_page", st.paramVerified || 0, ""],
      ["known_corrections", KNOWN_CORRECTIONS.length, ""],
      ["known_key_conflicts", 1, ""],
    ];
    console.log(`صفحات الفهرس: قرأت ${INDEX_STATS.rows} صف · NONE=${INDEX_STATS.none} · أنواع: ${Object.entries(INDEX_STATS.kinds).map(([k, v]) => k + "=" + v).join(" · ")}`);
    console.log(`حالة كل قاعدة: ${rules.map(([k, v, z]) => `${k}=${v}${v === 0 ? " " + (z || "UNTESTED") : ""}`).join(" · ")}`);
  }
  if (TEXT_FOUND_LATER.size) console.log(`  · وثائق كانت «بلا نص» واتلقت بعدين: ${[...TEXT_FOUND_LATER.entries()].map(([k, v]) => `${k} — ${v}`).join(" · ")}`);
  console.log(`توزيع ${st.cards} بطاقة بكود وصفحة: ${recon.map(([k, v]) => `${k} ${v}`).join(" · ")}`);
  if ((st.mixed || []).length) console.log(`mixed_pagination: ${st.mixed.length} بطاقة في كود ${[...MIXED_PAGINATION].join(",")} — الوثيقة بترقيمين (مطبوع و PDF) والمدى متداخل فالرقم لوحده مش بيثبت النظام · تحذير مش عيب · أمثلة: ${st.mixed.slice(0, 4).join(" · ")}`);
  const reconInDenom = reconSum - (st.paramVerified || 0);
  if (reconInDenom !== st.cards) { fails += 1; console.log(`FAIL التوزيع: ${reconInDenom} ≠ ${st.cards} — خانة ناقصة أو مكرّرة`); }
  {
    const sh = Object.entries(st.printedShapes).sort((a, b) => b[1] - a[1]);
    const top = sh.slice(0, 5), cov = top.reduce((a, [, v]) => a + v, 0);
    console.log(`أشكال المرجع غير المقروء (${st.skipPrinted}): ${sh.map(([k, v]) => `${k} ${v}`).join(" · ")}`);
    console.log(`  أعلى ٥ أشكال بتغطي ${cov} من ${st.skipPrinted} — أمثلة: ${st.printedEx.join(" · ")}`);
  }
  {
    const nb = Object.entries(st.noneByCode).sort((a, b) => b[1] - a[1]);
    console.log(`section_as_page: ${st.sectionAsPage.length} بطاقة في ${Object.keys(st.sectionAsPageByCode).length} كود — ${Object.entries(st.sectionAsPageByCode).map(([k, v]) => k + "=" + v).join(" · ")}`);
  console.log(`  · بطاقات section_as_page: ${st.sectionAsPage.join(" · ")}`);
  console.log(`chapter_number_as_page: ${st.chapterAsPage.length} بطاقة — ${Object.entries(st.chapterAsPageByCode).map(([k, v]) => k + "=" + v).join(" · ")}`);
  console.log(`  · البطاقات: ${st.chapterAsPage.join(" · ")}`);
  console.log(`بره المدى بالكود (${nb.reduce((a, [, v]) => a + v, 0)} بطاقة في ${nb.length} كود): ${nb.slice(0, 12).map(([k, v]) => `${k}=${v}`).join(" · ")}`);
  }
  if (st.none.length) fs.writeFileSync(path.join(ROOT, "docs/outside-range.csv"), "\uFEFF" + "card_ref\n" + st.none.join("\n") + "\n");
  if (st.noPageList) fs.writeFileSync(path.join(ROOT, "docs/cards-code-no-page.csv"), "\uFEFF" + "card_id,code,source_ref\n" + st.noPageList.join("\n") + "\n");
  const resid = st.seen - (st.cards + skippedBefore + (st.bySection || 0) + (st.missingDoc || 0));
  // الباقي بيتسمّى: البطاقة اللي بتقع من العدّ لازم تظهر بسببها، مش في خانة «غير مصنّف».
  const residLabel = resid === (st.paramVerified || 0) ? `متحقق بالبارامتر بلا صفحة ${st.paramVerified}` : `غير مصنّف ${resid}`;
  const sumKnown = st.cards + skippedBefore + (st.bySection || 0) + (st.missingDoc || 0);
  console.log(`كل البطاقات ${st.seen} = ${st.cards} مقاسة + ${skippedBefore} متخطاة قبل الفحص (بلا كود ${st.skipNoCode} · كود بلا صفحة ${st.skipCodeNoPage} · صفحة بادئتها حرف/كلمة ${st.skipLetterPage}) + قسم من خريطة القياس ${st.bySection || 0} + missing_document ${st.missingDoc || 0} + ${residLabel}`);
  // مفتاح الفصل ميتكررش في نفس الكود: صفين لنفس الفصل = بطاقة بتطابق الاتنين.
  {
    const gv = fs.readFileSync(path.join(ROOT, "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
    const gh = parseCsvLine(gv[0]);
    const gi = { sha: gh.indexOf("file_sha256"), code: gh.indexOf("code"), ch: gh.indexOf("chapter"), key: gh.indexOf("key"), pf: gh.indexOf("page_from"), pt: gh.indexOf("page_to") };
    const seen = new Map();
    for (const l of gv.slice(1)) {
      const c = parseCsvLine(l);
      const code = (c[gi.code] || "").trim();
      const ch = (c[gi.ch] || "").trim();
      const chNoCode = ch.replace(new RegExp("(^|\\D)" + code + "(?=\\D|$)", "g"), "$1 ");
      const kkCol = gi.key >= 0 ? (c[gi.key] || "").trim() : "";
      const m = kkCol ? [null, kkCol] : /(\d+(?:\.\d+)*[A-Za-z]?)/.exec(chNoCode);
      if (!m) continue;            // صف بلا رقم فصل (زي «متسلسل» أو «متن») مش داخل الفحص ده
      const k = m[1];
      if (!code) continue;
      // المفتاح فريد جوّه (الكود · المفتاح · البصمة): نسختين من نفس الوثيقة بإزاحتين مش تكرار.
      const kk = code + "|" + k + "|" + (gi.sha >= 0 ? (c[gi.sha] || "").trim() : "");
      const nm = (x) => { const m = String(x || "").match(/(\d+)/g); return m ? +m[m.length - 1] : null; };
      const pfv = nm(c[gi.pf]), ptv = nm(c[gi.pt]);
      if (!seen.has(kk)) seen.set(kk, []);
      seen.get(kk).push({ ch: ch || "(فاضي)", pf: pfv, pt: ptv });
    }
    // تعارضات مسجّلة من المكتبة نفسها (صفّين لنفس المفتاح بإزاحتين) — بتتسجّل مش بتتحل هنا
    const KNOWN_KEY_CONFLICTS = new Map([["315|C", "المكتبة نفسها فيها صفّين لمفتاح C بإزاحتين +131 و+130 (file-ranges-2026-12-08-42081ed3)"]]);
    // مفتاح مقسوم على أكتر من صف مسموح لو الحدود مش متداخلة (تقسيم بحدود الوثيقة).
    // التكرار الحقيقي = صفّين لنفس المفتاح ومداهما بيتقاطع.
    const overlap = (a, b) => a.pf !== null && a.pt !== null && b.pf !== null && b.pt !== null && a.pf <= b.pt && b.pf <= a.pt;
    const dups = [...seen.entries()].filter(([kk, v]) => {
      if (v.length < 2 || KNOWN_KEY_CONFLICTS.has(kk)) return false;
      for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) if (overlap(v[i], v[j])) return true;
      return false;
    });
    for (const [kk, v] of seen.entries()) if (v.length > 1 && !dups.some(([k2]) => k2 === kk)) console.log(`  · مفتاح مقسوم: كود ${kk.split("|")[0]} مفتاح ${kk.split("|")[1]} على ${v.length} صفوف بحدود غير متداخلة`);
    for (const [kk, why] of KNOWN_KEY_CONFLICTS) if (seen.has(kk)) console.log(`  · تعارض مفتاح مسجّل: كود ${kk.split("|")[0]} مفتاح ${kk.split("|")[1]} — ${why}`);
    if (dups.length) {
      fails += 1;
      console.log(`FAIL تكرار مفتاح الفصل: ${dups.length} مفتاح — ${dups.slice(0, 8).map(([kk, v]) => `كود ${kk.split("|")[0]} فصل ${kk.split("|")[1]} (${v.length} صفوف: ${v.map((x) => String(x.ch || "").slice(0, 22)).join(" || ")})`).join(" · ")}`);
    } else console.log("OK مفتاح الفصل فريد في كل كود");
  }
// تفكيك «صيغة مالهاش صف مطابق»: مين محتاج مكتبة تقيس، ومين محتاج تصحيح بطاقة، ومين محتاج توسيع قارئ
{
  const d = st.noRangeDetail || [];
  if (d.length) {
    const byCode = new Map();
    for (const x of d) {
      if (!byCode.has(x.code)) byCode.set(x.code, { n: 0, measured: x.measured, sch: new Set() });
      const e = byCode.get(x.code); e.n++; e.sch.add(x.scheme);
    }
    const notM = [...byCode.entries()].filter(([, e]) => !e.measured);
    const yesM = [...byCode.entries()].filter(([, e]) => e.measured);
    console.log(`تفكيك ${d.length} «صيغة مالهاش صف مطابق» — ${byCode.size} كود:`);
    console.log(`  · كود مش مقيس خالص (محتاج مكتبة): ${notM.reduce((a, [, e]) => a + e.n, 0)} بطاقة في ${notM.length} كود`);
    console.log(`  · كود مقيس والصيغة مش مطابقة (محتاج توسيع قارئ/توحيد صيغة): ${yesM.reduce((a, [, e]) => a + e.n, 0)} بطاقة في ${yesM.length} كود`);
    const top = [...byCode.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 14);
    console.log(`  · أكبر الأكواد: ${top.map(([c, e]) => `${c}${e.measured ? "" : "(غير مقيس)"}=${e.n}[${[...e.sch].join("/")}]`).join(" · ")}`);
    const c305 = byCode.get("305");
    console.log(`  · 305: ${c305 ? `ظاهر بـ${c305.n} بطاقة [${[...c305.sch].join("/")}]` : "مش موجود في التفكيك — بطاقاته إما داخل المدى أو متخطاة لسبب تاني"}`);
  }
}
  // فحص «صفحة مش في وثيقتها»: البوابة كانت بتقرا page-offsets.csv بس، ومش بتفتح
  // عدد صفحات الوثيقة خالص — فكانت بتقول صفر وهي مش شايفة. القاعدة: عدد صفحات الكود
  // = مجموع صفحات كل أجزائه في المانيفست (كود 104 = 240+240+215)، مش أول صف.
  let overDoc = 0; const overDocList = []; let labelFmt = 0;
  try {
    const man = JSON.parse(fs.readFileSync(path.join(ROOT, "docs/library-manifest.json"), "utf8"));
    const total = new Map();
    for (const r of man.files || []) {
      const c = String(r.code || "").trim(); if (!c) continue;
      // لو الكود ليه سطر «إجمالي» صريح نستخدمه، وإلا بنجمع الأجزاء — عشان ميتعدّش مرتين.
      if (String(r.role || "") === "total") { total.set(c, Number(r.pages || 0)); continue; }
      total.set(c, (total.get(c) || 0) + Number(r.pages || 0));
    }
    const CODE_RX = /كود\s*([0-9]{1,3})(?![0-9])/;
    const PAGE_RX = /ص\s*([0-9]{1,4})/;
    for (const v of fs.readdirSync(path.join(ROOT, "content/encyclopedia")).filter((d) => /^v\d+$/.test(d)))
      for (const ch of fs.readdirSync(path.join(ROOT, "content/encyclopedia", v)).filter((d) => /^(ch\d+|apx\w+)$/.test(d))) {
        let doc; try { doc = JSON.parse(fs.readFileSync(path.join(ROOT, "content/encyclopedia", v, ch, "cards.json"), "utf8")); } catch (e) { continue; }
        for (const c of doc.cards || []) {
          const sr = String(c.source_ref || "");
          const mc = CODE_RX.exec(sr), mp = PAGE_RX.exec(sr);
          if (!mc || !mp) continue;
          const tot = total.get(mc[1]); if (!tot) continue;
          const after = sr.slice(mp.index + mp[0].length);
          if (/^-\d+\.\d+/.test(after)) { labelFmt++; continue; }
          if (Number(mp[1]) > tot) { overDoc++; if (overDocList.length < 8) overDocList.push(`${c.unit_id} · كود ${mc[1]} ص ${mp[1]} > ${tot}`); }
        }
      }
  } catch (e) { console.log(`⚠ فحص عدد صفحات الوثيقة مش مقروء: ${e.message}`); }
  console.log(`عدد صفحات الوثيقة (مجموع الأجزاء) · إحالة على صفحة أكبر من الوثيقة: ${overDoc} · تسمية مطبوعة مش صفحة: ${labelFmt}`);
  for (const l of overDocList) console.log(`  ✗ ${l}`);
  // بوابة بتفشل من غير ما تقول ليه = بوابة عمياء. الأربعة اللي بيحسبوا `fails`
  // بيتطبعوا بعددهم وأول ٥ صفوف، سواء فشلوا أو لأ.
  const why = [
    ["keyMismatch", st.keyMismatch],
    ["anchorBad", anchorBad],
    ["unreadableOff", unreadableOff],
    ["unknownScheme", unknownScheme],
  ];
  console.log("أسباب الفشل المحتملة (اللي بتجمّع fails):");
  for (const [name, list] of why) {
    console.log(`  ${name}: ${list.length}${list.length ? " — " + list.slice(0, 5).join(" · ") : ""}`);
  }
  emitCoverage({ gate: "offset-range", measured: measured, total: skipped + measured, status: fails ? "fail" : "ok", reason: `${skipped} صف بلا إزاحة مسجّلة — الحكم يخص الصفوف المقاسة` });
console.log(`RESULT: ${fails ? "FAIL" : "OK للشريحة المقاسة"} · مقاس ${measured} من ${skipped + measured} · ${skipped} صف بلا إزاحة مسجّلة (NOT_MEASURED)`
    + ` · مدى متداخل بإزاحتين: ${st.dupClash || 0} · بره المدى جديد: ${st.outsideNew || 0} · تداخل جديد: ${st.overlapNew || 0}`
    + ` · إحالة مسجّلة على صفحة مش في الوثيقة (جديدة): ${st.notInDocNew || 0}`
    + ` · صفحة أكبر من مجموع صفحات الوثيقة: ${overDoc} · تسمية مطبوعة: ${labelFmt}`);
  process.exit(fails ? 1 : 0);
}
console.log(`■ انتهى الفحص · ${new Date().toISOString()} · RESULT ${process.exitCode ? "FAIL" : "OK"}`);
  // الفشل لازم يقول سببه: العدّاد اللي بيفشل بصمت أسوأ من اللي بيقول OK.
  if (unreadableOff.length) console.log(`🔴 إزاحة مش مقروءة (${unreadableOff.length} صف): ${unreadableOff.slice(0, 6).join(" · ")}`);
  if (st.keyMismatch.length) console.log(`🔴 مفتاح مش مطابق (${st.keyMismatch.length} بطاقة): ${st.keyMismatch.slice(0, 4).join(" | ")}`);
