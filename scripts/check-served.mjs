#!/usr/bin/env node
/**
 * scripts/check-served.mjs — هل الزائر بيشوف اللي اتدفع؟
 * STALE ≠ OK ≠ FAIL. STALE = اتدفع ولسه بينتشر (١٠ دقايق من دفع gh-pages).
 */
import fs from "node:fs";
import { execSync } from "node:child_process";
import { PAGES, localPath, fetchPage } from "./lib/pages.mjs";

// --selftest: بتحقن فرق صناعي في أول صفحة. لو البوابة ما شافتهوش،
// يبقى العيب في البوابة مش في الموقع (٨ ديسمبر: else كان متعلّق بالسطر الغلط
// والبوابة طلعت «٥/٥ مطابقة» و«٤ صفحة أقدم» في نفس التشغيل).
const SELFTEST = process.argv.includes("--selftest") || process.env.SERVED_SELFTEST === "1";
const GRACE_MIN = Number(process.env.SERVED_GRACE_MIN || 10);
// GitHub Pages بيحط cache-control: max-age=600 على الحافة — يعني التأخر المتوقع
// عشر دقايق، والطبيعي إن الخدمة تعرض نشر قبل الأخير. «واحد ورا» مش عيب،
// «اتنين ورا» عيب. الرقم ده مقاس من الهيدر مش مخترع.
const EXPECTED_LAG_MIN = Number(process.env.SERVED_EXPECTED_LAG_MIN || 10);
function deployTimes() {
  try {
    return execSync("git -C .deploy log -2 --format=%cI", { encoding: "utf8" }).trim().split("\n").map((s) => Date.parse(s));
  } catch { return []; }
}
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
let servedLM = NaN;
const stale = [];
const bad = [];
for (const page of PAGES) {
  const a = localPath("out", page);
  if (!fs.existsSync(a)) { bad.push(`${page}: مش موجود في out/`); continue; }
  const local = fs.readFileSync(a, "utf8") + (SELFTEST && page === PAGES[0] ? "\n<!-- selftest: فرق صناعي -->" : "");
  const r = await fetchPage(page);
  if (r.status !== 200) { bad.push(`${page}: HTTP ${r.status} ${r.error || ""}`.trim()); continue; }
  const h = r.headers || {};
  if (page === PAGES[0]) {
    console.log(`هيدرز ${page}: age=${h.age ?? "?"} · x-cache=${h["x-cache"] ?? "?"} · last-modified=${h["last-modified"] ?? "?"}`);
  }
  if (normalize(r.text) === normalize(local)) same++;
  else stale.push(page);
  if (!servedLM && r.headers && r.headers["last-modified"]) servedLM = Date.parse(r.headers["last-modified"]);
}
const graceLeft = Number.isFinite(ageMin) ? Math.max(0, GRACE_MIN - ageMin) : 0;
const expired = !Number.isFinite(ageMin) || ageMin > GRACE_MIN;
for (const p of bad) console.log(`✗ ${p}`);
if (stale.length) {
  console.log(`… ${stale.length} صفحة مخدومة بنسخة أقدم: ${stale.join(" · ")}`);
  console.log(`   عمر النشر: ${Number.isFinite(ageMin) ? Math.round(ageMin) + " دقيقة" : "مش معروف"} · المهلة ${GRACE_MIN} دقيقة`);
}
// الخدمة واقفة على أي نشر؟ last-modified المخدوم مقابل آخر دفعين.
const [d0, d1] = deployTimes();
const behind = Number.isFinite(servedLM) ? deployTimes().filter((t) => servedLM < t - 60_000).length : NaN;
const lagText = Number.isFinite(behind) ? `${behind} نشر ورا · آخر دفع ${Number.isFinite(d0) ? new Date(d0).toISOString().slice(11, 19) + "Z" : "?"} · المخدوم ${Number.isFinite(servedLM) ? new Date(servedLM).toISOString().slice(11, 19) + "Z" : "?"} · التأخر المتوقع ${EXPECTED_LAG_MIN} دقيقة` : "المخدوم مالوش last-modified";
console.log(`\nالخدمة: ${same}/${PAGES.length} صفحة مطابقة · ${lagText}`);
if (SELFTEST && stale.length) {
  console.log(`SELFTEST: البوابة شافت الفرق الصناعي في ${stale.length} صفحة (${same}/${PAGES.length} مطابقة) — البوابة بتشوف`);
  process.exit(0);
}
if (bad.length) { console.log(`RESULT: FAIL — ${bad.length} صفحة مش بتتحمّل (${PAGES.length} اتفحصت)`); process.exit(1); }
if (stale.length && behind >= 2) { console.log(`RESULT: FAIL — الخدمة واقفة ${behind} نشر ورا (المتوقع ١ على الأكثر)`); process.exit(1); }
if (stale.length && expired && behind === 1) { console.log(`RESULT: BEHIND-1 — الخدمة على النشر اللي قبل الأخير (طبيعي · التأخر المتوقع ${EXPECTED_LAG_MIN} دقيقة)`); process.exit(0); }
if (stale.length && expired) { console.log(`RESULT: FAIL — ${stale.length} صفحة لسه قديمة بعد ${GRACE_MIN} دقيقة من النشر`); process.exit(1); }
if (stale.length) { console.log(`RESULT: STALE — ${stale.length} صفحة لسه بتتحدّث (باقي ${Math.ceil(graceLeft)} دقيقة قبل ما تبقى FAIL)`); process.exit(0); }
if (SELFTEST) {
  console.log("SELFTEST: البوابة ما شافتش الفرق الصناعي — البوابة نفسها عايزة تتصلح");
  process.exit(1);
}
console.log("RESULT: OK — الخدمة بتطابق المخرج");
