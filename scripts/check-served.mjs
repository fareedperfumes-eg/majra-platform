#!/usr/bin/env node
/**
 * scripts/check-served.mjs — هل الزائر بيشوف اللي اتدفع؟
 * STALE ≠ OK ≠ FAIL. STALE = اتدفع ولسه بينتشر (١٠ دقايق من دفع gh-pages).
 */
import fs from "node:fs";
import { execSync } from "node:child_process";
import { PAGES, localPath, fetchPage } from "./lib/pages.mjs";

const GRACE_MIN = Number(process.env.SERVED_GRACE_MIN || 10);
let deployISO = "";
try { deployISO = execSync("git -C .deploy log -1 --format=%cI", { encoding: "utf8" }).trim(); } catch {}
const ageMin = deployISO ? (Date.now() - Date.parse(deployISO)) / 60000 : NaN;

// المقارنة بالبايت غلط: Next.js بيحط build id في كل صفحة، فكل build بيغيّر
// الـHTML حتى لو المحتوى نفسه. المطابقة على محتوى الصفحة بعد تطبيع build id
// وأسماء ملفات البناء — وإلا البوابة تفضل STALE للأبد ومحدش يثق فيها.
function normalize(html) {
  return html
    .replace(/\/_next\/static\/[A-Za-z0-9_~-]{6,}\//g, "/_next/static/BUILD/")
    .replace(/"buildId":"[^"]*"/g, '"buildId":"BUILD"');
}
let same = 0;
const stale = [];
const bad = [];
for (const page of PAGES) {
  const a = localPath("out", page);
  if (!fs.existsSync(a)) { bad.push(`${page}: مش موجود في out/`); continue; }
  const local = fs.readFileSync(a, "utf8");
  const r = await fetchPage(page);
  if (r.status !== 200) { bad.push(`${page}: HTTP ${r.status} ${r.error || ""}`.trim()); continue; }
  const h = r.headers || {};
  if (page === PAGES[0]) {
    console.log(`هيدرز ${page}: age=${h.age ?? "?"} · x-cache=${h["x-cache"] ?? "?"} · last-modified=${h["last-modified"] ?? "?"}`);
  }
  if (normalize(r.text) === normalize(local)) same++;
  else stale.push(page);
}
const graceLeft = Number.isFinite(ageMin) ? Math.max(0, GRACE_MIN - ageMin) : 0;
const expired = !Number.isFinite(ageMin) || ageMin > GRACE_MIN;
for (const p of bad) console.log(`✗ ${p}`);
if (stale.length) {
  console.log(`… ${stale.length} صفحة مخدومة بنسخة أقدم: ${stale.join(" · ")}`);
  console.log(`   عمر النشر: ${Number.isFinite(ageMin) ? Math.round(ageMin) + " دقيقة" : "مش معروف"} · المهلة ${GRACE_MIN} دقيقة`);
}
console.log(`\nالخدمة: ${same}/${PAGES.length} صفحة مطابقة`);
if (bad.length) { console.log(`RESULT: FAIL — ${bad.length} صفحة مش بتتحمّل (${PAGES.length} اتفحصت)`); process.exit(1); }
if (stale.length && expired) { console.log(`RESULT: FAIL — ${stale.length} صفحة لسه قديمة بعد ${GRACE_MIN} دقيقة من النشر`); process.exit(1); }
if (stale.length) { console.log(`RESULT: STALE — ${stale.length} صفحة لسه بتتحدّث (باقي ${Math.ceil(graceLeft)} دقيقة قبل ما تبقى FAIL)`); process.exit(0); }
console.log("RESULT: OK — الخدمة بتطابق المخرج");
