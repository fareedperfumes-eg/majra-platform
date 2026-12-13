#!/usr/bin/env node
/**
 * بوابة «المصدر الأساسي لازم يكون حرّ».
 *
 * قرار المالك ١٣ ديسمبر ٢٠٢٦: مصدر كوبي-ليفت (share-alike) ممنوع يكون المصدر
 * الأساسي لحلقة على منصة تجارية — لأنه بيفرض ترخيص المشتق بنفس شرط المصدر.
 *
 * الأكواد الكوبي-ليفت مسجّلة هنا بالاسم مع ترخيصها. القايمة دي مش استنتاج من
 * عمود `license` في المانيفست: العمود ده تصنيف خشن (محمي / CC-BY / CC-BY-NC /
 * غير مؤكد) ومش بيفرّق FDL عن BY-SA عن GPL. المصدر: نصوص تراخيص الوثائق نفسها.
 *
 * الشغل القديم مسجّل بالاسم في docs/copyleft-primary-baseline.txt: الزيادة = FAIL،
 * والنزول لازم يتكتب في نفس الكوميت. الرقم ينزل بس.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE = path.join(ROOT, "docs/copyleft-primary-baseline.txt");

const COPYLEFT = new Map([
  ["187", "GNU FDL — Bar-Meir, Basics of Fluid Mechanics"],
  ["188", "CC BY-SA — Rein, Introduction to Fluid Mechanics"],
  ["150", "CC BY-NC-SA — Lebl, Notes on Diffy Qs"],
  ["53", "GPL — QGIS Desktop User Guide"],
  ["152", "GNU FDL — GNU Octave Manual"],
]);

const eps = [];
for (const s of fs.readdirSync(path.join(ROOT, "content/series"))) {
  const dir = path.join(ROOT, "content/series", s);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) {
    if (!/^e\d+\.json$/.test(f)) continue;
    const ep = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    for (const m of ep.material ?? []) {
      const code = String(m?.n ?? "").trim();
      if (!COPYLEFT.has(code)) continue;
      const units = (ep.units ?? []).map((u) => (typeof u === "string" ? u : u?.code)).filter(Boolean);
      eps.push(`${s}/${f.replace(".json", "")} · كود ${code} · ${units.join(",") || "(بلا وحدة)"}`);
    }
  }
}

const seeded = fs.existsSync(BASE);
const base = seeded
  ? fs.readFileSync(BASE, "utf8").split(/\r?\n/).map((x) => x.trim()).filter((x) => x && !x.startsWith("#"))
  : [];
const baseSet = new Set(base);
const fresh = eps.filter((x) => !baseSet.has(x));
const fixed = base.filter((x) => !eps.includes(x));

if (process.argv.includes("--write-baseline")) {
  const head = "# مصادر كوبي-ليفت أساسية مسجّلة بالاسم (حلقة · كود · وحدات). الزيادة = FAIL، والنزول لازم يتكتب هنا وفي نفس الكوميت.\n";
  fs.writeFileSync(BASE, head + eps.join("\n") + (eps.length ? "\n" : ""));
  console.log(`RESULT: OK — السقف اتأسس على ${eps.length} · docs/copyleft-primary-baseline.txt`);
  process.exit(0);
}

console.log(`بوابة المصدر الأساسي: ${eps.length} حلقة بمصدر كوبي-ليفت · السقف المسجّل: ${seeded ? base.length : "مش متأسس"}`);
if (!seeded) {
  console.log("RESULT: NOT_MEASURED — السقف مش متأسس (شغّل --write-baseline مرة واحدة)");
  process.exit(0);
}
if (fresh.length) {
  for (const f of fresh.slice(0, 20)) console.log("✗ جديد: " + f);
  console.log(`RESULT: FAIL — ${fresh.length} حلقة جديدة أساسها كوبي-ليفت`);
  process.exit(1);
}
if (fixed.length) {
  for (const f of fixed.slice(0, 10)) console.log("· اتحل: " + f);
  console.log(`RESULT: FAIL — السقف نزل ${base.length} → ${eps.length} · حدّث docs/copyleft-primary-baseline.txt`);
  process.exit(1);
}
console.log(`RESULT: OK — صفر حلقة جديدة أساسها كوبي-ليفت (${eps.length} مسجّلين بالاسم)`);
process.exit(0);
