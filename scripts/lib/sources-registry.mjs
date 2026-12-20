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

/** اسم ملف المانيفست مش عنوان: نشيل الامتداد وكود الصف والشرطات. */
export function prettyFile(file) {
  return String(file ?? "")
    .replace(/\.pdf$/i, "")
    .replace(/^\s*\d{1,3}[\s._-]+/, "")
    .replace(/[_]+/g, " ")
    .replace(/\s*-\s*|(?<=\S)-(?=\S)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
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
      // العنوان من عمود title لو المانيفست بقى فيه (اسم الكتاب/الوثيقة)،
      // وإلا من اسم الملف. الترتيب مقصود: title الأول لأنه اللي القارئ بيدوّر بيه.
      label, register: "library-manifest",
      title: String(r.title ?? "").trim() || prettyFile(r.file),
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
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let hit = 0;
  for (const w of A) if (B.has(w)) hit++;
  return hit / A.size;
}

/** أرقام الوثائق: CPD-74B · 932-F-99-073 · EM 1110-2-2200 · «no. 8» · Part 634 */
export function docIds(s) {
  const text = String(s ?? "");
  const out = new Set();
  for (const m of text.matchAll(/\b(?:no\.?|رقم|الجزء|part|chapter|ch)\.?\s*(\d{1,4})\b/gi)) out.add(m[1]);
  for (const m of text.matchAll(/\b[A-Za-z]{1,6}[\s-]?\d[\dA-Za-z]*(?:[.\-/][\dA-Za-z]+)*/g)) {
    const v = m[0].toUpperCase().replace(/[^0-9A-Z]/g, "");
    if (/^(CH|PART|SEC|VOL|APP)\d+$/.test(v)) continue; // Ch-02 فصل من وثيقة، مش رقم وثيقة
    if (/\d/.test(v) && v.length >= 3) {
      out.add(v);
      // «TM33470MCRP» و«TM33470FM334471…» نفس الرقم: الجزء الأساسي = حروف + أرقام + حرف واحد
      const core = (v.match(/^[A-Z]{0,6}\d+/) || [null])[0];
      if (core && core.length >= 4) out.add(core);
    }
  }
  return out;
}

const LATIN = (s) => new Set([...tokens(s)].filter((w) => /^[a-z0-9]+$/i.test(w) && w.length >= 4));

/**
 * تصنيف الربط تلات حالات، مش اتنين:
 *   match          — رقم وثيقة مشترك، أو تطابق لفظي كافٍ.
 *   mismatch       — الطرفان بيسموا وثيقة برقم/اسم، ومفيش أي رقم مشترك.
 *   not_comparable — نص عربي مقابل اسم ملف لاتيني ومفيش رقم مشترك: مفيش دليل خلاف.
 * القاعدة: مفيش «مخالف» من غير دليل إيجابي على الخلاف.
 */
export function classifyBinding(free, title) {
  const f = String(free ?? "").trim(), t = String(title ?? "").trim();
  if (!f || !t) return "not_comparable";
  const idA = docIds(f), idB = docIds(t);
  // نفس الرقم بصيغتين: «TM33470» و«TM33470FM» — البادئة المشتركة (٤+ حروف) كافية.
  const shared = [...idA].some((x) => idB.has(x)) ||
    [...idA].some((x) => x.length >= 4 && [...idB].some((y) => y.startsWith(x) || x.startsWith(y)));
  if (shared) return "match";
  const ov = overlap(f, t);
  if (ov >= 0.34) return "match";
  const latA = LATIN(f), latB = LATIN(t);
  if (!latA.size || !latB.size) return "not_comparable";
  const sharedWord = [...latA].some((w) => latB.has(w));
  // ملف باسم Part-I_Ch-02 بيمثل فصل من دليل كبير: مش رقم وثيقة مستقلة.
  if (/^\s*(part|ch|chapter|vol|section|appendix)[\s._-]/i.test(t)) return "not_comparable";
  if (idA.size !== idB.size) return sharedWord ? "not_comparable" : "mismatch";
  if (idA.size && idB.size) return "mismatch";
  return sharedWord ? "match" : "not_comparable";
}
