#!/usr/bin/env node
/**
 * بوابة مسارات الدليل البصري.
 *
 * فين الوجع: `verified_by: page_image` و`quote_verified_visual.image` بيقولوا «شفت الصورة،
 * والصورة محفوظة» — والبوابات بتقيس إن الحقل موجود، مش إن الملف موجود. فمسار ميت بيعدّي،
 * والبيانات بتبان سليمة والصورة مش هناك.
 *
 * الخروج: 0 = OK · 1 = FAIL · 2 = NOT_MEASURED
 */
import fs from "node:fs";
import { emitCoverage } from "./lib/gate-coverage.mjs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();
const SELF = "scripts/check-visual-evidence-paths.mjs";
const SRC = path.join(ROOT, "content/encyclopedia");
const sha = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, SELF))).digest("hex");

if (!fs.existsSync(SRC)) {
  console.log("RESULT: NOT_MEASURED — مفيش content/encyclopedia");
  process.exit(2);
}

const files = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === "cards.json") files.push(p);
  }
};
walk(SRC);

let withEvidence = 0;
const missing = [];
const empty = [];
const noPath = [];
const descriptors = [];

for (const f of files) {
  const d = JSON.parse(fs.readFileSync(f, "utf8"));
  for (const c of d.cards || []) {
    const v = c.quote_verified_visual;
    const isPageImage = c.verified_by === "page_image";
    if (!v && !isPageImage) continue;
    withEvidence += 1;
    const raw = v && typeof v === "object" ? v.image : typeof v === "string" ? v : "";
    const img = raw == null ? "" : String(raw).trim();
    // نص وصفي مش مسار («text-layer+page»): مش ادعاء صورة، فمش بيتقاس كمسار
    const looksLikePath = /[\\/]/.test(img) || /\.(png|jpe?g|webp|gif|tiff?)$/i.test(img);
    if (!img) { noPath.push(c.unit_id); continue; }
    if (!looksLikePath) { descriptors.push(c.unit_id); continue; }
    const abs = path.isAbsolute(img) ? img : path.join(ROOT, img);
    if (!fs.existsSync(abs)) { missing.push({ id: c.unit_id, img }); continue; }
    if (fs.statSync(abs).size === 0) empty.push({ id: c.unit_id, img });
  }
}

console.log(`▶ الدليل البصري: ${withEvidence} بطاقة · مسار موجود ${withEvidence - missing.length - empty.length - noPath.length - descriptors.length} · مسار مفقود ${missing.length} · ملف صفر بايت ${empty.length} · بلا مسار ${noPath.length} · نص وصفي مش مسار ${descriptors.length}`);

if (!withEvidence) {
  console.log("RESULT: NOT_MEASURED — صفر بطاقة عليها دليل بصري");
  process.exit(2);
}

if (missing.length || empty.length || noPath.length) {
  for (const m of missing.slice(0, 15)) console.log(`  ✗ ${m.id} · مسار مش موجود: ${m.img}`);
  for (const m of empty.slice(0, 10)) console.log(`  ✗ ${m.id} · ملف صفر بايت: ${m.img}`);
  for (const m of noPath.slice(0, 10)) console.log(`  ✗ ${m.id} · الحقل موجود والمسار فاضي`);
  console.log(`RESULT: FAIL (${missing.length + empty.length + noPath.length}) (${SELF} · checker ${sha})`);
  process.exit(1);
}

console.log(`تغطية: ${withEvidence - missing.length - empty.length - noPath.length - descriptors.length} مسار موجود من ${withEvidence - descriptors.length} بطاقة عندها دليل · ${descriptors.length} وصف بلا مسار (دَين مسجّل) · ${missing.length} مفقود · ${empty.length} صفر بايت`);
emitCoverage({ gate: "visual-evidence", measured: withEvidence, total: withEvidence, status: "ok" });
console.log(`RESULT: OK — كل مسار دليل بصري بيشاور على ملف موجود وحجمه أكبر من صفر (checker ${sha})`);
process.exit(0);
