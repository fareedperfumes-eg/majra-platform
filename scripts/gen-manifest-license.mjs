#!/usr/bin/env node
// مسار الترخيص: عمود license في المانيفست يتولّد من الملف الحاكم.
// license_evidence مبيتلمسش — ده النص اللي اتقرا بالإيد من الوثيقة نفسها.
// التشغيل: npm run license:sync  (مش في prebuild: عايزين الانحراف يبان ويوقف النشر، مش يتصلح بصمت)
import fs from "node:fs";
import path from "node:path";
import { loadGovernance } from "./lib/license-governance.mjs";
import { parseCsvLine } from "./lib/csv.mjs";

const root = process.cwd();
const gov = loadGovernance(root);
if (!gov.shaOk) {
  console.error(`بصمة الحاكم مش مطابقة للمسجّل: ${gov.sha}`);
  process.exit(1);
}
const file = path.join(root, "docs/source-manifest.csv");
const raw = fs.readFileSync(file, "utf8");
const bom = raw.startsWith("\uFEFF");
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
const lines = raw.replace(/^\uFEFF/, "").split(/\r?\n/);
const header = parseCsvLine(lines[0]);
const li = header.indexOf("license");
if (li < 0) { console.error("مفيش عمود license في المانيفست"); process.exit(2); }

const cell = (v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
const changed = [];
const missing = [];
const out = [lines[0]];
for (const line of lines.slice(1)) {
  if (!line.trim()) { out.push(line); continue; }
  const cells = parseCsvLine(line);
  const code = String(cells[0] || "").trim();
  if (!code) { out.push(line); continue; }
  if (!gov.byCode.has(code)) { missing.push(code); out.push(line); continue; }
  const want = gov.byCode.get(code);
  const had = String(cells[li] ?? "");
  if (had !== want) changed.push([code, had || "(فاضي)", want]);
  cells[li] = want;
  out.push(cells.map(cell).join(","));
}
const CHECK = process.argv.includes("--check");
const payload = (bom ? "\uFEFF" : "") + out.join(eol);
if (CHECK) {
  const cur = fs.readFileSync(file, "utf8");
  if (cur !== payload) {
    console.error("✗ متأخر: docs/source-manifest.csv — الملف المكومت مش هو اللي السكربت بيطلعه");
    process.exit(1);
  }
} else {
  fs.writeFileSync(file, payload, "utf8");
}
console.log(`license:sync — الحاكم ${gov.rows} صف · بصمة OK`);
console.log(`اتغيّر ${changed.length} صف · بلا صف في الحاكم ${missing.length} (${missing.join(" · ") || "لا شيء"})`);
for (const [c, a, b] of changed) console.log(`  كود ${c}: ${a} → ${b}`);
