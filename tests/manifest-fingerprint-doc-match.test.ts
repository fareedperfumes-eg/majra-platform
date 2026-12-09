// بند ٣ في check-manifest-fingerprint: المطابقة على (code, doc) مش على code لوحده.
//
// الحالة اللي كسرت البناء: كود 172 بقى عليه صف إزاحات بيوصف الطبعة الأولى ومانيفست
// بيوصف الطبعة التانية — الاتنين صح، والبوابة كانت بتسميه تعارض.
// والحالة اللي البوابة موجودة عشانها: نفس الوثيقة (نفس الاسم) ببصمتين مختلفتين.
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test, expect } from "vitest";

const SCRIPT = resolve("scripts/check-manifest-fingerprint.mjs");

// شجرة مؤقتة فيها docs + scripts بس: السكربت بيحسب ROOT من مكانه، فبننسخه جوّه.
function fixture(mutate?: (csv: string) => string) {
  const dir = mkdtempSync(join(tmpdir(), "fp-"));
  cpSync("docs", join(dir, "docs"), { recursive: true });
  cpSync("scripts", join(dir, "scripts"), { recursive: true });
  if (mutate) {
    const p = join(dir, "docs", "page-offsets.csv");
    writeFileSync(p, mutate(readFileSync(p, "utf8")));
  }
  try {
    const out = execFileSync("node", [join(dir, "scripts", "check-manifest-fingerprint.mjs")], {
      cwd: dir,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
    return { code: 0, out };
  } catch (e: any) {
    return { code: e.status ?? 1, out: String(e.stdout || "") };
  }
}

test("كود بوثيقتين مختلفتين (172) — يعدّي ويعلن الفرق", () => {
  const r = fixture();
  expect(r.out).not.toMatch(/FAIL ٣/);
  expect(r.out).toMatch(/وثيقة غير اللي المانيفست بيسجّلها/);
  expect(r.code).toBe(0);
});

test("نفس الوثيقة ببصمتين مختلفتين — يفشل", () => {
  // نخلي اسم ملف صف 172 هو نفس اسم ملف المانيفست ونسيب بصمته = نفس الوثيقة ببصمة تانية.
  const r = fixture((csv) =>
    csv.replace(/172-USBR-Desalting-and-Water-Treatment-Membrane-Manual-1stEd-1995\.pdf/g, "172-USBR-Desalting-and-Water-Treatment-Membrane-Manual.pdf"),
  );
  expect(r.out).toMatch(/FAIL ٣/);
  expect(r.code).not.toBe(0);
});
