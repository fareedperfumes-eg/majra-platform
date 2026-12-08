#!/usr/bin/env node
// بوابة الإزاحة المتعددة: كود له أكتر من إزاحة لازم يقول إزاحته لكل باب/جزء.
// ونمط تالت: إزاحة بتتغير جوّه الباب الواحد (intra_chapter_drift) — مدى متداخل بإزاحتين.
// اللي بيكسر الصامت: قارئ بياخد `offset` واحد للكود كله، فيدي رقم صح لباب ورقم غلط لباقي الأبواب.
import fs from "node:fs";
import path from "node:path";
import { parseCsvLine } from "./lib/csv.mjs";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = process.cwd();
const CSV = path.join(ROOT, "docs/page-offsets.csv");
if (!fs.existsSync(CSV)) notMeasured("check-offset-multi", "docs/page-offsets.csv مش موجود — مفيش صفوف إزاحة تتقارن");
const raw = fs.readFileSync(CSV, "utf8").replace(/^\uFEFF/, "");
const lines = raw.split(/\r?\n/).filter((l) => l.trim());
if (!lines.length) notMeasured("check-offset-multi", "docs/page-offsets.csv فاضي — مفيش ترويسة ولا صفوف");
const head = parseCsvLine(lines[0]);
const ix = (n) => head.indexOf(n);
for (const col of ["code", "offset", "chapter", "part_kind"]) if (ix(col) < 0) notMeasured("check-offset-multi", `عمود ${col} مش في ترويسة page-offsets.csv — الشكل اتغيّر ومفيش قياس`);
const rows = lines.slice(1).map((l) => {
  const c = parseCsvLine(l);
  return {
    code: String(c[ix("code")] || "").trim(),
    chapter: String(c[ix("chapter")] || "").trim(),
    part: String(c[ix("part_kind")] || "").trim(),
    offset: String(c[ix("offset")] || "").trim(),
    aFrom: /^\d+$/.test(String(c[ix("anchor_from")] || "").trim()) ? Number(c[ix("anchor_from")]) : null,
    aTo: /^\d+$/.test(String(c[ix("anchor_to")] || "").trim()) ? Number(c[ix("anchor_to")]) : null,
    fFrom: /^\d+$/.test(String(c[ix("file_page_from")] || "").trim()) ? Number(c[ix("file_page_from")]) : null,
    fTo: /^\d+$/.test(String(c[ix("file_page_to")] || "").trim()) ? Number(c[ix("file_page_to")]) : null,
    scheme: String(c[ix("scheme")] || "").trim(),
  };
}).filter((r) => r.code);
if (!rows.length) notMeasured("check-offset-multi", "صفر صف بكود في page-offsets.csv — مفيش حاجة تتقارن");

const byCode = new Map();
for (const r of rows) {
  if (!byCode.has(r.code)) byCode.set(r.code, []);
  byCode.get(r.code).push(r);
}

const multi = [];
const bad = [];
const num = (x) => (/^\d+$/.test(String(x || "").trim()) ? Number(x) : null);
for (const [code, rs] of byCode) {
  const offs = new Set(rs.map((r) => r.offset).filter((o) => /^[+-]?\d+$/.test(o)));
  if (offs.size < 2) continue;
  multi.push({ code, offs: offs.size, rows: rs.length });

  // صف مش قادر يتعرف هو لإيه: بلا باب وبلا مدى — أي قارئ هياخده بالترتيب.
  for (const r of rs) {
    if (!/^[+-]?\d+$/.test(r.offset)) continue;
    if (!r.chapter && !r.part && r.aFrom == null && r.fFrom == null)
      bad.push(`كود ${code}: صف إزاحة ${r.offset} بلا باب ولا مدى — مينفعش يتعرف هو لإيه`);

  }
  // مدى متداخل بنفس الباب بإزاحتين = تعارض حقيقي: الصفحة الواقعة في التداخل ليها إزاحتين.
  const groups = new Map();
  for (const r of rs) {
    if (!/^[+-]?\d+$/.test(r.offset)) continue;
    const k = `${r.chapter}|${r.part}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  for (const [k, g] of groups) {
    for (let i = 0; i < g.length; i++)
      for (let j = i + 1; j < g.length; j++) {
        const a = g[i], b = g[j];
        if (a.offset === b.offset) continue;
        const useA = a.aFrom != null && a.aTo != null, useB = b.aFrom != null && b.aTo != null;
        const useF = a.fFrom != null && a.fTo != null && b.fFrom != null && b.fTo != null;
        if (useA && useB && a.aFrom <= b.aTo && b.aFrom <= a.aTo)
          bad.push(`كود ${code}: intra_chapter_drift · «${k}» إزاحتين (${a.offset} · ${b.offset}) على مدى متداخل ${a.aFrom}–${a.aTo} / ${b.aFrom}–${b.aTo} — الصفحات ${Math.max(a.aFrom, b.aFrom)}–${Math.min(a.aTo, b.aTo)} مش قابلة للحساب بإزاحة واحدة`);
        else if (useF && a.fFrom <= b.fTo && b.fFrom <= a.fTo)
          bad.push(`كود ${code}: intra_chapter_drift · «${k}» إزاحتين (${a.offset} · ${b.offset}) على مدى ملف متداخل ${a.fFrom}–${a.fTo} / ${b.fFrom}–${b.fTo} — الصفحات ${Math.max(a.fFrom, b.fFrom)}–${Math.min(a.fTo, b.fTo)} مش قابلة للحساب بإزاحة واحدة`);
      }
  }
}

console.log(`▶ بوابة الإزاحة المتعددة · ${multi.length} كود بأكتر من إزاحة`);
for (const m of multi.slice(0, 12)) console.log(`  كود ${m.code}: ${m.offs} إزاحة على ${m.rows} صف`);
if (bad.length) {
  console.log(`FAIL · ${bad.length} صف مش قادر يتعرف على بابه:`);
  for (const b of bad.slice(0, 15)) console.log("  " + b);
  process.exit(1);
}
console.log("OK · كل كود له أكتر من إزاحة، إزاحاته مربوطة بأبواب/أجزاء مميزة");
