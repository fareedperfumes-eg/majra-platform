#!/usr/bin/env node
/**
 * scripts/gen-page-offsets.mjs — يولد جدول الإزاحات من docs/page-offsets.csv.
 * المصدر الوحيد للبيانات هو الـCSV (سطر لكل إزاحة: كود + فصل + إزاحة + دليل + حالة).
 * المخرَج: docs/PAGE-OFFSETS-TABLE.md
 * الاستخدام: node scripts/gen-page-offsets.mjs [--check]
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CSV = path.join(ROOT, "docs/page-offsets.csv");
const OUT = path.join(ROOT, "docs/PAGE-OFFSETS-TABLE.md");

function parseCsv(text) {
  const rows = [];
  let cur = [], field = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ",") { cur.push(field); field = ""; }
    else if (c === "\n") { cur.push(field); rows.push(cur); cur = []; field = ""; }
    else if (c !== "\r") field += c;
  }
  if (field || cur.length) { cur.push(field); rows.push(cur); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

// سطور التعريف اللي بتبدأ بـ# مش صفوف بيانات (اصطلاح عمود «الإزاحة»)
const rows = parseCsv(fs.readFileSync(CSV, "utf8").split("\n").filter((l) => !l.trimStart().startsWith("#")).join("\n"));
const head = rows.shift().map((h) => h.trim());
const recs = rows.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? "").trim()])));

const STATUS_ORDER = { "مصحح": 0, "متحقق": 1, "غير متحقق": 2, "": 3 };
recs.sort((a, b) => (Number(a.code) - Number(b.code)) || (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3));

const esc = (s) => String(s || "").replace(/\|/g, "\\|");
const lines = [];
lines.push("# جدول الإزاحات — مولّد من `docs/page-offsets.csv`");
lines.push("");
lines.push("**متولّد آليًا — متعدّلش السطور بإيدك. عدّل الـCSV وأعد التوليد.**");
lines.push("");
lines.push("| الكود | الوثيقة | الفصل | الإزاحة | الدليل | الحالة | المصدر |");
lines.push("|---|---|---|---|---|---|---|");
for (const r of recs) {
  lines.push(`| ${esc(r.code)} | ${esc(r.doc)} | ${esc(r.chapter)} | ${esc(r.offset)} | ${esc(r.evidence)} | ${esc(r.status || "غير متحقق")} | ${esc(r.source || "writer")} |`);
}
const tally = recs.reduce((m, r) => { const k = r.status || "غير متحقق"; m[k] = (m[k] || 0) + 1; return m; }, {});
lines.push("");
lines.push(`**الإجمالي: ${recs.length} صف** — ` + Object.entries(tally).map(([k, v]) => `${k}: ${v}`).join(" · "));
const out = lines.join("\n") + "\n";

if (process.argv.includes("--check")) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
  if (cur !== out) { console.error("✗ PAGE-OFFSETS-TABLE.md مش مطابق للـCSV — أعد التوليد"); process.exit(1); }
  console.log("✓ مطابق");
} else {
  fs.writeFileSync(OUT, out, "utf8");
  console.log(`نجح: ${recs.length} صف → docs/PAGE-OFFSETS-TABLE.md`);
}
