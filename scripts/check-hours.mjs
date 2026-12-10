#!/usr/bin/env node
/* scripts/check-hours.mjs — بوابة الساعات.
 *
 * السبب: «١٨٠–٢٤٠ ساعة» اتكتبت بالإيد على ٢٤ سلسلة، ومجموعها على الكورسات طلع ٢٣١٠–٣٢٠٠ ساعة،
 * ومفيش مكوّن واحد وراها. البوابة دي بتفشل على حاجتين:
 *   ١) src/data/hours.json مش متزامن مع إعادة الحساب من المصادر (فيديو مقيس + بطاقات + تمارين).
 *   ٢) أي رقم ساعات مكتوب بالإيد في الشاشات أو في بيانات المنهج/الكورسات.
 *
 * الاستثناء الوحيد المسموح: نص المحتوى نفسه (بطاقات، دروس، حلقات) — ده نثر، مش ادعاء مدة.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { computeHours } from "./build-hours.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HOURS = path.join(ROOT, "src", "data", "hours.json");

const fails = [];

/* ── ١) النضارة ── */
const fresh = `${JSON.stringify(computeHours(), null, 1)}\n`;
const cur = fs.existsSync(HOURS) ? fs.readFileSync(HOURS, "utf8") : "";
if (cur !== fresh) fails.push("src/data/hours.json مش متزامن مع المصادر — شغّل node scripts/build-hours.mjs");

/* ── ٢) أرقام الساعات المكتوبة بالإيد ── */
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name)) out.push(p);
  }
  return out;
}
const scoped = [
  ...walk(path.join(ROOT, "src", "app")),
  ...walk(path.join(ROOT, "src", "components")),
  path.join(ROOT, "src", "data", "curriculum.ts"),
  path.join(ROOT, "src", "data", "courses.ts"),
];

const RANGE = /[٠-٩0-9]+\s*[–—−-]\s*[٠-٩0-9]+\s*ساع/;      // «١٨٠–٢٤٠ ساعة»
const KEY = /["']?hours(?:Min|Max)?["']?\s*:/;                 // hours: / "hours":
for (const f of scoped) {
  if (!fs.existsSync(f)) continue;
  const rel = path.relative(ROOT, f);
  fs.readFileSync(f, "utf8").split(/\r?\n/).forEach((line, i) => {
    if (RANGE.test(line)) fails.push(`${rel}:${i + 1}: مدى ساعات مكتوب بالإيد — ${line.trim().slice(0, 80)}`);
    if (KEY.test(line)) fails.push(`${rel}:${i + 1}: حقل ساعات مكتوب بالإيد — ${line.trim().slice(0, 80)}`);
  });
}

const total = computeHours().platform;
console.log(`▶ بوابة الساعات · ${scoped.length} ملف · الرقم الوحيد: ${Math.round(total.total_s / 60)} دقيقة (فيديو ${Math.round(total.video_s / 60)} + قراءة ${Math.round(total.reading_s / 60)} + تمارين ${Math.round(total.quiz_s / 60)})`);
if (fails.length) {
  for (const f of fails.slice(0, 40)) console.log(" - " + f);
  console.log(`RESULT: FAIL — ${fails.length} مخالفة`);
  process.exit(1);
}
console.log("RESULT: OK — صفر ساعات مكتوبة بالإيد · hours.json مطابق لإعادة الحساب");
