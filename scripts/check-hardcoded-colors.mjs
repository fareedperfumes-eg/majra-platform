#!/usr/bin/env node
/**
 * بوابة الألوان المتثبتة في الـclassName.
 *
 * السبب: بطاقة «مفهوم» في فصل البرك كان نصها `text-[#1f2937]` — لون نص للثيم
 * الفاتح متثبت في الكود. على الكارت الغامق (#0B1F33) طلع التباين ١.١٤:١،
 * يعني النص مش مقروء خالص، وأي قارئ بيفتح الثيم الغامق بيشوف بطاقة فاضية.
 * التوكنز في src/styles/tokens.css بتتبدّل مع الثيم؛ الرقم الثابت لأ.
 *
 * بترفض: أي hex (#rgb · #rrggbb · #rrggbbaa) جوّه className، في أي أداة
 * (text- · bg- · border- · decoration- · ring- · fill- · stroke- · shadow-).
 *
 * Usage:
 *   node scripts/check-hardcoded-colors.mjs            # الفحص على src
 *   node scripts/check-hardcoded-colors.mjs --selftest # يثبت إن البوابة بتفشل فعلًا
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");
const EXTS = new Set([".tsx", ".ts", ".jsx", ".js", ".css", ".mdx"]);

/** التوكن المطلوب حسب الأداة اللي اللون اتحط فيها. */
const TOKEN_FOR = [
  [/\btext-\[/, "text-ink (أو text-muted للنص الثانوي · text-accent-strong للروابط)"],
  [/\bbg-\[/, "bg-surface (أو bg-page · bg-surface-2 · bg-accent)"],
  [/\bborder-\[/, "border-line (أو border-line-strong)"],
  [/\bdecoration-\[/, "decoration-line-strong"],
  [/\bring-\[/, "ring-ring"],
  [/\bfill-\[/, "fill-ink (أو fill-accent)"],
  [/\bstroke-\[/, "stroke-line"],
];

const HEX_IN_CLASS = /\b(text|bg|border|decoration|ring|fill|stroke|shadow|from|via|to)-\[#[0-9a-fA-F]{3,8}\]/g;

function scanText(text, file) {
  const hits = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    HEX_IN_CLASS.lastIndex = 0;
    let m;
    while ((m = HEX_IN_CLASS.exec(line))) {
      const token = TOKEN_FOR.find(([re]) => re.test(m[0]));
      hits.push({
        file,
        line: i + 1,
        literal: m[0],
        token: token ? token[1] : "التوكن المقابل من tokens.css",
        excerpt: line.trim().slice(0, 140),
      });
    }
  }
  return hits;
}

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "node_modules" || e.name.startsWith(".")) continue;
      walk(p, out);
    } else if (EXTS.has(path.extname(e.name))) out.push(p);
  }
  return out;
}

function report(hits, filesScanned) {
  if (!hits.length) {
    console.log(`RESULT: OK — 0 لون ثابت في className · ${filesScanned} ملف مفحوص`);
    return 0;
  }
  console.log(`✗ ${hits.length} لون ثابت في className · ${filesScanned} ملف مفحوص`);
  for (const h of hits) {
    console.log(`  ${path.relative(ROOT, h.file)}:${h.line} · ${h.literal}`);
    console.log(`     البديل المطلوب: ${h.token}`);
    console.log(`     السطر: ${h.excerpt}`);
  }
  console.log(`RESULT: FAIL — ${hits.length} لون ثابت (المطلوب توكن من src/styles/tokens.css)`);
  return 1;
}

if (process.argv.includes("--selftest")) {
  const dirty = `<p className="mt-2 text-[15px] text-[#1f2937]">x</p>\n<div className="bg-[#fff] border-[#0B1F33]"/>\n`;
  const clean = `<p className="mt-2 text-[15px] text-ink">x</p>\n<div className="bg-surface border-line"/>\n`;
  const bad = scanText(dirty, "selftest-dirty.tsx");
  const ok = scanText(clean, "selftest-clean.tsx");
  const pass = bad.length === 3 && ok.length === 0;
  console.log(`selftest: dirty ${bad.length}/3 · clean ${ok.length}/0 · ${pass ? "PASS" : "FAIL"}`);
  if (!pass) {
    console.log("RESULT: FAIL — البوابة مش شايفة المخالفة، مش مسموح تعتمد عليها");
    process.exit(1);
  }
  console.log("RESULT: OK — البوابة بتفشل على المخالفة وبتعدّي النظيف (selftest)");
  process.exit(0);
}

if (!fs.existsSync(SRC)) {
  console.log("RESULT: NOT_MEASURED — مفيش مجلد src، مفيش حاجة تتقاس");
  process.exit(0);
}

const files = walk(SRC);
const hits = files.flatMap((f) => scanText(fs.readFileSync(f, "utf8"), f));
process.exit(report(hits, files.length));
