#!/usr/bin/env node
/**
 * scripts/numbers-audit.mjs — جرد أرقام كل صفحات out/.
 * الصفحات اللي ليها فحص آلي في check-numbers = «متحقق».
 * أي صفحة فيها أرقام مطبوعة ومالهاش فحص = «غير متحقق» (بتتكتب في ملف للمراجعة).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "out");
const VERIFIED = ["lectures", "projects", "cards", "shelf", "bank", "references", "glossary", "topics", "search"];

const pages = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".html")) pages.push(p);
  }
})(OUT);

const rows = [];
for (const p of pages) {
  const rel = path.relative(OUT, p).replace(/index\.html$/, "").replace(/\.html$/, "");
  const html = fs.readFileSync(p, "utf8").replace(/<script[\s\S]*?<\/script>/g, " ");
  const nums = [...html.matchAll(/[٠-٩]+/g)].map((m) => m[0]);
  const top = rel.split("/")[1] ?? "";
  const verified = VERIFIED.some((v) => rel.startsWith(v)) || (rel === "" && false);
  rows.push({ page: rel || "/", numbers: nums.length, verified });
}

const unverified = rows.filter((r) => !r.verified && r.numbers > 0).sort((a, b) => b.numbers - a.numbers);
const verified = rows.filter((r) => r.verified);
fs.writeFileSync(
  path.join(ROOT, "reports", "majra-numbers-audit.txt"),
  [
    `صفحات فيها أرقام: ${rows.filter((r) => r.numbers > 0).length} من ${rows.length}`,
    `متحقق آليًا: ${verified.length}`,
    `غير متحقق: ${unverified.length}`,
    "",
    "الصفحات غير المتحققة (بعدد الأرقام المطبوعة):",
    ...unverified.map((r) => `${r.numbers}\t/${r.page}`),
  ].join("\n")
);
console.log(
  JSON.stringify({
    pages: rows.length,
    withNumbers: rows.filter((r) => r.numbers > 0).length,
    verified: verified.length,
    unverified: unverified.length,
    topUnverified: unverified.slice(0, 8).map((r) => `/${r.page}: ${r.numbers}`),
  })
);
