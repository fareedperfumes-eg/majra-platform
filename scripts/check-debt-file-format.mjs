#!/usr/bin/env node
/* scripts/check-debt-file-format.mjs — دَين في صيغة غلط = دَين مش موجود.
 * قرار المالك ١٤ ديسمبر ٢٠٢٦: كل ملف دَين بيتكتب بقاعدة وبيتقرأ بقاعدة تانية بيتحوّل
 * لسطور بتتحسب صفر. البوابة بتقرا الملفات بصيغة قارئها، وبتفشل على أي سطر مش مطابق.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
// القاعدة: صيغة الكاتب = صيغة القارئ. الملفات دي بتتقرا من سكربتات وبتتفلتر،
// فكل واحد له صيغة معتمدة. أي ملف بيتقرا كامل أو بيتحسب كـCSV مش محتاج بوابة صيغة.
const RULES = [
  { file: "docs/needs-source-4h.txt", re: /^V\d+\.\d+\.\d+[a-z]?\s*\|/, reader: "check-encyclopedia.mjs (^V\\d)" },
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
// كل ملف في docs/ بيتقرا من سكربت بيطلع بالاسم وحالته — ملف من غير قاعدة يتقال عليه صريح.
const READERS = ["docs/codemod/code-null.csv","docs/codemod/conflicts.csv","docs/gap-numeric-cards.csv","docs/internal-measure.txt","docs/known-failures.csv","docs/library-manifest.json","docs/license-governor-464.csv","docs/page-offsets.csv","docs/quote-letter-diffs.csv","docs/rights-restricted.json","docs/section-page-counts.csv","docs/section-pages.csv","docs/source-manifest.csv","docs/needs-source-4h.txt"];
const withRule = new Set(RULES.map((r) => r.file));
for (const f of READERS) {
  if (withRule.has(f)) continue;
  const p = path.join(ROOT, f);
  console.log(`  · ${f} — مقروء من سكربت، من غير قاعدة صيغة معلنة${fs.existsSync(p) ? "" : " (الملف مش موجود)"}`);
}
if (bad) { console.log(`RESULT: FAIL — ${bad} سطر دَين مش قابل للقراءة`); process.exit(1); }
console.log(`RESULT: OK — ${total} سطر دَين كلهم بصيغة قارئهم`);
