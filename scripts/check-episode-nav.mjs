#!/usr/bin/env node
/**
 * بوابة شريط «جاي من ← رايح لـ» على صفحات الحلقات.
 * الخروج: 0 = OK · 1 = FAIL · 2 = NOT_MEASURED
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "out/series");
const SELF = "scripts/check-episode-nav.mjs";
const sha = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, SELF))).digest("hex");

if (!fs.existsSync(OUT)) { console.log("RESULT: NOT_MEASURED — مفيش out/series"); process.exit(2); }

const pages = fs.readdirSync(OUT, { withFileTypes: true })
  .filter((e) => e.isDirectory() && fs.existsSync(path.join(OUT, e.name, "index.html")))
  .map((e) => e.name);
if (!pages.length) { console.log("RESULT: NOT_MEASURED — صفر صفحة حلقة"); process.exit(2); }

const BAR = 'aria-label="مسار الحلقة في السلسلة"';
const START = "بداية السلسلة";
const END = "آخر حلقة منشورة";

const noBar = [];
const starts = new Map();
const ends = new Map();

for (const slug of pages) {
  const html = fs.readFileSync(path.join(OUT, slug, "index.html"), "utf8");
  const series = slug.replace(/-e\d+$/, "");
  if (!html.includes(BAR)) noBar.push(slug);
  if (html.includes(START)) starts.set(series, [...(starts.get(series) || []), slug]);
  if (html.includes(END)) ends.set(series, [...(ends.get(series) || []), slug]);
}

const seriesList = [...new Set(pages.map((s) => s.replace(/-e\d+$/, "")))];
const noStart = seriesList.filter((s) => (starts.get(s) || []).length !== 1);
const noEnd = seriesList.filter((s) => (ends.get(s) || []).length !== 1);

console.log(`▶ شريط الحلقة: ${pages.length} صفحة في ${seriesList.length} سلسلة · بلا شريط ${noBar.length} · بلا بداية واحدة ${noStart.length} · بلا نهاية واحدة ${noEnd.length}`);

if (noBar.length || noStart.length || noEnd.length) {
  for (const s of noBar.slice(0, 12)) console.log(`  ✗ ${s} · صفحة من غير شريط`);
  for (const s of noStart.slice(0, 8)) console.log(`  ✗ ${s} · «بداية السلسلة» ظهرت ${(starts.get(s) || []).length} مرة`);
  for (const s of noEnd.slice(0, 8)) console.log(`  ✗ ${s} · «آخر حلقة منشورة» ظهرت ${(ends.get(s) || []).length} مرة: ${(ends.get(s) || []).join(" · ")}`);
  console.log(`RESULT: FAIL (${noBar.length + noStart.length + noEnd.length}) (${SELF} · checker ${sha})`);
  process.exit(1);
}

console.log(`RESULT: OK — كل صفحة حلقة فيها الشريط، وكل سلسلة لها بداية واحدة ونهاية واحدة (checker ${sha})`);
process.exit(0);
