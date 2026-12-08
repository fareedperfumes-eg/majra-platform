#!/usr/bin/env node
// فحص جدول الإزاحات نفسه — قبل أي فحص على البطاقات.
// أربع حالات مسموحة لخانة الإزاحة، ولكل حالة شرط استشهاد مختلف:
//   +N / -N / 0   ثابت      ⇒ رقم الصفحة المطبوعة
//   متغيّر        ⇒ رقم الصفحة + اسم القسم/الباب
//   بلا ترقيم     ⇒ اسم البند فقط، ورقم الصفحة ممنوع
//   غير مقيس      ⇒ الكود غير قابل للاستشهاد
// والهوية بالبصمة والحجم، مش بالاسم: اسم مختلف بنفس البصمة = WARN، مش FAIL.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const W = 15;

function parseCsvFile(p) {
  let text = fs.readFileSync(p, "utf8");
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

const norm = (s) => String(s || "").replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
const arDigits = (s) => String(s || "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

const offAll = parseCsvFile(path.join(root, "docs/page-offsets.csv"));
const offRows = offAll.filter((r) => {
  const c = arDigits(String(r[0] || "").trim());
  return c && !c.startsWith("#") && c !== "code";
});

const NUM = /^[+\-\u2212]?\s*\d+$/;
const PDFFORM = /^PDF\s*=\s*المطبوع\s*([+\-\u2212])?\s*\d+$/;
const DECLARED = new Set(["غير مقيس", "غير مقاسة", "متغيّر", "متغير", "بلا ترقيم"]);

function stateOf(cell) {
  const t = norm(cell);
  if (DECLARED.has(t)) return { kind: t === "متغير" ? "متغيّر" : t, delta: null };
  if (NUM.test(t)) return { kind: "ثابت", delta: Number(t.replace(/\u2212/g, "-").replace(/\s+/g, "")) };
  const m = PDFFORM.exec(t);
  if (m) {
    const n = Number(t.replace(/[^\d]/g, ""));
    return { kind: "ثابت", delta: m[1] === "-" || m[1] === "\u2212" ? -n : n };
  }
  return { kind: "bad", delta: null };
}

// ---------- تجميع ----------
const byCode = new Map();
for (const r of offRows) {
  const c = arDigits(String(r[0] || "").trim());
  if (!byCode.has(c)) byCode.set(c, []);
  byCode.get(c).push(r);
}
const manifest = new Map();
{
  // بالاسم مش بالرقم — المانيفست زاد فيه title وlicense_evidence فكل الأعمدة اللي بعده اتزحزحت.
  const mrows = parseCsvFile(path.join(root, "docs/source-manifest.csv"));
  const hdr = (mrows[0] || []).map((x) => String(x).trim());
  const at = (n) => { const i = hdr.indexOf(n); if (i < 0) { console.log(`🔴 المانيفست مافيهوش عمود «${n}» — الأعمدة: ${hdr.join(",")}`); process.exitCode = 1; } return i; };
  const I_CODE = at("code"), I_FILE = at("file"), I_PAGES = at("pages"), I_LIC = at("license"), I_SHA = at("sha256");
  for (const r of mrows.slice(1)) {
    const c = arDigits(String(r[I_CODE] || "").trim());
    if (!c) continue;
    manifest.set(c, { file: String(r[I_FILE] || "").trim(), pages: String(r[I_PAGES] || "").trim(), license: String(r[I_LIC] || "").trim(), sha: String(r[I_SHA] || "").trim() });
  }
}

const codeState = new Map();
for (const [code, rows] of byCode) {
  const states = new Set(rows.map((r) => stateOf(r[3]).kind));
  const deltas = new Set();
  for (const r of rows) { const s = stateOf(r[3]); if (s.delta !== null) deltas.add(s.delta); }
  let kind = "ثابت";
  if (states.has("بلا ترقيم")) kind = "بلا ترقيم";
  else if (states.has("غير مقيس")) kind = states.size === 1 ? "غير مقيس" : "متغيّر";
  else if (states.has("متغيّر") || deltas.size > 1) kind = "متغيّر";
  else if (states.has("bad")) kind = "bad";
  codeState.set(code, { kind, deltas, rows });
}

// ---------- بطاقات ----------
const cited = new Map();
const encRoot = path.join(root, "content/encyclopedia");
const refs = [];
for (const vol of fs.readdirSync(encRoot)) {
  const vdir = path.join(encRoot, vol);
  if (!fs.statSync(vdir).isDirectory()) continue;
  for (const ch of fs.readdirSync(vdir)) {
    const p = path.join(vdir, ch, "cards.json");
    if (!fs.existsSync(p)) continue;
    let d;
    try { d = JSON.parse(fs.readFileSync(p, "utf8")); } catch { continue; }
    for (const c of d.cards || []) {
      const ref = String(c.source_ref || "");
      const codes = [...ref.matchAll(/كود\s*([\d٠-٩]+)/g)].map((m) => arDigits(m[1]).replace(/^0+(?=\d)/, ""));
      if (!codes.length) continue;
      for (const k of codes) {
        if (!cited.has(k)) cited.set(k, new Set());
        cited.get(k).add(`${vol}/${ch}`);
      }
      refs.push({ vol, ch, id: c.unit_id, ref, codes });
    }
  }
}

// ---------- ١. كود مستشهد به ومالوش صف ----------
const noRow = [...cited.keys()].filter((k) => !byCode.has(k)).sort((a, b) => a - b);

// ---------- ٢. خانة إزاحة فيها نص مش إزاحة ----------
const badCell = [];
for (const r of offRows) {
  const s = stateOf(r[3]);
  if (s.kind === "bad") badCell.push({ code: String(r[0]).trim(), doc: String(r[1] || "").slice(0, 45), cell: norm(r[3]).slice(0, 55) });
}

// ---------- ٣. نفس القيمة بصياغتين ----------
const twoPhrasings = [];
for (const [code, rows] of byCode) {
  const seen = new Map();
  for (const r of rows) {
    const s = stateOf(r[3]);
    if (s.delta === null) continue;
    if (!seen.has(s.delta)) seen.set(s.delta, new Set());
    seen.get(s.delta).add(norm(r[3]));
  }
  for (const [delta, forms] of seen) if (forms.size > 1) twoPhrasings.push({ code, delta, forms: [...forms] });
}

// ---------- ٤. كود غير مقيس ومستشهد به ----------
const unmeasured = [];
for (const [code, st] of codeState) {
  if (st.kind !== "غير مقيس") continue;
  if (!cited.has(code)) continue;
  unmeasured.push({ code, chapters: [...cited.get(code)] });
}

// ---------- ٥. «بلا ترقيم»: رقم صفحة ممنوع، واسم البند مطلوب ----------
const noPrint = [];
for (const r of refs) {
  for (const k of r.codes) {
    const st = codeState.get(k);
    if (!st || st.kind !== "بلا ترقيم") continue;
    const pageForm = /·\s*ص\s*[\d٠-٩]/.test(r.ref);
    if (pageForm) noPrint.push(`${r.id}(كود ${k})`);
  }
}

// ---------- ٦. الهوية: بصمة/حجم ----------
const shaMismatch = [];
const nameMismatch = [];
for (const [code, st] of codeState) {
  const m = manifest.get(code);
  if (!m) continue;
  const shas = new Set(st.rows.map((r) => String(r[13] || "").trim()).filter(Boolean));
  if (m.sha && shas.size && !shas.has(m.sha)) shaMismatch.push({ code, manifest: m.sha.slice(0, 12), table: [...shas].map((s) => s.slice(0, 12)).join("/") });
  const files = new Set(st.rows.map((r) => String(r[11] || "").trim()).filter(Boolean));
  if (m.file && files.size && !files.has(m.file)) nameMismatch.push({ code, manifest: m.file, table: [...files][0] });
}

// ---------- التقرير ----------
const L = [];
L.push(`صفوف الجدول: ${offRows.length} · أكواد: ${byCode.size} · أكواد مستشهد بها: ${cited.size}`);
L.push(`١. مستشهد به بلا صف: ${noRow.length}${noRow.length ? " — " + noRow.slice(0, 12).join(" · ") : ""}`);
L.push(`٢. خانة إزاحة فيها نص مش إزاحة: ${badCell.length}`);
for (const b of badCell.slice(0, 25)) L.push(`   كود ${b.code} · ${b.doc} · «${b.cell}»`);
if (badCell.length > 25) L.push(`   … و${badCell.length - 25}`);
L.push(`٣. نفس القيمة بصياغتين: ${twoPhrasings.length}`);
for (const t of twoPhrasings.slice(0, 10)) L.push(`   كود ${t.code} (${t.delta}): ${t.forms.map((f) => "«" + f + "»").join(" مقابل ")}`);
L.push(`٤. كود «غير مقيس» ومستشهد به: ${unmeasured.length}`);
for (const u of unmeasured.slice(0, 10)) L.push(`   كود ${u.code} — ${u.chapters.slice(0, 4).join(" · ")}${u.chapters.length > 4 ? " …" : ""}`);
L.push(`٥. «بلا ترقيم» باستشهاد برقم صفحة: ${noPrint.length}${noPrint.length ? " — " + noPrint.slice(0, 10).join(" · ") : ""}`);
L.push(`٦أ. بصمة مختلفة عن المانيفست: ${shaMismatch.length}`);
for (const s of shaMismatch.slice(0, 10)) L.push(`   كود ${s.code}: مانيفست ${s.manifest} · جدول ${s.table}`);
L.push(`٦ب. اسم مختلف بنفس البصمة (WARN + filename-mismatches): ${nameMismatch.length}`);
for (const s of nameMismatch.slice(0, 10)) L.push(`   كود ${s.code}: مانيفست «${s.manifest}» · جدول «${s.table}»`);

if (nameMismatch.length) {
  const lines = ["code,manifest_file,table_file", ...nameMismatch.map((s) => `${s.code},"${s.manifest}","${s.table}"`)];
  fs.writeFileSync(path.join(root, "docs/filename-mismatches.csv"), "\ufeff" + lines.join("\n") + "\n");
}

// ---------- الفحص بين الملفين: كل كود في الإزاحات له صف مانيفست، والعكس ----------
const offCodes = new Set(byCode.keys());
const manCodes = new Set(manifest.keys());
const rowNoManifest = [...offCodes].filter((c) => !manCodes.has(c)).sort((a, b) => Number(a) - Number(b));
const manNoRow = [...manCodes].filter((c) => !offCodes.has(c)).sort((a, b) => Number(a) - Number(b));
L.push(`٧أ. صف إزاحة بلا صف مانيفست: ${rowNoManifest.length}${rowNoManifest.length ? " — " + rowNoManifest.slice(0, 15).join(" · ") : ""}`);
L.push(`٧ب. صف مانيفست بلا صف إزاحة (WARN — وثيقة مسجلة بلا قياس): ${manNoRow.length}${manNoRow.length ? " — " + manNoRow.slice(0, 15).join(" · ") : ""}`);

// نفس البصمة بكودين وعدد صفوف إزاحة مختلف = واحد منهم ناقص. فشل، مش تحذير.
const bySha = new Map();
for (const [code, rows] of byCode) {
  const shas = new Set(rows.map((r) => String(r[13] || "").trim()).filter((x) => /^[0-9a-fA-F]{64}$/.test(x)));
  for (const sh of shas) { if (!bySha.has(sh)) bySha.set(sh, []); bySha.get(sh).push({ code, n: rows.length }); }
}
const shaRowCountMismatch = [];
for (const [sh, list] of bySha) {
  if (list.length < 2) continue;
  const counts = new Set(list.map((x) => x.n));
  if (counts.size > 1) shaRowCountMismatch.push(`${list.map((x) => x.code + "(" + x.n + ")").join(" · ")}`);
}
L.push(`٦ج. نفس البصمة بعدد صفوف إزاحة مختلف: ${shaRowCountMismatch.length}${shaRowCountMismatch.length ? " — " + shaRowCountMismatch.slice(0, 8).join(" | ") : ""}`);

const fail = shaRowCountMismatch.length + rowNoManifest.length + noRow.length + badCell.length + twoPhrasings.length + unmeasured.length + noPrint.length + shaMismatch.length;
console.log(L.join("\n"));
// خط الأساس: الحالات المعروفة بعددها بتتطبع كل بناء، والزيادة بس هي اللي بتفشل.
let base = null;
try {
  const gs = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/gate-status.json"), "utf8"));
  base = gs.baselines?.["check-offsets"]?.fail ?? null;
} catch { /* مفيش خط أساس: كل حالة جديدة */ }
const over = base === null ? fail : Math.max(0, fail - base);
console.log(fail
  ? `RESULT: FAIL (${fail} · خط الأساس ${base === null ? "غير معروف" : base} · جديد ${over})`
  : `RESULT: OK${nameMismatch.length ? ` — ${nameMismatch.length} WARN` : ""}`);
process.exit(over ? 1 : 0);
