#!/usr/bin/env node
/**
 * scripts/build-coverage.mjs — يحسب تغطية المنهج من ملفات الحلقات نفسها، وقت البناء.
 * covered = عدد أكواد الوحدات المختلفة اللي أي حلقة بتشاور عليها في content/series/<series>/e<n>.json
 * total   = عدد الوحدات في المنهج (src/data/curriculum.ts)
 * الناتج: src/data/coverage.json — الصفحات بتقراه، ومحدش بيكتب الرقم بإيده.
 */
import fs from "node:fs";
import { parseCsvLine } from "./lib/csv.mjs";
import { computeCoverage } from "./lib/coverage.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

// ── الحساب من القاعدة المشتركة: scripts/lib/coverage.mjs. ممنوع عدّ الوحدات هنا.
const {
  covered, partMissingWork, partDeclaredBoundary, partSourceNotHeld, badPartStatus,
  episodes, seriesSet, referredCodes, missingReferralTargets, dedicated, total, seriesDirs,
} = computeCoverage(ROOT);
const fails0 = missingReferralTargets;
const referred = referredCodes.length;

// ── الوحدات المتغطّاة بالإحالة: بنسمّيها بالكود والعنوان والحلقة اللي بتغطيها،
//    عشان الوحدة اللي مش في units بتاعة أي حلقة تفضل ظاهرة بالاسم مش خارج العدّ.
const referredUnits = [];
{
  const idxPath = path.join(ROOT, "docs/الوحدات-الناقصة.csv");
  const titles = new Map();
  const statuses = new Map();
  if (fs.existsSync(idxPath)) {
    const lines = fs.readFileSync(idxPath, "utf8").replace(/^\uFEFF/, "").split("\n");
    const head = parseCsvLine(lines.shift());
    const ci = head.indexOf("كود الوحدة");
    const ti = head.indexOf("العنوان");
    const si = head.indexOf("الحالة في الفهرس");
    for (const line of lines) {
      if (!line.trim()) continue;
      const cells = parseCsvLine(line);
      if (ci < 0 || ti < 0) continue;
      titles.set(cells[ci], cells[ti]);
      statuses.set(cells[ci], (cells[si] ?? "").trim());
    }
  }
  for (const r of referredCodes) {
    referredUnits.push({ code: r.code, title: titles.get(r.code) ?? "", series: r.series, eps: r.eps, status: statuses.get(r.code) ?? "" });
  }
}

const percentDedicated = total ? Math.round((dedicated.size / total) * 100) : 0;
// معيار أوسع: الوحدة بتتحسب مغطّاة لو حلقة بتشاور عليها (covered) أو ليها حلقة مخصّصة.
const wideSet = new Set([...covered, ...dedicated]);
const percentWide = total ? Math.round((wideSet.size / total) * 100) : 0;

const percent = total ? Math.round((covered.size / total) * 100) : 0;
const out = {
  covered: covered.size,
  partial: partMissingWork.size,
  total,
  percent,
  dedicated: dedicated.size,
  percentDedicated,
  wideCovered: wideSet.size,
  percentWide,
  partialDeclaredBoundary: partDeclaredBoundary.size,
  partialSourceNotHeld: partSourceNotHeld.size,
  basis: "الرقم المعتمد = الحكم المكتوب في الحلقات (part_status = جزئية: missing_work · declared_boundary · source_not_held). part وحده وصف الملف المصدر مش عدّاد تغطية. الحلقة المخصّصة مؤشر وجود، مش تغطية.",
  episodes,
  referred,
  referredUnits,
  series: seriesDirs,
  generated: "scripts/build-coverage.mjs",
};
fs.writeFileSync(path.join(ROOT, "src/data/coverage.json"), JSON.stringify(out, null, 1) + "\n");
console.log(`coverage: ${out.covered}/${out.total} (${percent}%) · حلقة مخصّصة: ${out.dedicated}/${out.total} (${percentDedicated}%) · المعيار الأوسع: ${out.wideCovered}/${out.total} (${out.percentWide}%) · ${partMissingWork.size} وحدة جزئي (شغل ناقص: ${partMissingWork.size} · حدودها معلنة: ${partDeclaredBoundary.size}) · ${partSourceNotHeld.size} وحدة مصدرها مش عندنا · ${episodes} حلقة في ${out.series} سلاسل · ${referred} وحدة بالإحالة (${referredUnits.map((u) => u.code).join(" · ")})`);
if (badPartStatus.length) {
  console.error(`FAIL: part_status بقيمة مش معروفة (${badPartStatus.length}): ${badPartStatus.slice(0, 8).join(" · ")} — القيم المسموحة: missing_work · declared_boundary · source_not_held`);
  process.exit(1);
}
