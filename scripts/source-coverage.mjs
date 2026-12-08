#!/usr/bin/env node
// تغطية المصادر الحقيقية لكل مجلد: البوابة تقيس شكل الإسناد، وهذا يقيس الوثيقة اللي وراه.
import fs from "node:fs";
import { parseCsvLine } from "./lib/csv.mjs";
import path from "node:path";

const root = process.cwd();
const manifest = fs.readFileSync(path.join(root, "docs/source-manifest.csv"), "utf8")
  .replace(/^\uFEFF/, "").split("\n").slice(1).filter(l => l.trim())
  .map(l => parseCsvLine(l)[0].trim());
const manCodes = new Set(manifest);
// كود في المانيفست وله ملف مسجّل (اسم ملف غير فاضي) = مصدر حقيقي
const realCodes = new Set(fs.readFileSync(path.join(root, "docs/source-manifest.csv"), "utf8")
  .replace(/^\uFEFF/, "").split("\n").slice(1).filter(l => l.trim())
  .map(l => parseCsvLine(l)).filter(r => r[0] && String(r[1] || "").trim())
  .map(r => r[0].trim()));

const vols = fs.readdirSync(path.join(root, "content/encyclopedia")).filter(v => /^v\d+$/.test(v)).sort((a, b) => +a.slice(1) - +b.slice(1));
const rows = [];
const fchecked = [];
for (const v of vols) {
  let total = 0, real = 0, circ = 0, gap = 0, internal = 0, other = 0, notClaim = 0, dict = 0;
  const dir = path.join(root, "content/encyclopedia", v);
  for (const ch of fs.readdirSync(dir)) {
    const f = path.join(dir, ch, "cards.json");
    if (!fs.existsSync(f)) continue;
    const cards = JSON.parse(fs.readFileSync(f, "utf8")).cards || [];
    for (const c of cards) {
      total++;
      const r = String(c.source_ref || "").trim();
      const m = r.match(/كود\s*(\d+)/);
      // الكود الأول والنوع بعده: بطاقة «فحص كود N كاملًا» هي أقوى إسناد، مش قياس داخلي بلا مصدر.
      if (/^فحص كود/.test(r) && m && realCodes.has(m[1])) { real++; fchecked.push(`${c.unit_id} (كود ${m[1]})`); }
      else if (/^مش ادعاء/.test(r)) notClaim++;
      else if (/^مفهوم/.test(r)) dict++;
      else if (/^قياس داخلي|^فحص كود/.test(r)) internal++;
      else if (m && realCodes.has(m[1])) real++;
      else if (/^المجلد/.test(r)) circ++;
      else if (/^فجوة/.test(r) || /فُ?حصت|لا مصدر|غير متوفر/.test(r)) gap++;
      else other++;
    }
  }
  const claims = total - notClaim - dict - internal;
  rows.push({ v, total, real, circ, gap, internal, other, notClaim, dict, claims, pct: total ? (real / total) * 100 : 0, realPct: claims > 0 ? (real / claims) * 100 : 0 });
}
const sum = rows.reduce((a, r) => ({ total: a.total + r.total, real: a.real + r.real, circ: a.circ + r.circ, gap: a.gap + r.gap, internal: a.internal + r.internal, other: a.other + r.other, notClaim: a.notClaim + r.notClaim, dict: a.dict + r.dict, claims: a.claims + r.claims }), { total: 0, real: 0, circ: 0, gap: 0, internal: 0, other: 0, notClaim: 0, dict: 0, claims: 0 });
const md = ["# تغطية المصادر الحقيقية", "",
  "قياس: `scripts/source-coverage.mjs`. البطاقة «مسندة لمصدر حقيقي» فقط إذا كان `source_ref` يحمل كودًا له صف في `docs/source-manifest.csv` **وله ملف مسجّل**. «المجلد N · ص X» = إحالة داخلية. عمود **الادعاءات** = البطاقات ناقص (مش ادعاء + مفهوم + قياس داخلي) — الفجوة **داخل** المقام لأنها ادعاء فشل.", "",
  "| المجلد | البطاقات | ادعاءات | مصدر حقيقي | خشنة ٪ | حقيقية ٪ | دائري | فجوة | مش ادعاء | مفهوم | قياس داخلي | غير ذلك |",
  "|---|---|---|---|---|---|---|---|---|---|---|---|",
  ...rows.map(r => `| ${r.v} | ${r.total} | ${r.claims} | ${r.real} | ${r.pct.toFixed(1)} | **${r.realPct.toFixed(1)}** | ${r.circ} | ${r.gap} | ${r.notClaim} | ${r.dict} | ${r.internal} | ${r.other} |`),
  `| **الإجمالي** | **${sum.total}** | **${sum.claims}** | **${sum.real}** | **${((sum.real / sum.total) * 100).toFixed(1)}** | **${((sum.real / sum.claims) * 100).toFixed(1)}** | **${sum.circ}** | **${sum.gap}** | **${sum.notClaim}** | **${sum.dict}** | **${sum.internal}** | **${sum.other}** |`, ""].join("\n");
const fSection = fchecked.length ? ["", "## بطاقات «فحص كود …» المعدودة مصدرًا حقيقيًا", "", "الكود بيتقرأ قبل نوع الوسم: البطاقة اللي بتقول «فحصت الكود كله» سندها الكود نفسه.", "", ...fchecked.map(x => `- ${x}`)].join("\n") : "";
fs.writeFileSync(path.join(root, "docs/source-coverage.md"), md + fSection);
console.log(md);
