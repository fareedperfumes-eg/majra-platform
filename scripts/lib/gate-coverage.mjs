/**
 * سطر تغطية منظّم للبوابات: الأرقام في حقول، والنص للبني آدمين.
 * الـwrapper بيقرا COVERAGE مش الجُمل — لأن كل regex على جملة بيتكسر لما الصياغة تتغيّر.
 * بنكتب بـfs.writeSync(1) لأن process.exit بعد console.log بيقصّ المخرجات.
 * ملاحظة: الملف ده للبوابات. scripts/lib/coverage.mjs ملف تاني بيبني تغطية المنصة — متخلطهمش.
 */
import { writeSync } from "node:fs";

export function emitCoverage({ gate, measured, total, status = "ok", reason = "" }) {
  const m = Number.isFinite(measured) ? measured : null;
  const t = Number.isFinite(total) ? total : null;
  const st = m === null || t === null ? "not_measured" : status;
  writeSync(1, "COVERAGE " + JSON.stringify({ gate, measured: m, total: t, status: st, reason }) + "\n");
}
