// سجل المصادر الموحّد — الحل بالهوية مش بالرقم.
//
// تلات سجلات، وتلات بادئات، ومفيش رقم بيتشارك:
//   SRC-0001…0033  → src/data/sources.ts        (المنشور، اللي القارئ بيشوفه)
//   REG-900…910    → docs/سجل-SRC.csv            (سجل الكاتب)
//   LIB-1…394      → docs/library-manifest.csv   (بيان المكتبة بالملف والبصمة)
//
// الحل بيرجّع الوثيقة، ومش بيرجّع «رقم». أي كود مش مسجّل بيرجع unresolved=true
// وبيفضل ظاهر — عشان البوابة تحمر عليه بدل ما يتخفي.
import fs from "node:fs";
import path from "node:path";
import { parseCsvLine } from "./csv.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "..");

function readCsv(rel) {
  const p = path.join(ROOT, rel);
  if (!fs.existsSync(p)) return [];
  const lines = fs.readFileSync(p, "utf8").replace(/^\uFEFF/, "").trim().split(/\r?\n/);
  if (!lines.length) return [];
  const head = parseCsvLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).filter((l) => l.trim()).map((l) => {
    const cells = parseCsvLine(l);
    return Object.fromEntries(head.map((h, i) => [h, (cells[i] ?? "").trim()]));
  });
}

function parseSourcesTs() {
  const p = path.join(ROOT, "src", "data", "sources.ts");
  if (!fs.existsSync(p)) return [];
  const text = fs.readFileSync(p, "utf8");
  const out = [];
  const blocks = text.matchAll(/\{\s*srcId:\s*"(SRC-[0-9A-Za-z]+)"([\s\S]*?)\n {2}\},/g);
  const fld = (body, key) => {
    const m = new RegExp(`${key}:\\s*'([^']*)'|${key}:\\s*"([^"]*)"`).exec(body);
    return m ? (m[1] ?? m[2]) : "";
  };
  for (const m of blocks) {
    const body = m[2];
    out.push({
      srcId: m[1],
      title: fld(body, "title"),
      author: fld(body, "author"),
      year: fld(body, "year"),
      libId: fld(body, "libId"),
      libFile: fld(body, "libFile"),
      libSha256: fld(body, "libSha256"),
      libStatus: fld(body, "libStatus") || (fld(body, "internal") === "true" ? "INTERNAL" : ""),
    });
  }
  return out;
}

let cache = null;

export function loadSourcesRegistry() {
  if (cache) return cache;
  const src = parseSourcesTs();
  const reg = readCsv("docs/سجل-SRC.csv");
  const lib = readCsv("docs/library-manifest.csv");

  const bySrc = new Map(src.map((s) => [s.srcId, s]));
  const byReg = new Map(reg.map((r) => [String(r["الكود"] ?? "").trim(), r]));
  const byLib = new Map(lib.map((r) => [String(r.code ?? "").trim(), r]));

  /** تطبيع كود الحلقة إلى بادئة صريحة: SRC-0009 · REG-901 · LIB-93 */
  function normalize(raw) {
    const s = String(raw ?? "").trim();
    if (!s) return null;
    if (/^SRC-/i.test(s)) {
      const bare = s.slice(4);
      if (!/^\d+$/.test(bare)) return null;
      const n = Number(bare);
      return n >= 900 ? `REG-${bare}` : `SRC-${bare.padStart(4, "0")}`;
    }
    if (/^\d+$/.test(s)) {
      const n = Number(s);
      return n >= 900 ? `REG-${s}` : `LIB-${s}`;
    }
    return null;
  }

  function resolve(raw) {
    const label = normalize(raw);
    if (!label) return { label: String(raw ?? ""), unresolved: true, status: "UNRESOLVED" };
    const [kind, num] = label.split("-");
    if (kind === "SRC") {
      const e = bySrc.get(label);
      if (!e) return { label, unresolved: true, status: "UNRESOLVED", register: "sources.ts" };
      return {
        label, register: "sources.ts", title: e.title, author: e.author, year: e.year,
        libId: e.libId || "", libFile: e.libFile || "", libSha256: e.libSha256 || "",
        status: e.libStatus || "UNKNOWN", unresolved: false,
      };
    }
    if (kind === "REG") {
      const r = byReg.get(num);
      if (!r) return { label, unresolved: true, status: "UNRESOLVED", register: "سجل-SRC" };
      return {
        label, register: "سجل-SRC", title: String(r["المصدر"] ?? ""), author: "", year: "",
        libFile: String(r["الملف"] ?? ""), libSha256: "", status: "REGISTERED", unresolved: false,
      };
    }
    const r = byLib.get(num);
    if (!r) return { label, unresolved: true, status: "UNRESOLVED", register: "library-manifest" };
    return {
      label, register: "library-manifest", title: String(r.file ?? "").replace(/\.pdf$/i, ""),
      author: "", year: "", libFile: String(r.file ?? ""), libSha256: String(r.sha256 ?? ""),
      status: "BOUND", unresolved: false,
    };
  }

  cache = { bySrc, byReg, byLib, normalize, resolve, counts: { src: src.length, reg: reg.length, lib: lib.length } };
  return cache;
}

/** تشابه بسيط بين نص الإسناد الحر وعنوان السجل — يكفي لمسك ربط بيشاور على وثيقة تانية. */
const STOP = new Set(["the", "and", "for", "with", "pdf", "part", "vol", "chapter", "manual", "design", "of", "on", "in", "to", "a", "an", "ed"]);
export function tokens(s) {
  return new Set(
    String(s ?? "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w))
  );
}
export function overlap(a, b) {
  // أرقام الوثيقة بتتكسر بالفاصلة («5-818-4» → «58184»)، فالمقارنة بالكلمات لوحدها
  // بتقول «مش متطابق» على وثيقة واحدة. الأولوية للرقم: لو رقم الوثيقة موجود في
  // عنوان السجل (بعد شيل الفواصل) يبقى نفس الوثيقة، مهما اختلفت الصياغة.
  const flat = (s) => String(s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const flatA = flat(a), flatB = flat(b);
  const ids = [...String(a ?? "").matchAll(/\d[\d\s./-]{3,}\d|\d{3,}/g)]
    .map((m) => m[0].replace(/[^0-9]/g, ""))
    .filter((x) => x.length >= 3);
  if (ids.some((id) => flatB.includes(id))) return 1;
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return flatA && flatB && (flatA.includes(flatB) || flatB.includes(flatA)) ? 1 : 0;
  let hit = 0;
  for (const w of A) if (B.has(w)) hit++;
  return hit / A.size;
}
