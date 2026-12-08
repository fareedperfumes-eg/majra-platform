#!/usr/bin/env node
// يولّد docs/unverified-material-codes.txt من مواد السلاسل اللي رقمها مش متحقق.
// البوابة بتقرا الملف ده بدل ما تمشي على كل السلاسل في كل فصل.
import fs from "node:fs";
import path from "node:path";
const ROOT = process.cwd();
const codes = new Set();
const base = path.join(ROOT, "content/series");
for (const s of fs.readdirSync(base)) {
  const dir = path.join(base, s);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    try {
      const ep = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      for (const m of ep.material || []) if (m.n_verified === false && m.n != null) codes.add(String(m.n));
    } catch (e) { /* ملف مش مقروء بيتعدّ في check-series */ }
  }
}
const out = [...codes].sort((a, b) => Number(a) - Number(b)).join("\n") + "\n";
fs.writeFileSync(path.join(ROOT, "docs/unverified-material-codes.txt"), out, "utf8");
console.log(`أكواد مواد غير متحققة: ${codes.size}`);
