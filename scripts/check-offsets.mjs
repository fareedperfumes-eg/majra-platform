#!/usr/bin/env node
// فحص جدول الإزاحات نفسه — قبل أي فحص على البطاقات.
// أربعة أعطال في ساعة كلهم من نفس الجدول: صف ناقص (277) · دليل في خانة الإزاحة (142)
// · نفس الإزاحة بصياغتين (255) · إسناد في خانة الرقم (70). الفحص يمنع تكرارهم.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const CSV = path.join(root, "docs/page-offsets.csv");
const W = 15;

function parseCsv(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const rows = [];
  let cur = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") { cur.push(f); f = ""; }
    else if (c === "\r") { /* skip */ }
    else if (c === "\n") { cur.push(f); f = ""; rows.push(cur); cur = []; }
    else f += c;
  }
  if (f !== "" || cur.length) { cur.push(f); rows.push(cur); }
  return rows.map((r) => ([...r, ...Array(W).fill("")]).slice(0, W));
}

const all = parseCsv(fs.readFileSync(CSV, "utf8"));
const header = all.find((r) => String(r[0] || "").trim() === "code");
const data = all.filter((r) => {
  const c = String(r[0] || "").trim();
  return c && !c.startsWith("#") && c !== "code";
});

// الصيغ المقبولة لخانة الإزاحة. «غير مقيس» حالة معلنة مسموحة (صف معلّق أنضف من صف
// فيه إسناد في خانة الرقم)، وأي نص تاني FAIL.
const NUM = /^[+\-\u2212]?\s*\d+$/;
const PDFFORM = /^PDF\s*=\s*المطبوع\s*([+\-\u2212])?\s*\d+$/;
const DECLARED = /^غير مقيس(ة|ة|)?$/;

function norm(s) {
  return String(s || "").replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
}
function deltaOf(cell) {
  const t = norm(cell);
  if (DECLARED.test(t)) return { kind: "declared", delta: null };
  if (NUM.test(t)) return { kind: "num", delta: Number(t.replace(/[\u2212]/g, "-").replace(/\s+/g, "")) };
  const m = PDFFORM.exec(t);
  if (m) {
    const n = Number(t.replace(/[^\d]/g, ""));
    return { kind: "pdf", delta: m[1] === "-" || m[1] === "\u2212" ? -n : n };
  }
  return { kind: "bad", delta: null };
}

// ---------- ١. أي كود بيستشهد بيه أي فصل ومالوش صف ----------
const codes = new Set(data.map((r) => String(r[0] || "").trim()));
const cited = new Map(); // code -> [chapter]
const encRoot = path.join(root, "content/encyclopedia");
for (const vol of fs.existsSync(encRoot) ? fs.readdirSync(encRoot) : []) {
  const vdir = path.join(encRoot, vol);
  if (!fs.statSync(vdir).isDirectory()) continue;
  for (const ch of fs.readdirSync(vdir)) {
    const p = path.join(vdir, ch, "cards.json");
    if (!fs.existsSync(p)) continue;
    let d;
    try { d = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
    for (const c of d.cards || []) {
      for (const m of String(c.source_ref || "").matchAll(/كود\s*(\d+)/g)) {
        const k = String(Number(m[1]));
        if (!cited.has(k)) cited.set(k, new Set());
        cited.get(k).add(`${vol}/${ch}`);
      }
    }
  }
}
const missing = [...cited.keys()].filter((k) => !codes.has(k)).sort((a, b) => a - b);

// ---------- ٢. خانة الإزاحة لازم تكون إزاحة ----------
const badCell = [];
for (const r of data) {
  const v = deltaOf(r[3]);
  if (v.kind === "bad") badCell.push({ code: r[0].trim(), doc: String(r[1] || "").slice(0, 50), cell: norm(r[3]).slice(0, 60), status: norm(r[5]) });
}

// ---------- ٣. نفس الكود بنفس القيمة بصياغتين ----------
const byCode = new Map();
for (const r of data) {
  const k = r[0].trim();
  if (!byCode.has(k)) byCode.set(k, []);
  byCode.get(k).push(r);
}
const twoPhrasings = [];
for (const [code, rs] of byCode) {
  const seen = new Map(); // delta -> raw set
  for (const r of rs) {
    const v = deltaOf(r[3]);
    if (v.delta === null) continue;
    if (!seen.has(v.delta)) seen.set(v.delta, new Set());
    seen.get(v.delta).add(norm(r[3]));
  }
  for (const [delta, raws] of seen) {
    if (raws.size > 1) twoPhrasings.push({ code, delta, forms: [...raws] });
  }
}

// ---------- التقرير ----------
const lines = [];
lines.push(`صفوف الجدول: ${data.length} · أكواد: ${codes.size} · أكواد مستشهد بها: ${cited.size}`);
lines.push(`١. أكواد مستشهد بها بلا صف إزاحة: ${missing.length}${missing.length ? " — " + missing.slice(0, 12).join(" · ") : ""}`);
lines.push(`٢. صفوف خانة الإزاحة فيها نص مش إزاحة: ${badCell.length}`);
for (const b of badCell.slice(0, 40)) lines.push(`   كود ${b.code} · ${b.doc} · «${b.cell}» · ${b.status}`);
if (badCell.length > 40) lines.push(`   … و${badCell.length - 40}`);
lines.push(`٣. أكواد بنفس القيمة بصياغتين: ${twoPhrasings.length}`);
for (const t of twoPhrasings.slice(0, 20)) lines.push(`   كود ${t.code} (${t.delta}): ${t.forms.map((f) => "«" + f + "»").join(" مقابل ")}`);

const fail = missing.length + badCell.length + twoPhrasings.length;
console.log(lines.join("\n"));
console.log(fail ? `RESULT: FAIL (${fail})` : "RESULT: OK");
process.exit(fail ? 1 : 0);
