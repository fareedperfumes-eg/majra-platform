#!/usr/bin/env node
/* scripts/check-debt-file-format.mjs — دَين في صيغة غلط = دَين مش موجود.
 * قرار المالك ١٤ ديسمبر ٢٠٢٦: كل ملف دَين بيتكتب بقاعدة وبيتقرأ بقاعدة تانية بيتحوّل
 * لسطور بتتحسب صفر. البوابة بتقرا الملفات بصيغة قارئها، وبتفشل على أي سطر مش مطابق.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const RULES = [
  { file: "docs/needs-source-4h.txt", re: /^V\d+\.\d+\.\d+\s*\|/ },
];
let bad = 0, total = 0;
for (const { file, re } of RULES) {
  const p = path.join(ROOT, file);
  if (!fs.existsSync(p)) continue;
  const lines = fs.readFileSync(p, "utf8").split(/\r?\n/).filter((l) => l.trim());
  const offenders = lines.filter((l) => !re.test(l.trim()));
  total += lines.length;
  console.log(`▶ ${file}: ${lines.length} سطر · ${offenders.length} بصيغة غلط`);
  for (const o of offenders.slice(0, 10)) console.log(`✗ ${file}: «${o.slice(0, 70)}»`);
  bad += offenders.length;
}
if (bad) { console.log(`RESULT: FAIL — ${bad} سطر دَين مش قابل للقراءة`); process.exit(1); }
console.log(`RESULT: OK — ${total} سطر دَين كلهم بصيغة قارئهم`);
