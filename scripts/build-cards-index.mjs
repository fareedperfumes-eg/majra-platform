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
 * المخرج: public/data/cards-index.json
 * الاستخدام: node scripts/build-cards-index.mjs [--check]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public/data/cards-index.json");
const AR = (s) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[–—]/g, "-");

/** قواعد الصفحة، مرتبة: أول قاعدة تطابق هي الحكم. */
const RULES = [
  { re: /^\d+$/, scheme: "book_page" },
  { re: /^(II|III|IV|VI?)[.-]\d+([.-]\d+)?$/i, scheme: "section_page" },
  { re: /^\d+-\d+$/, scheme: "section_page" },
  { re: /^\d+\.\d+-\d+$/, scheme: "section_page" },
  { re: /^\d+[A-Za-z\u0621-\u064A]-\d+$/, scheme: "appendix_page" },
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
  { re: /^\d{1,2}A[.-]?\d*$/i, reason: "compound-appendix-shape" },
  { re: /^\d+-\d+\.\d+$/, reason: "compound-three-part" },
  { re: /^\d+(\.\d+)?-\d+-\d+/, reason: "compound-multi-part" },
  { re: /^\d+\.\d+$/, reason: "decimal-not-a-page" },
  { re: /\(/, reason: "compound-with-parenthetical" },
];

const shapeOf = (t) => t.replace(/\d/g, "#").replace(/[A-Za-z\u0621-\u064A]+/g, "A");

function classify(ref) {
  const codeM = /كود\s*(\d+)/.exec(ref);
  const code = codeM ? codeM[1] : "";
  if (/فحص كود/.test(ref)) return { code, printed_page: "", page_scheme: "", parse_status: "malformed", unresolved_reason: /لا قيمة/.test(ref) ? "audit-note-no-page-value" : "audit-note-page-count" };
  if (/لا قيمة/.test(ref)) return { code, printed_page: "", page_scheme: "", parse_status: "malformed", unresolved_reason: "audit-note-no-page-value" };
  let tok = "";
  let m = /(?:^|[\s·])ص\s+([^\s·]+)/.exec(ref);
  if (m) tok = m[1];
  else {
    m = /ص\s*(\d[\d.–—-]*)/.exec(ref);
    if (m) tok = m[1];
  }
  if (!code) return { code: "", printed_page: tok, page_scheme: "", parse_status: "unresolved", unresolved_reason: "no-code" };
  if (!tok) return { code, printed_page: "", page_scheme: "", parse_status: "unresolved", unresolved_reason: /ص\s*\S/.test(ref) ? "page-token-glued" : "no-page-field" };
  for (const x of MALFORMED) if (x.re.test(tok)) return { code, printed_page: tok, page_scheme: "", parse_status: "malformed", unresolved_reason: x.reason };
  for (const x of COMPOUND) if (x.re.test(tok)) return { code, printed_page: tok, page_scheme: "", parse_status: "unresolved", unresolved_reason: x.reason };
  for (const x of RULES) if (x.re.test(tok)) return { code, printed_page: tok, page_scheme: x.scheme, parse_status: "parsed", unresolved_reason: "" };
  return { code, printed_page: tok, page_scheme: "", parse_status: "unresolved", unresolved_reason: `unrecognized-shape:${shapeOf(tok)}` };
}

const dirs = fs.existsSync(path.join(ROOT, "content/encyclopedia"))
  ? fs.readdirSync(path.join(ROOT, "content/encyclopedia")).sort()
  : [];
const cards = [];
for (const vol of dirs) {
  const vdir = path.join(ROOT, "content/encyclopedia", vol);
  if (!fs.statSync(vdir).isDirectory()) continue;
  for (const ch of fs.readdirSync(vdir).sort()) {
    const f = path.join(vdir, ch, "cards.json");
    if (!fs.existsSync(f)) continue;
    for (const c of JSON.parse(fs.readFileSync(f, "utf8")).cards || []) {
      const rawRef = String(c.source_ref || "");
      const ref = AR(rawRef);
      const rawTokM = /(?:^|[\s·])ص\s+([^\s·]+)/.exec(rawRef);
      const rawTok = rawTokM ? rawTokM[1] : "";
      const cls = classify(ref);
      cards.push({ card_id: c.unit_id, volume: vol, chapter: ch, source_ref: ref, printed_page_raw: rawTok, printed_page_kind: /^[A-Za-z\u0621-\u064A]+\s*-/.test(rawTok) ? "section" : "page", ...cls });
    }
  }
}

const count = (k, v) => cards.filter((c) => c[k] === v).length;
const byReason = {};
for (const c of cards) if (c.unresolved_reason) byReason[c.unresolved_reason] = (byReason[c.unresolved_reason] || 0) + 1;
const byScheme = {};
for (const c of cards) if (c.page_scheme) byScheme[c.page_scheme] = (byScheme[c.page_scheme] || 0) + 1;

const doc = {
  generated_from: "content/encyclopedia/*/*/cards.json",
  total: cards.length,
  parsed: count("parse_status", "parsed"),
  unresolved: count("parse_status", "unresolved"),
  malformed: count("parse_status", "malformed"),
  by_scheme: byScheme,
  by_reason: byReason,
  cards,
};
const body = JSON.stringify(doc, null, 1) + "\n";

if (process.argv.includes("--check")) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
  if (cur !== body) {
    console.log(`🔴 cards-index.json قديم: المولّد أنتج ${body.length} بايت والمخزّن ${cur.length}. شغّل node scripts/build-cards-index.mjs.`);
    process.exit(1);
  }
  console.log(`cards-index.json محدّث: ${doc.total} بطاقة (${doc.parsed} parsed · ${doc.unresolved} unresolved · ${doc.malformed} malformed).`);
  process.exit(0);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, body);
console.log(`فهرس البطاقات: ${doc.total} بطاقة · parsed ${doc.parsed} · unresolved ${doc.unresolved} · malformed ${doc.malformed}`);
console.log(`بالصيغة: ${JSON.stringify(byScheme)}`);
console.log(`بالسبب: ${JSON.stringify(byReason)}`);
const bad = cards.filter((c) => c.parse_status === "malformed");
if (bad.length) console.log(`malformed (${bad.length}): ${bad.map((c) => `${c.card_id}=${c.printed_page}`).join(" · ")}`);
