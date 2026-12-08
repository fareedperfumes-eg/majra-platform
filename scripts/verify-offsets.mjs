#!/usr/bin/env node
// تأكيد الإزاحة من تذييل الصفحة نفسها: نسحب رقم الصفحة المطبوع من الـPDF ونقارنه برقم الـPDF.
// المطابق → offset_confirmed_by_footer. غير المطابق → قايمة مراجعة، ومش بيتصلح آليًا.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
const ROOT = process.cwd();
const DIRS = [path.join(ROOT, ".."), "/downloads"];
const parse = (l) => { const o = []; let c = "", q = false; for (const ch of l) { if (ch === '"') { q = !q; continue; } if (ch === "," && !q) { o.push(c); c = ""; continue; } c += ch; } o.push(c); return o; };
const raw = fs.readFileSync(path.join(ROOT, "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
const H = parse(raw[0]).map((h) => h.trim());
const I = Object.fromEntries(H.map((h, i) => [h, i]));
const rows = raw.slice(1).map(parse);
const files = new Map();
for (const d of DIRS) { try { for (const f of fs.readdirSync(d)) if (/\.pdf$/i.test(f)) { const m = /^(\d+)[-_]/.exec(f); if (m && !files.has(m[1])) files.set(m[1], path.join(d, f)); } } catch {} }
const num = (v) => { const m = /\d+/.exec(String(v || "")); return m ? +m[0] : null; };
const lastNum = (v) => { const m = String(v || "").match(/\d+/g); return m ? +m[m.length - 1] : null; };
const footerOf = (file, page) => { try { const t = execFileSync("pdftotext", ["-f", String(page), "-l", String(page), file, "-"], { encoding: "utf8", maxBuffer: 8 << 20 }); const lines = t.split("\n").map((s) => s.trim()).filter(Boolean); return lines.slice(-3).join(" | "); } catch { return ""; } };
const out = [], review = [];
let checked = 0, confirmed = 0, mismatched = 0, nofile = 0;
for (const r of rows) {
  const code = (r[I.code] || "").trim(), off = num(r[I.offset]);
  const a = num(r[I.page_from]), b = num(r[I.page_to]);
  if (!code || off === null || a === null || b === null) continue;
  const file = files.get(code);
  if (!file) { nofile++; continue; }
  const pdfA = a + off, pdfB = b + off;
  if (!(pdfB > 0)) continue;
  const picks = [...new Set([pdfA, Math.round((pdfA + pdfB) / 2), pdfB])].filter((p) => p >= 1 && p <= pdfB);
  let ok = 0, tried = 0;
  for (const p of picks) {
    const footer = footerOf(file, p);
    if (!footer) continue;
    tried++;
    const expected = p - off;
    const got = lastNum(footer);
    if (got !== null && got === expected) ok++;
    else review.push(`${code} · PDF ${p} · متوقع ص${expected} · التذييل «${footer.slice(0, 60)}»`);
  }
  checked++;
  if (tried && ok === tried) { confirmed++; out.push([code, r[I.chapter] || "", r[I.page_from], r[I.page_to], String(off), `${ok}/${tried}`, "footer_confirmed"]); }
  else if (tried) { mismatched++; out.push([code, r[I.chapter] || "", r[I.page_from], r[I.page_to], String(off), `${ok}/${tried}`, "review"]); }
}
const f = path.join(ROOT, "docs/offset-footer-verification.csv");
fs.writeFileSync(f, "\uFEFF" + ["code,chapter,page_from,page_to,offset,pages_ok,status", ...out.map((r) => r.join(","))].join("\n") + "\n");
console.log(`أكواد عندها PDF محلي: ${files.size} · صفوف اتفحصت: ${checked} · مؤكدة من التذييل: ${confirmed} · محتاجة مراجعة: ${mismatched} · بلا ملف محلي: ${nofile}`);
if (review.length) { console.log("قايمة مراجعة (مش بتتصلح آليًا):"); for (const x of review.slice(0, 12)) console.log("  · " + x); }
console.log(`كتبت ${path.relative(ROOT, f)}`);
