#!/usr/bin/env node
/**
 * scripts/check-number-rows.mjs — فحص صفوف الأرقام في الحلقات.
 *
 * القاعدة (قرار صاحب المنصة، 2026-12-08): كل صف رقم لازم يكون فيه أربع حاجات:
 *   1) source_id  — كود المصدر.
 *   2) page       — رقم الصفحة المطبوعة (أو مستخرج من src بصيغة «ص6.7» / «ص 634-1.4»).
 *   3) quote      — نص السطر اللي فيه الرقم منقول حرفيًا من الصفحة.
 *   4) offset     — فرق الترقيم بين PDF والصفحة المطبوعة، برقم (صفر مسموح).
 * الكروب اختياري: لو موجود بيتطابق، ولو مش موجود مفيش مشكلة. الاقتباس هو الإثبات،
 * لأنه قابل لإعادة الفحص آليًا من الـPDF، والصورة بتضيع مع صندوق الوكيل.
 *
 * الاستخدام: node scripts/check-number-rows.mjs [--series cl-s1] [--quiet]
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SERIES_DIR = path.join(ROOT, "content/series");
const arg = (name) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : null; };
const only = arg("--series");
const quiet = process.argv.includes("--quiet");

const PAGE_FROM_SRC = /(?:ص|pp?\.?)\s*([0-9]+(?:[.\-][0-9]+)*)/;
const strip = (s) => String(s ?? "").replace(/[\u2066-\u2069\u200e\u200f]/g, "").replace(/\s+/g, " ").trim();

const series = fs.existsSync(SERIES_DIR)
  ? fs.readdirSync(SERIES_DIR).filter((d) => fs.statSync(path.join(SERIES_DIR, d)).isDirectory())
  : [];
const report = [];
let total = 0, ok = 0;

for (const s of series.sort()) {
  if (only && s !== only) continue;
  const files = fs.readdirSync(path.join(SERIES_DIR, s)).filter((f) => /^e\d+\.json$/.test(f));
  const bad = [];
  let rowsInSeries = 0;
  for (const f of files) {
    const ep = JSON.parse(fs.readFileSync(path.join(SERIES_DIR, s, f), "utf8"));
    for (const [i, row] of (ep.numbers ?? []).entries()) {
      rowsInSeries++; total++;
      const why = [];
      const sourceId = row.source_id ?? (row.src ? "من src" : null);
      if (!sourceId) why.push("مفيش source_id");
      const page = row.page ?? (PAGE_FROM_SRC.exec(strip(row.src))?.[1] ?? null);
      if (!page) why.push("مفيش رقم صفحة مطبوعة");
      const quote = strip(row.quote ?? row.quoted ?? "");
      if (!quote) why.push("مفيش اقتباس حرفي");
      else {
        const v = strip(row.v).replace(/[^\d./]/g, "");
        if (v && !quote.replace(/[^\d./]/g, "").includes(v)) why.push(`الاقتباس مش فيه القيمة ${strip(row.v)}`);
      }
      const offset = row.offset ?? row.page_offset ?? null;
      if (offset === null || offset === "" || Number.isNaN(Number(offset))) why.push("مفيش إزاحة صفحة");
      if (!why.length) ok++;
      else bad.push({ ep: ep.n, i, v: strip(row.v), why });
    }
  }
  if (rowsInSeries) report.push({ series: s, rows: rowsInSeries, bad });
}

const rowsTotal = report.reduce((a, r) => a + r.rows, 0);
const badTotal = report.reduce((a, r) => a + r.bad.length, 0);
if (!quiet) {
  for (const r of report) {
    if (!r.bad.length) continue;
    console.log(`\n${r.series}: ${r.rows - r.bad.length}/${r.rows} صف مطابق`);
    for (const b of r.bad.slice(0, 3)) console.log(`  - حلقة ${b.ep} صف ${b.i + 1} (${b.v}): ${b.why.join(" · ")}`);
    if (r.bad.length > 3) console.log(`  ... و${r.bad.length - 3} صف كمان`);
  }
}
console.log(`\nالإجمالي: ${rowsTotal - badTotal} من ${rowsTotal} صف فيه الأربعة (مصدر · صفحة مطبوعة · اقتباس حرفي · إزاحة).`);
process.exit(badTotal ? 1 : 0);
