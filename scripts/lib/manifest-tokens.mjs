// قيم محسوبة في البطاقات: {{manifest.rows}} وأخواتها.
// البطاقة اللي بتعدّ المكتبة بتتقادم أول ما المكتبة تكبر، والبوابة مش هتمسكها —
// لأنها بتفحص الاستشهادات مش الأرقام عن الريبو. فالحساب يتعمل وقت البناء من
// نفس الملفات اللي البوابة بتقراها، والقيمة الغلط تبقى مستحيلة مش مكتوبة بإيد.
import fs from "node:fs";
import path from "node:path";

const num = (n) => new Intl.NumberFormat("ar-EG").format(n);
const unquote = (s) => String(s || "").replace(/^"|"$/g, "").replace(/""/g, '"');
const parseCsv = (txt) =>
  txt.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim()).map((l) => {
    const out = []; let cur = "", q = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (q) { if (ch === '"') { if (l[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ",") { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur); return out;
  });

export const TOKEN_NAMES = [
  "manifest.rows", "manifest.distinct_codes", "manifest.pages_sum",
  "manifest.multi_row_codes", "manifest.license_buckets",
];

export function licenseBuckets(root) {
  const p = path.join(root, "docs/license-buckets.csv");
  const rows = parseCsv(fs.readFileSync(p, "utf8")).slice(1);
  const m = new Map();
  for (const r of rows) if (r.length >= 2) m.set(String(r[0]).trim().toLowerCase(), String(r[1]).trim());
  return m;
}

export function buildTokens(root) {
  const man = parseCsv(fs.readFileSync(path.join(root, "docs/source-manifest.csv"), "utf8")).slice(1).filter((r) => r[0] && r[0].trim());
  const head = parseCsv(fs.readFileSync(path.join(root, "docs/source-manifest.csv"), "utf8"))[0].map((x) => x.trim());
  const iPg = head.indexOf("pages"), iPm = head.indexOf("pages_measured"), iLic = head.indexOf("license");
  const codes = new Map();
  let pagesSum = 0;
  const buckets = licenseBuckets(root);
  const licCount = new Map();
  const unknownLicense = [];
  for (const r of man) {
    const code = String(r[0]).trim();
    codes.set(code, (codes.get(code) || 0) + 1);
    pagesSum += Number(r[iPg] || 0) || Number(r[iPm] || 0) || 0;
    const lic = String(r[iLic] || "").trim().toLowerCase();
    const b = buckets.get(lic);
    if (!b) { if (!unknownLicense.includes(lic)) unknownLicense.push(lic); continue; }
    licCount.set(b, (licCount.get(b) || 0) + 1);
  }
  const perVolume = new Map();
  const encRoot = path.join(root, "content/encyclopedia");
  for (const v of fs.existsSync(encRoot) ? fs.readdirSync(encRoot) : []) {
    const vdir = path.join(encRoot, v);
    if (!fs.statSync(vdir).isDirectory()) continue;
    let count = 0; const cited = new Set();
    for (const d of fs.readdirSync(vdir)) {
      const f = path.join(vdir, d, "cards.json");
      if (!fs.existsSync(f)) continue;
      const cards = JSON.parse(fs.readFileSync(f, "utf8")).cards || [];
      count += cards.length;
      for (const c of cards) for (const m of String(c.source_ref || "").matchAll(/كود\s+(\d+)/g)) cited.add(m[1]);
    }
    perVolume.set(v, { count, distinct: cited.size });
  }
  const map = {
    "manifest.rows": num(man.length),
    "manifest.distinct_codes": num(codes.size),
    "manifest.pages_sum": num(pagesSum),
    "manifest.multi_row_codes": num([...codes.values()].filter((n) => n > 1).length),
    "manifest.license_buckets": num(licCount.size),
  };
  return { map, perVolume, licCount, unknownLicense };
}

export function applyTokens(text, tokens) {
  return String(text || "").replace(/\{\{\s*([a-z_.]+)(?:\[([a-z0-9]+)\])?\s*\}\}/gi, (all, name, vol) => {
    if (vol) {
      const v = tokens.perVolume.get(vol);
      if (!v) return all;
      if (name === "cards.count") return num(v.count);
      if (name === "cards.distinct_codes") return num(v.distinct);
      return all;
    }
    const hit = tokens.map[name];
    return hit == null ? all : hit;
  });
}

export function unknownTokens(text) {
  const known = new Set(TOKEN_NAMES);
  const out = [];
  for (const m of String(text || "").matchAll(/\{\{\s*([^}]*)\}\}/g)) {
    const raw = m[1].trim();
    const mm = /^([a-z_.]+)(?:\[([a-z0-9]+)\])?$/i.exec(raw);
    if (!mm) { out.push(raw); continue; }
    const name = mm[1];
    if (mm[2]) { if (!/^cards\.(count|distinct_codes)$/.test(name)) out.push(raw); continue; }
    if (!known.has(name)) out.push(raw);
  }
  return out;
}
