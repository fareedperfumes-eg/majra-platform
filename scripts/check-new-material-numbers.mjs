#!/usr/bin/env node
/**
 * scripts/check-new-material-numbers.mjs — الدين الجديد ممنوع من أول لحظة.
 *
 * القديم (٣٢٠ مادة عليها رقم في المانيفست و١٤٢ بس متحققة) دين ليه سقف.
 * الجديد ممنوع: مادة اخدت رقم في المانيفست من غير source_verified = FAIL.
 *
 * التعريف مبني على القيمة مش على «الملف اتلمس»:
 *  - مادة ماكانش عندها رقم وبقى عندها، و source_verified مش true → FAIL
 *  - مادة عندها رقم والرقم نفسه اتغيّر، و source_verified مش true → FAIL
 * إعادة تسمية حقل بتمس ٦٨٥ ملف ومبتضيفش رقم ⇒ بتعدّي.
 *
 * البوابة بتطبع كام مادة اتغيرت — لو صفر، هي مش بتقيس حاجة ولازم يبان.
 *
 * GATE_BASE_REF (افتراضي HEAD~1). مش ريبو أو مش لاقي الأساس = NOT_MEASURED.
 */
import { execSync } from "node:child_process";

const base = process.env.GATE_BASE_REF || "HEAD~1";
const files = ["content/series", "src/data"];

function git(args) {
  return execSync(`git ${args}`, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}
function listAt(rev) {
  const out = git(`ls-tree -r --name-only ${rev} -- ${files.join(" ")}`).trim();
  return out ? out.split("\n").filter((f) => f.endsWith(".json")) : [];
}
function readAt(rev, f) {
  try { return JSON.parse(git(`show ${rev}:${f}`)); } catch { return null; }
}
// كل مادة في ملف حلقة: { id, n, inManifest, verified }
function materials(doc) {
  if (!doc) return [];
  // الشكل في الشجرة: content/series/<عائلة>/eN.json فيه "material" (مفرد) — قايمة.
  // "materials" و"مصادر" بيتقروا كمان لو الشكل اتغيّر، والمفتاح الغلط بيسيب عدّاد صفر كاذب.
  const list = Array.isArray(doc)
    ? doc
    : Array.isArray(doc.material)
      ? doc.material
      : Array.isArray(doc.materials)
        ? doc.materials
        : Array.isArray(doc.sources)
          ? doc.sources
          : [];
  return list.filter((m) => m && typeof m === "object" && (m.id || m.title));
}
const flag = (m) => m.n_in_manifest === true || m.n_verified === true;
const num = (m) => (m.n === undefined || m.n === null ? null : String(m.n));

let revOk = true;
try { git(`rev-parse --verify ${base}`); } catch { revOk = false; }
if (!revOk) {
  console.log(`RESULT: NOT_MEASURED — مش قادر أوصل للأساس ${base} (مش ريبو أو تاريخ ضيق)`);
  process.exit(0);
}

const before = new Set(listAt(base));
const after = listAt("HEAD");
const changedFiles = after.filter((f) => !before.has(f) || git(`diff --quiet ${base} HEAD -- ${f}; echo $?`).trim() !== "0");
const problems = [];
let changedMaterials = 0;
for (const f of changedFiles) {
  const prev = readAt(base, f);
  const next = readAt("HEAD", f);
  const prevById = new Map(materials(prev).map((m) => [String(m.id || m.title), m]));
  for (const m of materials(next)) {
    const id = String(m.id || m.title || m.doc || "?");
    const p = prevById.get(id);
    changedMaterials++;
    if (m.source_verified === true) continue;
    const hadNumber = p ? flag(p) : false;
    const hasNumber = flag(m);
    const numberChanged = p && hadNumber && hasNumber && num(p) !== num(m);
    if (!hadNumber && hasNumber) problems.push(`${f} · ${id}: رقم دخل بلا تحقق (n=${num(m)})`);
    else if (numberChanged) problems.push(`${f} · ${id}: الرقم اتغيّر ${num(p)} → ${num(m)} بلا تحقق`);
  }
}
console.log(`مواد اتغيرت في ${base}..HEAD: ${changedMaterials} في ${changedFiles.length} ملف`);
for (const p of problems.slice(0, 20)) console.log(`✗ ${p}`);
if (problems.length > 20) console.log(`… و${problems.length - 20} غيرهم`);
if (!changedFiles.length) {
  console.log("RESULT: NOT_MEASURED — مفيش تغيير في نطاق البوابة (٠ مادة اتغيرت في الكوميت)");
  process.exit(0);
}
if (problems.length) {
  console.log(`RESULT: FAIL — ${problems.length} مادة اخدت رقم بلا source_verified (${changedMaterials} مادة اتغيرت)`);
  process.exit(1);
}
if (!changedMaterials) { console.log("RESULT: NOT_MEASURED — مفيش تغيير في نطاق البوابة (٠ مادة اتغيرت · الملفات المتغيرة مفيهاش مواد)"); process.exit(0); }
console.log(`RESULT: OK — ${changedMaterials} مادة اتغيرت · صفر رقم جديد بلا تحقق`);
