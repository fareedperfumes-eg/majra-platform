#!/usr/bin/env node
// تأكيد الإزاحة من الفوليو المطبوع على الصفحة نفسها.
// الفوليو بيتقرا من آخر ٣ سطور (تذييل) وأول سطرين (ترويسة) — مش من أي رقم في الصفحة.
// صفحة محتويات أو فهرس بتسرد كل أرقام الصفحات، فأي بحث عن رقم بيلاقيه فيها: بتتستبعد وبتتسجل «صفحة الأداة غلط»،
// مش عيب بطاقة. المطابق → footer_confirmed / header_confirmed. غير المطابق → قايمة مراجعة، ومش بيتصلح آليًا.
//
// الاستخدام:
//   node scripts/verify-offsets.mjs                        # يقرا الـPDF المحلي بـpdftotext (أول/وسط/آخر/عشوائي)
//   node scripts/verify-offsets.mjs --footer-file FILE.csv  # ملف المكتبة: code · pdf_page · footer_text
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const DIRS = [path.join(ROOT, ".."), "/downloads"];
const argv = process.argv.slice(2);
const argOf = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const FOOTER_FILE = argOf("--footer-file");
const LIMIT = Number(argOf("--limit") || 0);

const parse = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === '"') { q = !q; continue; } if (ch === "," && !q) { o.push(c); c = ""; continue; } c += ch; } o.push(c); return o; };
const raw = fs.readFileSync(path.join(ROOT, "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
const H = parse(raw[0]).map((h) => h.trim());
const I = Object.fromEntries(H.map((h, i) => [h, i]));
const rows = raw.slice(1).map(parse);

const files = new Map();
for (const d of DIRS) { try { for (const f of fs.readdirSync(d)) if (/\.pdf$/i.test(f)) { const m = /^(\d+)[-_]/.exec(f); if (m && !files.has(m[1])) files.set(m[1], path.join(d, f)); } } catch {} }

// ---- قراءة الفوليو ----------------------------------------------------------
const AR_D = (v) => String(v || "").replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
const TOC = /(table\s+of\s+contents|\bcontents\b|\bindex\b)/i;
const digitDensity = (t) => (AR_D(t).match(/\d/g) || []).length;

/** يرجّع {bad} لو الصفحة مش صالحة للاختيار الآلي، وإلا {footer, header}. */
function zonesOf(text) {
  const lines = String(text || "").split("\n").map((s) => s.trim()).filter(Boolean);
  if (!lines.length) return { bad: "empty" };
  if (TOC.test(text)) return { bad: "contents_or_index" };
  if (digitDensity(text) > 8) return { bad: "digit_density" };
  return { footer: lines.slice(-3).join(" | "), header: lines.slice(0, 2).join(" | ") };
}

/** الفوليو من نص: «٢٠/٢» = صفحة ٢٠ من الجزء ٢ (الرقم قبل الشرطة المائلة)، وإلا آخر رقم. */
function folioOf(zone) {
  // الفوليو لازم يكون سطر لوحده (أو «N/جزء» أو «ص N»). رقم وسط نص مش فوليو — ده اللي بيخلي المحتويات تعدّي.
  const lines = String(zone || "").split(/\s*\|\s*/).map((x) => AR_D(x).trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0 && i >= lines.length - 3; i--) {
    const t = lines[i].replace(/^[صصفحة\s.]+/i, "").trim();
    const slash = /^(\d+)\s*\/\s*\d+$/.exec(t);
    if (slash) return +slash[1];
    if (/^\d+$/.test(t)) return +t;
    const dash = /^(\d+)\s*-\s*(\d+)$/.exec(t);
    if (dash) return +dash[2];
  }
  return null;
}

const textOf = (file, page) => {
  try { return execFileSync("pdftotext", ["-f", String(page), "-l", String(page), file, "-"], { encoding: "utf8", maxBuffer: 8 << 20 }); } catch { return ""; }
};

// ---- الفحص ------------------------------------------------------------------
const num = (v) => { const m = /\d+/.exec(AR_D(v || "")); return m ? +m[0] : null; };
const out = [], review = [], toolWrong = [];
let checked = 0, confirmed = 0, mismatched = 0, nofile = 0, skipped = 0, noRow = 0;

const govRows = rows.map((r) => ({ code: (r[I.code] || "").trim(), ch: r[I.chapter] || "", a: num(r[I.page_from]), b: num(r[I.page_to]), off: num(r[I.offset]), pf: r[I.page_from], pt: r[I.page_to] })).filter((r) => r.code && r.off !== null);

if (FOOTER_FILE) {
  // ملف المكتبة: كل صف صفحة اتفحصت. نقارن الفوليو المتوقع من الحاكم بالفوليو اللي في الملف.
  const lines = fs.readFileSync(FOOTER_FILE, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  const h = parse(lines[0]).map((x) => x.trim());
  const iC = h.indexOf("code"), iP = h.indexOf("pdf_page"), iT = h.indexOf("footer_text");
  const per = new Map();
  for (const l of lines.slice(1)) {
    const c = parse(l);
    const code = (c[iC] || "").trim(), page = num(c[iP]), text = c[iT] || "";
    if (!code || page === null) continue;
    const cand = govRows.filter((g) => g.code === code && g.a !== null && g.b !== null && page >= g.a + g.off && page <= g.b + g.off);
    if (!cand.length) { noRow++; continue; }
    const got = folioOf(text);
    const ok = cand.some((g) => page - g.off === got);
    if (!per.has(code)) per.set(code, { code, ch: cand[0].ch, pf: cand[0].pf, pt: cand[0].pt, off: cand[0].off, ok: 0, n: 0 });
    const p0 = per.get(code);
    p0.n++; if (ok) p0.ok++;
    if (!ok) review.push(`${code} · PDF ${page} · متوقع ص${page - cand[0].off} · الفوليو المقروء ${got === null ? "—" : got} · «${String(text).slice(0, 50)}»`);
  }
  for (const p of per.values()) {
    checked++;
    if (p.ok === p.n) { confirmed++; out.push([p.code, p.ch, p.pf, p.pt, String(p.off), `${p.ok}/${p.n}`, "footer_confirmed", "ملف المكتبة"]); }
    else { mismatched++; out.push([p.code, p.ch, p.pf, p.pt, String(p.off), `${p.ok}/${p.n}`, "review", "ملف المكتبة"]); }
  }
} else {
  for (const r of rows) {
    const code = (r[I.code] || "").trim(), off = num(r[I.offset]);
    const a = num(r[I.page_from]), b = num(r[I.page_to]);
    if (!code || off === null || a === null || b === null) { skipped++; continue; }
    if (LIMIT && checked >= LIMIT) break;
    const file = files.get(code);
    if (!file) { nofile++; continue; }
    const pdfA = a + off, pdfB = b + off;
    if (!(pdfB > 0)) { skipped++; continue; }
    // أول · وسط · آخر · وصفحة عشوائية جوه المدى — الاختيار الآلي بيلاقي أول مطابقة، فالعشوائية بتكشف المقدمة.
    const rnd = pdfA + Math.floor(Math.random() * Math.max(1, pdfB - pdfA + 1));
    const picks = [...new Set([pdfA, Math.round((pdfA + pdfB) / 2), pdfB, rnd])].filter((p) => p >= 1 && p <= pdfB);
    let okFooter = 0, okHeader = 0, tried = 0;
    const badPages = [];
    for (const p of picks) {
      const z = zonesOf(textOf(file, p));
      if (z.bad) { badPages.push(`${p}:${z.bad}`); continue; }
      tried++;
      const expected = p - off;
      const f = folioOf(z.footer), hh = folioOf(z.header);
      if (f === expected) okFooter++;
      else if (hh === expected) okHeader++;
      else review.push(`${code} · PDF ${p} · متوقع ص${expected} · تذييل «${z.footer.slice(0, 50)}» · ترويسة «${z.header.slice(0, 40)}»`);
    }
    if (badPages.length) toolWrong.push([code, r[I.chapter] || "", r[I.page_from], r[I.page_to], String(off), badPages.join(" "), "صفحة الأداة غلط"]);
    checked++;
    if (tried && okFooter + okHeader === tried) {
      confirmed++;
      out.push([code, r[I.chapter] || "", r[I.page_from], r[I.page_to], String(off), `${okFooter + okHeader}/${tried}`, okHeader ? "header_confirmed" : "footer_confirmed", okHeader ? "ترويسة" : "تذييل"]);
    } else if (tried) {
      mismatched++;
      out.push([code, r[I.chapter] || "", r[I.page_from], r[I.page_to], String(off), `${okFooter + okHeader}/${tried}`, "review", okHeader ? "ترويسة" : "تذييل"]);
    }
  }
}

const fOut = path.join(ROOT, "docs/offset-footer-verification.csv");
fs.writeFileSync(fOut, "\uFEFF" + ["code,chapter,page_from,page_to,offset,pages_ok,status,folio_location", ...out.map((r) => r.join(","))].join("\n") + "\n");
const fBad = path.join(ROOT, "docs/footer-tool-page-wrong.csv");
fs.writeFileSync(fBad, "\uFEFF" + ["code,chapter,page_from,page_to,offset,pages,status", ...toolWrong.map((r) => r.join(","))].join("\n") + "\n");
console.log(`صفوف اتفحصت: ${checked} · مؤكدة من الفوليو: ${confirmed} · محتاجة مراجعة: ${mismatched} · بلا ملف محلي: ${nofile} · بلا مدى: ${skipped} · صفحات بلا صف في الحاكم: ${noRow}`);
if (toolWrong.length) console.log(`صفحات اتستبعدت (محتويات/فهرس/كثافة أرقام) في ${toolWrong.length} صف — «صفحة الأداة غلط»، مش عيب بطاقة.`);
if (review.length) { console.log("قايمة مراجعة (مش بتتصلح آليًا):"); for (const x of review.slice(0, 10)) console.log("  · " + x); }
console.log(`كتبت ${path.relative(ROOT, fOut)} و${path.relative(ROOT, fBad)}`);
