#!/usr/bin/env node
/**
 * scripts/build-coverage.mjs — يحسب تغطية المنهج من ملفات الحلقات نفسها، وقت البناء.
 * covered = عدد أكواد الوحدات المختلفة اللي أي حلقة بتشاور عليها في content/series/<series>/e<n>.json
 * total   = عدد الوحدات في المنهج (src/data/curriculum.ts)
 * الناتج: src/data/coverage.json — الصفحات بتقراه، ومحدش بيكتب الرقم بإيده.
 */
import fs from "node:fs";
import { parseCsvLine } from "./lib/csv.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

// ── الوحدات المتغطّاة
const covered = new Set();
const partial = new Set();
const seriesDir = path.join(ROOT, "content/series");
let episodes = 0;
for (const s of fs.readdirSync(seriesDir)) {
  const dir = path.join(seriesDir, s);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) {
    if (!/^e\d+\.json$/.test(f)) continue;
    episodes++;
    const ep = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    for (const u of ep.units ?? []) {
      const code = typeof u === "string" ? u : u.code;
      if (!code) continue;
      if (typeof u === "object" && u.part === true) partial.add(code);
      else covered.add(code);
    }
  }
}
// الوحدة اللي ليها حلقة كاملة مابتتحسبش جزئية
for (const code of covered) partial.delete(code);

// ── وحدات متغطّاة بالإحالة: series.json بيفرّض referrals (كود وحدة + سلسلة + حلقات)
//    الوحدة بتتحسب مغطّاة لأنها مشروحة بالكامل في سلسلة تانية، والحلقة مش بتتكرر.
let referred = 0;
const referredCodes = [];
for (const s of fs.readdirSync(seriesDir)) {
  const dir = path.join(seriesDir, s);
  if (!fs.statSync(dir).isDirectory()) continue;
  const metaPath = path.join(dir, "series.json");
  if (!fs.existsSync(metaPath)) continue;
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  for (const r of meta.referrals ?? []) {
    if (!r?.code) continue;
    if (!covered.has(r.code)) {
      referred++;
      referredCodes.push({ code: r.code, series: r.series ?? s, eps: r.eps ?? [] });
    }
    covered.add(r.code);
  }
}

// ── إجمالي وحدات المنهج
const src = read("src/data/curriculum.ts");
const at = src.indexOf("= {");
const cur = JSON.parse(src.slice(at + 2, src.lastIndexOf("}") + 1));
let total = 0;
for (const s of cur.series) total += (s.units ?? []).length;


// ── الوحدات المتغطّاة بالإحالة: بنسمّيها بالكود والعنوان والحلقة اللي بتغطيها،
//    عشان الوحدة اللي مش في units بتاعة أي حلقة تفضل ظاهرة بالاسم مش خارج العدّ.
const referredUnits = [];
{
  const idxPath = path.join(ROOT, "docs/الوحدات-الناقصة.csv");
  const titles = new Map();
  const statuses = new Map();
  if (fs.existsSync(idxPath)) {
    const lines = fs.readFileSync(idxPath, "utf8").replace(/^\uFEFF/, "").split("\n");
    const head = parseCsvLine(lines.shift());
    const ci = head.indexOf("كود الوحدة");
    const ti = head.indexOf("العنوان");
    const si = head.indexOf("الحالة في الفهرس");
    for (const line of lines) {
      if (!line.trim()) continue;
      const cells = parseCsvLine(line);
      if (ci < 0 || ti < 0) continue;
      titles.set(cells[ci], cells[ti]);
      statuses.set(cells[ci], (cells[si] ?? "").trim());
    }
  }
  for (const r of referredCodes) {
    referredUnits.push({ code: r.code, title: titles.get(r.code) ?? "", series: r.series, eps: r.eps, status: statuses.get(r.code) ?? "" });
  }
}

const percent = total ? Math.round((covered.size / total) * 100) : 0;
const out = {
  covered: covered.size,
  partial: partial.size,
  total,
  percent,
  episodes,
  referred,
  referredUnits,
  series: new Set(fs.readdirSync(seriesDir).filter((d) => fs.statSync(path.join(seriesDir, d)).isDirectory())).size,
  generated: "scripts/build-coverage.mjs",
};
fs.writeFileSync(path.join(ROOT, "src/data/coverage.json"), JSON.stringify(out, null, 1) + "\n");
console.log(`coverage: ${out.covered}/${out.total} (${percent}%) · ${partial.size} وحدة جزئي · ${episodes} حلقة في ${out.series} سلاسل · ${referred} وحدة بالإحالة (${referredUnits.map((u) => u.code).join(" · ")})`);
