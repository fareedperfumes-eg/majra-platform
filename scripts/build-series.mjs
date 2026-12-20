#!/usr/bin/env node
/**
 * scripts/build-series.mjs — يولّد بيانات السلاسل من content/series/ إلى:
 *   public/legacy/data/series.js  (window.SERIES للصفحات القديمة)
 *   src/data/series.ts            (النسخة اللي بيقراها الموقع الحيّ)
 * المصدر الوحيد للتأليف هو content/series/*.json، والملفان دول مخرجات.
 */
import fs from "node:fs";
import { parseCsvLine } from "./lib/csv.mjs";
import path from "node:path";
import { ROOT, readSeasons } from "./lib-series.mjs";
import { loadSourcesRegistry, classifyBinding } from "./lib/sources-registry.mjs";

const SOURCES = loadSourcesRegistry();

/** بلوك مصادر الحلقة: كل كود بيتحل لاسم وثيقة من سجله، والتطابق النصي بيتقاس مش بيتفترض. */
function sourcesOf(ep) {
  const map = new Map();
  for (const x of ep.numbers ?? []) {
    const ext = String(x.external_source ?? "").trim();
    const raw = /^SRC-/i.test(ext) ? ext : x.code;
    if (raw == null || String(raw).trim() === "") continue;
    const r = SOURCES.resolve(raw);
    if (!r.label) continue;
    if (!map.has(r.label)) map.set(r.label, { ...r, pages: new Set(), free: new Set(), full: new Set() });
    const e = map.get(r.label);
    if (x.page != null && String(x.page).trim() !== "") e.pages.add(String(x.page).trim());
    const srcText = String(x.src ?? "").replace(/^\s*SRC-\d+\s*·\s*/, "").trim();
    const free = srcText.split("—")[0].trim();
    if (free) e.free.add(free);
    if (srcText) e.full.add(srcText);
  }
  return [...map.values()]
    .map((e) => {
      const freeText = [...e.free][0] ?? "";
      const fullText = [...e.full][0] ?? freeText;
      const title = e.title ?? "";
      // اسم الملف في المانيفست بيبدأ بكود الصف نفسه («245-...»، «99-...») — الكود مش رقم وثيقة.
      const cleanTitle = String(title).replace(/^\s*\d{1,3}[\s-]+/, "");
      // المقارنة بالنص الكامل مش بالجزء الأول: اسم الفصل بيجي بعد الشرطة
      // («Continuum Mechanics — ... (Incompressible Non-Newtonian Fluid Flows)»).
      // القاعدة: التطابق بيفوز — الخلاف لازم يبان في الجزء الأول والكامل،
      // عشان اسم الفصل بعد الشرطة ميبقاش سبب اتهام بالغلط.
      const b1 = classifyBinding(freeText, cleanTitle);
      const b2 = classifyBinding(fullText, cleanTitle);
      const binding = e.unresolved
        ? "unresolved"
        : b1 === "match" || b2 === "match"
          ? "match"
          : b1 === "mismatch" || b2 === "mismatch"
            ? "mismatch"
            : "not_comparable";
      const mismatch = binding === "mismatch";
      return {
        label: e.label,
        register: e.register ?? "",
        title,
        author: e.author ?? "",
        year: e.year ?? "",
        libId: e.libId ?? "",
        libFile: e.libFile ?? "",
        libSha256: e.libSha256 ?? "",
        status: e.unresolved ? "UNRESOLVED" : e.status ?? "",
        pages: [...e.pages],
        free: freeText,
        binding,
        mismatch,
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}


const UNVERIFIED_CODES = (() => {
  const f = path.join(ROOT, 'docs/page-offsets.csv');
  const set = new Set();
  if (fs.existsSync(f)) {
    const lines = fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
    const head = parseCsvLine(lines[0]).map((h) => h.trim());
    const iCode = head.indexOf('code'), iStatus = head.indexOf('status');
    for (const line of lines.slice(1)) {
      const cells = parseCsvLine(line);
      if ((cells[iStatus] || '').trim() === 'غير متحقق') {
        const raw = (cells[iCode] || '').trim();
        const ascii = raw.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
        if (ascii) set.add(ascii.replace(/^0+/, ''));
      }
    }
  }
  return set;
})();

const seasons = readSeasons();

/* مدة الحلقة = مدة فيديوها المقيسة، مش رقم مكتوب بإيد. مفيش قيمة احتياطية:
   حلقة بلا قياس بتوقّف البناء، عشان المنصة ما تعرضش مدة مش مقيسة. */
/* كارت «الحلقة الجاية»: العنوان مش بيتكتب بالإيد — بيتحلّ من مرجع `next` وقت البناء.
   قرار المالك ١٤ ديسمبر ٢٠٢٦: المرجع بيفضل صح لو الحلقة اللي بعدها اتغيّر عنوانها،
   والعنوان المكتوب بيكدب. المشهد بيتضاف للحلقة اللي ملفها بيقول `next` بس — مش لكل حلقة،
   وإلا عدد مشاهد فيديوهات مسلّمة يتغيّر. */
function withNextCard(ep, scenes) {
  if (!ep.next) return scenes;
  const [series, eid] = String(ep.next).split("-e");
  const p = path.join(ROOT, "content/series", series, `e${eid}.json`);
  let title = "";
  try { title = JSON.parse(fs.readFileSync(p, "utf8"))?.title?.ar ?? ""; } catch { /* مفيش ملف: البوابة تحمر */ }
  if (!title) return scenes;
  const last = scenes.reduce((m, sc) => Math.max(m, Number(sc.n) || 0), 0);
  return [...scenes, {
    n: last + 1,
    dur: 25,
    vo: `والحلقة الجاية بنكمّل على نفس الطريق: ${title}`,
    screen: "كارت الحلقة القادمة",
  }];
}

function durOf(ep) {
  // قرار المالك ١٤ ديسمبر ٢٠٢٦: الحقيقة الواحدة في مكان واحد.
  // eNN.video.json هو مصدر المدة وعدد المشاهد (المقيسة على الملف المنشور).
  // eNN.json يفضل للمحتوى بس. لو الملف موجود، هو اللي بيتكلم.
  const vp = path.join(ROOT, "content/series", String(ep.id || "").split("-e")[0], `e${ep.n}.video.json`);
  let d = ep.duration_s;
  if (fs.existsSync(vp)) {
    try {
      const v = JSON.parse(fs.readFileSync(vp, "utf8"));
      if (typeof v.duration_s === "number" && v.duration_s > 0) d = v.duration_s;
    } catch { /* ملف تالف: البوابة هتفشل عليه */ }
  }
  if (typeof d !== "number" || !(d > 0)) throw new Error(`${ep.id}: مدة الفيديو المقيسة ناقصة (duration_s)`);
  return Math.round(d * 10) / 10;
}

// ── تحذيرات سجل الإزاحات (بتطبع، مش بترفض): كود له صفوف بحالتين متعارضتين، أو صف على كتاب مُبوَّب بلا page_pdf
(() => {
  const f = path.join(ROOT, 'docs/page-offsets.csv');
  if (!fs.existsSync(f)) return;
  const lines = fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const head = parseCsvLine(lines[0]).map((h) => h.trim());
  const iCode = head.indexOf('code'), iStatus = head.indexOf('status'), iChapter = head.indexOf('chapter');
  const byCode = new Map();
  for (const line of lines.slice(1)) {
    const cells = parseCsvLine(line);
    const raw = (cells[iCode] || '').trim();
    const code = raw.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/^0+/, '');
    if (!code) continue;
    const e = byCode.get(code) ?? { statuses: new Set(), chapters: new Set() };
    e.statuses.add((cells[iStatus] || '').trim());
    if ((cells[iChapter] || '').trim()) e.chapters.add((cells[iChapter] || '').trim());
    byCode.set(code, e);
  }
  const conflicted = [...byCode].filter(([, e]) => e.statuses.has('متحقق') && e.statuses.has('غير متحقق')).map(([c]) => c);
  if (conflicted.length) {
    console.warn(`⚠ سجل الإزاحات: ${conflicted.length} كود له صفوف بحالتين متعارضتين (متحقق/غير متحقق) — ${conflicted.join(' · ')} — راجع الملف، مش هختار صف بصمت`);
  }
  const chaptered = new Set([...byCode].filter(([, e]) => e.chapters.size > 0).map(([c]) => c));
  let missing = 0;
  for (const s of seasons) for (const ep of s.episodes ?? []) for (const x of ep.numbers ?? []) {
    if (x.code != null && chaptered.has(String(Number(x.code))) && x.page_pdf == null) missing++;
  }
  if (missing) console.warn(`⚠ ${missing} صف على كتاب مُبوَّب (إزاحة لكل باب) بلا page_pdf — التسمية مش في الخريطة، محتاج مراجعة`);
})();


// ── تنظيف الوصلات: أي comes_from/leads_to بيشاور على حلقة مش موجودة في الشجرة يتشال،
//    عشان حذف حلقة مايكسرش التنقل ولا بوابة النشر.
const existingEps = new Set();
for (const s of seasons) for (const ep of s.episodes) existingEps.add(`${s.id}#${ep.n}`);
for (const s of seasons) for (const ep of s.episodes) {
  for (const k of ["comes_from", "leads_to"]) {
    const l = ep[k];
    if (!l) continue;
    const target = `${String(l.series ?? s.id)}#${Number(l.ep ?? 0)}`;
    if (!existingEps.has(target)) {
      console.warn(`وصلة مكسورة اتشالت: ${ep.id}.${k} → ${target}`);
      ep[k] = null;
    }
  }
}
const built = new Date().toISOString().slice(0, 10);

// ── فحص دليل الكروبات: أي صف ليه crop لازم يبقى في crop_map بنفس source_id ──
const CROP_MAP = path.join(ROOT, "scripts/crop_map.json");
const cropMap = fs.existsSync(CROP_MAP) ? JSON.parse(fs.readFileSync(CROP_MAP, "utf8")) : {};
const unverified = [];
for (const s of seasons) for (const ep of s.episodes) {
  const recs = cropMap[ep.id] ?? [];
  for (const row of ep.numbers ?? []) {
    if (!row.crop) continue;
    const hit = recs.some((r) => r.crop === row.crop && r.source_id === row.source_id);
    if (!hit) unverified.push(`${ep.id} · ${row.v} · ${row.crop} · ${row.source_id ?? "بلا source_id"}`);
  }
}
if (unverified.length) {
  console.error(`\u062a\u062d\u0630\u064a\u0631: ${unverified.length} \u0643\u0631\u0648\u0628 \u0646\u0627\u0642\u0635 \u2014 \u0627\u0644\u0635\u0641\u062d\u0627\u062a \u0647\u062a\u062a\u0631\u0646\u062f\u0631 \u0645\u0646 \u063a\u064a\u0631 \u0635\u0648\u0631 \u062f\u0627\u062e\u0644\u064a\u0629:`);
  for (const u of unverified.slice(0, 40)) console.error("  - " + u);
}

// ── فحص وجود ملفات الكروب على القرص: صف متسجل في crop_map مش معناه إن الصورة موجودة ──
const cropFiles = [];
for (const ep of Object.keys(cropMap)) {
  for (const rec of cropMap[ep] ?? []) {
    if (rec && typeof rec.crop === "string" && rec.crop) cropFiles.push(rec.crop);
  }
}
const uniqueCrops = [...new Set(cropFiles)];
const missingCrops = uniqueCrops.filter((c) => {
  const candidates = path.isAbsolute(c) ? [c] : [path.join(ROOT, c), path.join("/downloads", c)];
  return !candidates.some((q) => fs.existsSync(q));
});
if (missingCrops.length) {
  console.error(`تحذير: ${missingCrops.length} ملف كروب مذكور في crop_map ومش موجود على القرص — الصفحة هتترندر بفراغ مكان الصورة:`);
  for (const m of missingCrops.slice(0, 40)) console.error("  - " + m);
}

// ── series.js ─────────────────────────────────────────────────────────────
const legacySeason = (s) => ({
  id: s.id,
  n: s.n,
  code: s.code,
  curriculum: s.curriculum,
  title: s.title,
  note: s.note,
  referrals: seasonRefs(s),
  episodes: s.episodes.map((ep) => ({
    id: ep.id,
    n: ep.n,
    title: ep.title,
    idea: ep.idea,
    durationS: durOf(ep),
    units: ep.units,
    material: ep.material,
    topic: ep.topic,
    poster: ep.poster,
    video: ep.video,
    audio: ep.audio,
    status: ep.status,
    comes_from: asLink(ep.comes_from),
    leads_to: asLink(ep.leads_to),
    transcript: ep.transcript,
    numbers: (ep.numbers ?? []).map(({ v, what, type, src, printed, external_source, code, code_source, page, page_pdf, page_source, quote, quote_lang, quote_page, quote_hash, verified_at, verified_by }) => ({ v, what, type, src, printed, external_source, code, code_source, page, page_pdf, page_source, unverified: !!(code && UNVERIFIED_CODES.has(String(Number(code)))), quote, quote_lang, quote_page, quote_hash, verified_at, verified_by })),
    rules: ep.rules,
    script: ep.script,
    quiz: ep.quiz,
  })),
});

const seasonRefs = (s) =>
  (s.referrals ?? []).map((r) => ({
    code: String(r.code ?? ""),
    ar: String(r.ar ?? ""),
    links: (r.eps ?? []).map((n) => {
      const target = seasons.find((x) => x.id === r.series)?.episodes.find((e) => e.n === Number(n));
      return { id: target?.id ?? `${r.series}-e${n}`, n: Number(n), title: target?.title?.ar ?? "" };
    }),
  }));

const asLink = (x) => x ? { series: String(x.series ?? ""), ep: Number(x.ep ?? 0), title: typeof x.title === "string" ? x.title : (x.title?.ar ?? "") } : null;

const legacyHeader = `/* مخرَج من scripts/build-series.mjs — لا يُحرَّر باليد.
   المصدر: content/series/<id>/series.json + e<n>.json
   العنوان من المنهج، والترتيب قوس تعليمي، وكل رقم في الحلقة له صف في numbers بمصدره. */
`;
const legacySearch = fs.readFileSync(path.join(ROOT, "scripts/series-search-docs.js"), "utf8");
const legacy =
  legacyHeader +
  "window.SERIES = " +
  JSON.stringify({ v: 1, built, seasons: seasons.map(legacySeason) }, null, 1) +
  ";\n" +
  legacySearch;
fs.writeFileSync(path.join(ROOT, "public/legacy/data/series.js"), legacy);

// ── series.ts ─────────────────────────────────────────────────────────────
const str = (o) => JSON.stringify(o ?? "", null, 0);
const flatBlocks = (blocks) =>
  (blocks ?? []).map((b) => {
    if (b.t === "ul") return { t: "ul", items: (b.items ?? []).map((it) => it.ar ?? String(it)) };
    if (b.t === "formula") return { t: "formula", lines: b.lines ?? [], note: b.note ?? "" };
    if (b.t === "callout") return { t: "callout", kind: b.kind ?? "note", title: b.title ?? "", ar: b.ar ?? "" };
    return { t: b.t, ar: b.ar ?? "" };
  });

const tsSeason = (s) => ({
  id: s.id,
  n: s.n,
  code: s.code,
  curriculum: s.curriculum?.ar ?? "",
  title: s.title.ar,
  note: s.note?.ar ?? "",
  referrals: seasonRefs(s),
  episodes: s.episodes.map((ep) => ({
    id: ep.id,
    n: ep.n,
    title: ep.title.ar,
    idea: ep.idea?.ar ?? "",
    durationS: durOf(ep),
    topic: ep.topic,
    poster: ep.poster ?? "",
    video: ep.video ?? "",
    videos: (ep.videos ?? []).map((v) => ({ id: v.id, title: v.title ?? "", url: v.url ?? "", channel: v.channel ?? "" })),
    status: ep.status,
    comes_from: asLink(ep.comes_from),
    leads_to: asLink(ep.leads_to),
    material: (ep.material ?? []).map((m) => ({ n: m.n, title: m.title, topic: m.topic ?? "", ...(m.doc ? { doc: m.doc } : {}), ...(m.doc_section ? { doc_section: m.doc_section } : {}), ...(m.source_unheld ? { source_unheld: true } : {}) , ...(m.held_partial ? { held_partial: true } : {}), ...(m.n_verified === true ? { n_verified: true } : m.n != null ? { n_verified: false } : {}), ...(m.source_verified === true ? { source_verified: true } : {}), ...(m.document_held_no_code === true ? { document_held_no_code: true } : {}) })),
    units: (ep.units ?? []).map((u) => ({ code: u.code, title: u.title, part: !!u.part, ...(u.part_status ? { part_status: u.part_status } : {}), ...(u.declared_limit ? { declared_limit: u.declared_limit } : {}) })),
    transcript: flatBlocks(ep.transcript),
    numbers: (ep.numbers ?? []).map((x) => ({ v: x.v, what: x.what, type: x.type, src: x.src, printed: x.printed, external_source: x.external_source, unverified: !!(x.code && UNVERIFIED_CODES.has(String(Number(x.code)))), code: x.code, code_source: x.code_source, page: x.page, page_pdf: x.page_pdf, page_source: x.page_source, quote: x.quote, quote_lang: x.quote_lang, quote_page: x.quote_page, quote_hash: x.quote_hash, verified_at: x.verified_at, verified_by: x.verified_by })),
    sources: sourcesOf(ep),
    // phrasing/basis: قاعدة بصياغتنا (مش نقل) — لازم يعدّوا للمولّد وإلا الصفحة متعرفهمش
    rules: (ep.rules ?? []).map((x) => ({
      rule: x.rule,
      src: x.src,
      ...(x.phrasing ? { phrasing: x.phrasing } : {}),
      ...(x.basis ? { basis: x.basis } : {}),
    })),
    script: { scenes: withNextCard(ep, (ep.script?.scenes ?? []).map((sc) => ({ n: sc.n, dur: sc.dur, vo: sc.vo, screen: sc.screen }))) },
    quiz: (ep.quiz ?? []).map((q) => ({ q: q.q, options: q.options ?? [], a: q.a ?? 0, why: q.why ?? "" })),
  })),
});

const ts = `/** مخرَج من scripts/build-series.mjs — لا يُحرَّر باليد.
 *  المصدر: content/series/<id>/*.json. كل حلقة فكرة واحدة، ومادتها من فصول الفهرس،
 *  وكل رقم فيها له صف في numbers بمرجعه الكامل: المجلد والفصل واسم المثال. */
export type TranscriptBlock =
  | { t: "h"; ar: string }
  | { t: "p"; ar: string }
  | { t: "ul"; items: string[] }
  | { t: "formula"; lines: string[]; note: string }
  | { t: "callout"; kind: string; title: string; ar: string };

export type EpisodeNumber = {
  v: string; what: string; type?: "source" | "given" | "derived" | "own" | "source_unheld" | "advisory" | "inference"; src?: string; printed?: string; external_source?: string;
  code?: string | number | null;
  code_source?: "registry" | "madda" | "lib_code" | "src_dash" | "sid_num" | "manifest_id";
  page?: string | number | null;
  page_pdf?: number | null;
  page_source?: "prose" | "volume" | "writer" | "verified" | "image";
  unverified?: boolean;
  quote?: string;
  quote_lang?: "ar" | "en";
  quote_page?: number;
  quote_hash?: string;
  verified_at?: string;
  verified_by?: string;
};
export type EpisodeSource = {
  label: string; register: string; title: string; author: string; year: string;
  libId: string; libFile: string; libSha256: string;
  status: "BOUND" | "NO_LIB_COPY" | "INTERNAL" | "REGISTERED" | "UNRESOLVED" | "UNKNOWN" | string;
  pages: string[]; free: string; binding: "match" | "mismatch" | "not_comparable" | "unresolved"; mismatch: boolean;
};
export type EpisodeRule = { rule: string; src: string; phrasing?: "own"; basis?: string };
export type ScriptScene = { n: number; dur: number; vo: string; screen: string };
export type EpisodeQuiz = { q: string; options: string[]; a: number; why: string };
export type EpisodeUnit = { code: string; title: string; part: boolean; part_status?: string; declared_limit?: string };
export type EpisodeLink = { series: string; ep: number; title: string };
// إسناد منهج: مصدر اتبعتت طريقته، من غير نقل محتوى. مش مصدر أساسي ومش مادة (قرار ٢٠ ديسمبر ٢٠٢٦).
export type MethodologyRef = { n: number | null; title: string; note?: string };

export type Episode = {
  id: string; n: number; title: string; idea: string; durationS: number; topic: string;
  poster: string; video: string; videos: { id: string; title: string; url: string; channel: string }[]; status: string;
  comes_from: EpisodeLink | null; leads_to: EpisodeLink | null;
  material: { n?: number | null; title: string; topic: string; doc?: string; doc_section?: string; source_unheld?: boolean; n_verified?: boolean; source_verified?: boolean; document_held_no_code?: boolean }[];
  units: EpisodeUnit[];
  transcript: TranscriptBlock[];
  numbers: EpisodeNumber[];
  sources: EpisodeSource[];
  rules: EpisodeRule[];
  methodology_ref?: MethodologyRef[];
  script: { scenes: ScriptScene[] };
  quiz: EpisodeQuiz[];
};

export type SeasonReferral = { code: string; ar: string; links: { id: string; n: number; title: string }[] };

export type Season = {
  id: string; n: number; code: string; curriculum: string; title: string; note: string;
  referrals: SeasonReferral[];
  episodes: Episode[];
};

export const seasons: Season[] = ${JSON.stringify(seasons.map(tsSeason), null, 2)};

export const allEpisodes: Episode[] = seasons.flatMap((s) => s.episodes);
export const episodeById = (id: string) => allEpisodes.find((e) => e.id === id);
export const episodesWithVideo = allEpisodes.filter((e) => e.video).length;
export const episodesWithoutVideo = allEpisodes.length - episodesWithVideo;
export const seasonOf = (id: string) => seasons.find((s) => s.episodes.some((e) => e.id === id));
`;
fs.writeFileSync(path.join(ROOT, "src/data/series.ts"), ts);

console.log(`series.js + series.ts: ${seasons.length} موسم، ${seasons.reduce((a, s) => a + s.episodes.length, 0)} حلقة`);

// س\u0637\u0631 \u0623\u062e\u064a\u0631 \u0645\u0641\u0647\u0648\u0645 \u062f\u0627\u064a\u0645\u064bا
const _eps = seasons.reduce((a, s) => a + s.episodes.length, 0);
console.log(`نجح: ${seasons.length} سلسلة · ${_eps} حلقة · ${unverified.length} كروب غير متحقّق · ${missingCrops.length} ملف كروب مفقود من القرص`);
