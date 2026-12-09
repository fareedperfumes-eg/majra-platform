// اختبار حالة «متناقض» (contradicted) في بوابة الموسوعة.
// الحالة اللي اتكشفت في كود 172: سطر الإزاحة بيقول no_printed_numbering،
// وملف إعادة الترقيم بيفترض ترقيم مطبوع. قبل إضافة المفردة كانت الحالة
// تطلع ٤ فصول حمرا (FAIL) لأن البوابة ما كانتش تعرف الكلمة.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test, expect } from "vitest";

test("contradicted مقبولة كحالة إزاحة — مش فشل", () => {
  const csv = readFileSync("docs/page-offsets.csv", "utf8");
  const hasContradicted = /(^|\n)172,[^\n]*contradicted/.test(csv);
  // البوابة بتخرج 1 لما فيه فشل — بنقرا stdout بتاعها برضه، لأن السؤال هنا
  // «هل الحالة اتعرفت؟» مش «هل البوابة خضرا؟».
  let out = "";
  try {
    out = execFileSync("node", ["scripts/check-encyclopedia.mjs"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  } catch (e: any) {
    out = String(e.stdout || "");
  }
  expect(out).toMatch(/حالات غير معروفة في page-offsets: 0/);
  expect(out).not.toContain("أكواد بلا أي صف إزاحة");
  if (hasContradicted) expect(out).not.toContain("هوية ملف غلط");
}, 240000);
