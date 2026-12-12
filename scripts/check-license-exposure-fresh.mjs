#!/usr/bin/env node
/**
 * check-license-exposure-fresh.mjs — بوابة النضارة لمسار الترخيص.
 *
 * قرار المالك (١٢ ديسمبر ٢٠٢٦): «تفشل، مش تطبع». الملفات المنشورة
 * (docs/license-exposure.csv · docs/license-exposure.md · عمود license في المانيفست)
 * لازم تكون هي نفسها اللي السكربت بيطلعها دلوقتي. أي فرق = FAIL، مش ملاحظة.
 *
 * الطريقة: بنشغّل نفس السكربتات بوضع --check (بتحسب وتقارن وما بتكتبش)،
 * فالبوابة مبتعيدش تنفيذ منطق التوليد — بتقرا نفس المصدر اللي البناء بيقرا منه.
 *
 * الاختبار: `--selftest` بيشغّل الفحص على نسخة معدّلة عمدًا في مجلد مؤقت،
 * وبيتأكد إن الانحراف المزروع بيترصد.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const GATES = [
  { name: "عمود license في المانيفست", script: "scripts/gen-manifest-license.mjs" },
  { name: "license-exposure.csv/.md", script: "scripts/gen-license-exposure.mjs" },
];

function runCheck(script, cwd) {
  try {
    execFileSync(process.execPath, [path.join(cwd, script), "--check"], {
      cwd,
      stdio: "pipe",
      env: { ...process.env, NODE_OPTIONS: "" },
    });
    return { ok: true, out: "" };
  } catch (e) {
    return { ok: false, out: String(e.stderr || e.stdout || e.message || "").trim() };
  }
}

function selftest() {
  // نسخة مؤقتة: بنزوّد سطر في المانيفست عمدًا، والمفروض الفحص يرصد الانحراف.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lic-fresh-"));
  for (const p of ["scripts", "docs", "src/data"]) {
    fs.cpSync(path.join(ROOT, p), path.join(tmp, p), { recursive: true });
  }
  for (const f of ["package.json"]) fs.cpSync(path.join(ROOT, f), path.join(tmp, f));
  const man = path.join(tmp, "docs/source-manifest.csv");
  const before = fs.readFileSync(man, "utf8");
  fs.writeFileSync(man, before.replace(/(\n)([^\n]*?,[^\n]*?)(\n)/, "$1$2 ,\n"), "utf8");
  const bad = runCheck("scripts/gen-manifest-license.mjs", tmp);
  fs.writeFileSync(man, before, "utf8");
  const good = runCheck("scripts/gen-manifest-license.mjs", tmp);
  fs.rmSync(tmp, { recursive: true, force: true });
  const pass = !bad.ok && good.ok;
  console.log(good.ok ? "✓ نسخة مطابقة عدّت" : "✗ نسخة مطابقة اترفضت: " + good.out.slice(0, 200));
  console.log(!bad.ok ? "✓ انحراف مزروع اترصد" : "✗ الانحراف المزروع مااتقفش");
  console.log(pass ? "RESULT: OK — البوابة بترصد الملف المتأخر" : "RESULT: FAIL — الاختبار مقلوب");
  return pass ? 0 : 1;
}

function main() {
  if (process.argv.includes("--selftest")) return selftest();
  let bad = 0;
  for (const g of GATES) {
    const r = runCheck(g.script, ROOT);
    if (r.ok) {
      console.log(`OK   ${g.name}`);
    } else {
      bad += 1;
      console.log(`FAIL ${g.name}`);
      if (r.out) console.log("     " + r.out.split("\n").slice(0, 6).join("\n     "));
    }
  }
  if (bad) {
    console.log(`RESULT: FAIL — ${bad} من ${GATES.length} ملف منشور مش هو اللي السكربت بيطلعه (شغّل: npm run license:sync وارفع الناتج)`);
    return 1;
  }
  console.log(`RESULT: OK — ${GATES.length} من ${GATES.length} ملف منشور بيتعاد إنتاجه من الحاكم بنفس البايتات`);
  return 0;
}

process.exit(main());
