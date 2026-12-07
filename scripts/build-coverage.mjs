#!/usr/bin/env node
/**
 * scripts/build-coverage.mjs — يحسب تغطية المنهج من ملفات الحلقات نفسها، وقت البناء.
 * covered = عدد أكواد الوحدات المختلفة اللي أي حلقة بتشاور عليها في content/series/<series>/e<n>.json
 * total   = عدد الوحدات في المنهج (src/data/curriculum.ts)
 * الناتج: src/data/coverage.json — الصفحات بتقراه، ومحدش بيكتب الرقم بإيده.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

// ── الوحدات المتغطّاة
const covered = new Set();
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
      if (code) covered.add(code);
    }
  }
}

// ── إجمالي وحدات المنهج
const src = read("src/data/curriculum.ts");
const at = src.indexOf("= {");
const cur = JSON.parse(src.slice(at + 2, src.lastIndexOf("}") + 1));
let total = 0;
for (const s of cur.series) total += (s.units ?? []).length;

const percent = total ? Math.round((covered.size / total) * 100) : 0;
const out = {
  covered: covered.size,
  total,
  percent,
  episodes,
  series: new Set(fs.readdirSync(seriesDir).filter((d) => fs.statSync(path.join(seriesDir, d)).isDirectory())).size,
  generated: "scripts/build-coverage.mjs",
};
fs.writeFileSync(path.join(ROOT, "src/data/coverage.json"), JSON.stringify(out, null, 1) + "\n");
console.log(`coverage: ${out.covered}/${out.total} (${percent}%) · ${episodes} حلقة في ${out.series} سلاسل`);
