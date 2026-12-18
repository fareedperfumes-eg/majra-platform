#!/usr/bin/env node
/**
 * scripts/build-encyclopedia.mjs — يبني بيانات الموسوعة من content/encyclopedia/vN/ وقت البناء.
 *
 * قواعد من spec.md:
 *  - manifest.json هو مصدر الترتيب (order)، مش أسماء المجلدات.
 *  - ch00 أولاً، والملاحق (apxA/apxB) في آخر المجلد.
 *  - ترتيب البطاقات = ترتيب المصفوفة، ممنوع إعادة ترتيب أو دمج أو قصّ.
 *  - source_ref لا يخرج للطالب: بيتكتب في ملف أدمن لوحده.
 *
 * الناتج (عشان صفحة الفصل تاخد بطاقاتها بس):
 *   public/data/encyclopedia/v<N>/<chapter>.json   → فصل واحد، من غير source_ref
 *   src/data/encyclopedia.ts                       → فهرس المجلدات والفصول (بلا بطاقات)
 *   src/data/encyclopedia-admin.json               → البطاقات + source_ref (للأدمن فقط)
 */
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildTokens, applyTokens, unknownTokens } from "./lib/manifest-tokens.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// قيم محسوبة: البطاقة اللي بتعدّ المكتبة بتتقادم أول ما المكتبة تكبر، والبوابة
// مش هتمسكها لأنها بتفحص الاستشهادات مش الأرقام عن الريبو. فالحساب هنا وقت البناء،
// من نفس الملفات اللي البوابة بتقراها — والرقم الغلط يبقى مستحيل مش مكتوب بإيد.
const TOKENS = buildTokens(ROOT);
const SRC = path.join(ROOT, "content/encyclopedia");
const OUT_DATA = path.join(ROOT, "public/data/encyclopedia");
// advisory = تعليق من فريق المنصة، مش مقتبس من الوثيقة (قرار المالك ٢٠٢٦-١٢-٠٩).
// سقف الممارسات: سجل بالاسم (docs/source-practice.txt) واتجاه واحد لتحت.
// الحكم على الصياغة اتشال بقرار المالك (١٠ ديسمبر ٢٠٢٦): بوابة بتفشل نصوص سليمة أسوأ من مفيش بوابة.
const PRACTICE_CEILING = 3;
const PRACTICE_FILE = path.join(ROOT, "docs/source-practice.txt");
const practiceList = fs.existsSync(PRACTICE_FILE)
  ? fs.readFileSync(PRACTICE_FILE, "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
  : [];
const practiceSet = new Set(practiceList);
let practiceCount = 0;
const practiceSeen = new Set();
import { CARD_TYPES_SET as TYPES, resolveCardType } from "./lib/card-types.mjs";
import { resolveSourceRef, namesByCodeFrom } from "./lib/source-ref.mjs";
import { parseCsvLine } from "./lib/csv.mjs";

// عنوان الوثيقة في source_ref — نفس الدالة اللي البوابة بتستعملها (docs/one-transform-rule.md).
const SRC_NAMES = (() => {
  try {
    const raw = fs.readFileSync(path.join(process.cwd(), "docs/source-manifest.csv"), "utf8").replace(/^\uFEFF/, "");
    const lines = raw.split(/\r?\n/).filter(Boolean);
    const head = parseCsvLine(lines[0]).map((x) => x.trim());
    const iC = head.indexOf("code"), iF = head.indexOf("file"), iT = head.indexOf("title");
    return namesByCodeFrom(lines.slice(1).map((l) => {
      const f = parseCsvLine(l);
      return { code: f[iC], file: f[iF], title: f[iT] };
    }));
  } catch { return new Map(); }
})();
// arithmetic_on_page_data = حساب على أرقام مكتوبة في الصفحة نفسها (مش استنتاج ومش اقتباس) — بيتحسب مش متحقّق.
const DERIVATIONS = new Set(["source", "inference", "advisory", "authored", "arithmetic_on_page_data", "unit_conversion"]);
let bad = 0;
const fail = (m) => {
  console.error(`✗ ${m}`);
  bad++;
};

fs.rmSync(OUT_DATA, { recursive: true, force: true });
fs.mkdirSync(OUT_DATA, { recursive: true });

const volumes = [];
const admin = {};
/** نص كل بطاقة (عنوان + جسم) لكل فصل — لحساب إشارات الموضوعات من غير قراءة الملفات تاني. */
const chapterTexts = new Map();
// الاقتباس الأصلي لكل بطاقة، عشان فهرس البحث يعرضه مفتوحًا (قرار المالك ١٤ ديسمبر ٢٠٢٦).
const quoteById = new Map();
let totalCards = 0;
let totalChapters = 0;

const vols = fs.existsSync(SRC)
  ? fs.readdirSync(SRC).filter((d) => /^v\d+$/.test(d)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
  : [];

for (const dir of vols) {
  const vdir = path.join(SRC, dir);
  const manPath = path.join(vdir, "manifest.json");
  if (!fs.existsSync(manPath)) {
    fail(`${dir}: مفيش manifest.json`);
    continue;
  }
  const man = JSON.parse(fs.readFileSync(manPath, "utf8"));
  const chapters = [];
  const list = [...(man.chapters ?? [])].sort((a, b) => a.order - b.order);
  if (!list.length) fail(`${dir}: manifest بدون فصول`);

  for (const ch of list) {
    const rel = (ch.file ?? `${ch.path}cards.json`).replace(/\/$/, "");
    const file = path.join(vdir, rel);
    if (!fs.existsSync(file)) {
      fail(`${dir}/${rel}: ملف الفصل مش موجود`);
      continue;
    }
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    const cards = data.cards ?? [];
    const key = data.chapter ?? (ch.path ?? "").replace(/\/$/, "");
    if (ch.count !== undefined && cards.length !== ch.count) {
      fail(`${dir}/${key}: العد في المانيفست ${ch.count} ≠ البطاقات ${cards.length}`);
    }
    const seen = new Set();
    const pub = [];
    const adm = [];
    for (const [k, c] of cards.entries()) {
      const where = `${dir}/${key} بطاقة ${k + 1}`;
      // قرار المالك (١٠ ديسمبر ٢٠٢٦): البطاقة «ممارسة» (source_practice: true) بيبقى source_ref فاضي —
      // العلم هو الإسناد. بس العلم مش باب خلفي: العنوان لازم صيغة تمرين، والعدد بسقف اتجاه واحد.
      const isPractice = c.source_practice === true;
      const requiredFields = c.type === "advisory" || isPractice ? ["unit_id", "type", "title"] : ["unit_id", "type", "title", "source_ref"];
      for (const f of requiredFields) {
        if (!c[f]) fail(`${where}: ناقص ${f}`);
      }
      if (isPractice) {
        if (c.source_ref) fail(`${where}: ممارسة ومعاها source_ref`);
        if (!practiceSet.has(c.unit_id)) fail(`${where}: ممارسة مش في docs/source-practice.txt — الباب الخلفي مقفول: ${c.unit_id}`);
        practiceSeen.add(c.unit_id);
        practiceCount += 1;
      }
      // القاعدة كانت تمنع advisory + source_ref؛ اتشالت ١٨ ديسمبر ٢٠٢٦ لأن attribution-guard
      // بيغطي الخطر الحقيقي (المصدر بيسند البطاقة ولا لأ)، ومنع التركيب بيمنع حالة مشروعة:
      // «BS EN 806-3 بيوصي بـ٠٫٦–٢٫٠ م/ث» إرشاد ومصدره معروف.
      // جسم فاضي مسموح بس لو البطاقة شكل (figure) — ٨٥ بطاقة في الموسوعة كده.
      if (!c.body && !c.figure) fail(`${where}: جسم فاضي ومفيش شكل`);
      const rt = resolveCardType(c.type);
      if (!TYPES.has(rt.type)) fail(`${where}: نوع غير معروف ${c.type}`);
      c.type = rt.type;
      c.type_original = rt.type_original;
      // قرار المالك (٩ ديسمبر ٢٠٢٦): البطاقة اللي مضمونها مش نص الوثيقة بتتعلّم على المنصة، مش بتتشال.
      // و«إسناد لصفحة» على بطاقة استنتاج أو إرشاد تناقض: الصفحة مش مصدر المضمون.
      if (c.derivation !== undefined && !DERIVATIONS.has(c.derivation)) fail(`${where}: derivation غير معروف ${c.derivation}`);
      for (const k of ["needs_source", "computed_value"]) if (c[k] !== undefined && !String(c[k]).trim()) fail(`${where}: ${k} فاضي — امسحه أو اكتب الاسم`);
      if (c.chat_source !== undefined) {
        if (!c.chat_source || !String(c.chat_source.date || "").trim()) fail(`${where}: chat_source بلا تاريخ`);
        if (!/^https?:/.test(String(c.chat_source.href || ""))) fail(`${where}: chat_source بلا لينك أصل`);
      }
      // المحتوى المؤلَّف داخليًا (من حساب فريق المنصة/المحادثة) مالوش صفحة مطبوعة:
      // إسناد صفحة عليه بيكدب على القارئ، والبوابة بتفشّل البناء لو حصل.
      if (c.derivation === "authored" && /^كود\s+\d+\s*·\s*ص\s+/.test(String(c.source_ref || ""))) {
        fail(`${where}: ${c.unit_id} مؤلَّف داخليًا وعليه إسناد صفحة مطبوعة — ممنوع`);
      }
      if (c.duplicate_of !== undefined) {
        const dup = String(c.duplicate_of).trim();
        if (!/^V\d+\.\d+\.\d+$/.test(dup)) fail(`${where}: duplicate_of مش معرّف بطاقة: ${dup}`);
        if (dup === c.unit_id) fail(`${where}: duplicate_of بيشاور على البطاقة نفسها`);
      }
      if (seen.has(c.unit_id)) fail(`${where}: unit_id مكرر ${c.unit_id}`);
      seen.add(c.unit_id);
      // قرار المالك (١٠ ديسمبر ٢٠٢٦): بطاقة `hidden: true` (ملاحظة تدقيق) أو `merged_into`
      // (اندمجت في غيرها) تفضل في المحتوى للتدقيق، ومبتنشرش على المنصة. البطاقة بتتحقق فوق عادي.
      if (c.hidden === true || c.merged_into) continue;
      const unk = unknownTokens(c.body);
      if (unk.length) fail(`${where}: توكن مش معروف ${unk.join(" · ")} — الرقم المحسوب بيتكتب {{…}}، والتوكن الغلط ميطلعش حرفيًا على الصفحة`);
      pub.push({ id: c.unit_id, type: c.type, type_original: c.type_original, title: c.title, body: applyTokens(c.body, TOKENS), authored_addendum: c.authored_addendum ? applyTokens(c.authored_addendum, TOKENS) : undefined, figure: c.figure || undefined, derivation: c.derivation || undefined, duplicate_of: c.duplicate_of ? String(c.duplicate_of).trim() : undefined,
        needs_source: c.needs_source ? String(c.needs_source).trim() : undefined,
        computed_value: c.computed_value ? String(c.computed_value).trim() : undefined,
        chat_source: c.chat_source ? { date: String(c.chat_source.date || "").trim(), href: String(c.chat_source.href || "").trim() } : undefined });
      // كود 39 = AASHTO MBE طبعة 2011 (مؤرشفة): HEC-22 الرابعة (فبراير ٢٠٢٤) استبدلتها.
      // العبارة بتتضاف على مستوى سطر المصدر، مرة واحدة هنا، فبتغطي كل المجلدات.
      const srcCode = (/^كود\s+([0-9]+)/.exec(String(c.source_ref).trim()) || [])[1] || "";
      // قرار المالك (٨ ديسمبر ٢٠٢٦): «إحالة داخلية · V1.1.001» = معرّف البطاقة نفسها،
      // مش سند. بتتعرض «بلا مصدر» صريحة بدل ما تبان مرجعًا للطالب.
      const isSelfRef = /^إحالة داخلية/.test(String(c.source_ref).trim());
      const sourceRef = isSelfRef
        ? "بلا مصدر"
        : srcCode === "39" && !String(c.source_ref).includes("طبعة مؤرشفة")
          ? `${c.source_ref} · طبعة مؤرشفة — استُبدلت بـHEC-22 الرابعة (فبراير ٢٠٢٤)`
          : resolveSourceRef(c.source_ref, SRC_NAMES);
      adm.push({ id: c.unit_id, type: c.type, type_original: c.type_original, title: c.title, body: applyTokens(c.body, TOKENS), figure: c.figure || undefined, source_ref: sourceRef, quote: c.quote || undefined, quote2: c.quote2 || undefined, quote_kind: c.quote_kind || undefined, visual_image: c.quote_verified_visual && typeof c.quote_verified_visual === "object" && String(c.quote_verified_visual.image || "").startsWith("public/") ? String(c.quote_verified_visual.image).replace(/^public\//, "") : undefined });
      const _q = [c.quote, c.quote2].filter((x) => x && String(x).trim()).join("\n…\n");
      if (_q) quoteById.set(`${man.volume}/${key}|${c.unit_id}`, _q);
    }
    const payload = { v: man.volume, key, titleAr: ch.title_ar ?? data.title_ar ?? "", titleEn: ch.title_en ?? data.title_en ?? "", count: pub.length, cards: pub };
    // بطاقات اتنقلت لفصل تاني: بتفضل معرّفاتها القديمة في إحالات صغيرة، ومش بتتحسب في عدّ الفصل.
    if (Array.isArray(data.moved_out) && data.moved_out.length) payload.moved_out = data.moved_out;
    const outDir = path.join(OUT_DATA, `v${man.volume}`);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, `${key}.json`), JSON.stringify(payload));
    chapters.push({ key, order: ch.order, titleAr: payload.titleAr, titleEn: payload.titleEn, count: pub.length });
    chapterTexts.set(`${man.volume}/${key}`, cards.map((c) => `${c.title ?? ""} ${c.body ?? ""}`));
    admin[`${man.volume}/${key}`] = adm;
    totalCards += pub.length;
    totalChapters++;
  }

  volumes.push({ v: man.volume, titleAr: man.title_ar ?? "", titleEn: man.title_en ?? "", chapters });

  // أشكال المجلد: نسخ كما هي (مش تحويل) لـ public/encyclopedia/v<N>/figures/
  const figSrc = path.join(vdir, "figures");
  if (fs.existsSync(figSrc)) {
    const figOut = path.join(ROOT, "public/encyclopedia", `v${man.volume}`, "figures");
    fs.rmSync(figOut, { recursive: true, force: true });
    fs.mkdirSync(figOut, { recursive: true });
    for (const f of fs.readdirSync(figSrc)) {
      if (f.toLowerCase().endsWith(".svg")) fs.copyFileSync(path.join(figSrc, f), path.join(figOut, f));
    }
  }
}

// ── تجميع الفهرس والتنقّل تحت موضوعات ───────────────────────────────────────
// content/encyclopedia/topics.json هو المصدر. المجلدات تفضل مصدر البطاقات:
// مفيش بطاقة بتتحرك، والمجلدات وروابط /encyclopedia/v<N>/<chapter>/ ما تتغيّرش.
// الحارس: كل فصل لازم يكون تحت موضوع واحد بالضبط — فصل ساقط أو مكرر = فشل البناء.
const topics = [];
const kickerDrift = [];
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const arD = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
const topicOf = {};
const topicSpecPath = path.join(SRC, "topics.json");
if (!fs.existsSync(topicSpecPath)) {
  fail("content/encyclopedia/topics.json مش موجود — التجميع تحت موضوعات جزء من الموسوعة");
} else {
  const spec = JSON.parse(fs.readFileSync(topicSpecPath, "utf8"));
  const list = spec.topics ?? [];
  if (!list.length) fail("topics.json: مفيش موضوعات");
  const byV = new Map(volumes.map((v) => [v.v, v]));
  const seenSlug = new Set();
  // الترقيم يتولّد من الترتيب، مش من نص محفوظ: «الموضوع الثالث» كان مكتوب مرتين و«الرابع»
  // غايب لأن الترقيم اتكتب بالإيد واتأخر عن إضافة موضوعات. الترتيب في topics.json هو المصدر.
  const AR_ORD = ["الأول","الثاني","الثالث","الرابع","الخامس","السادس","السابع","الثامن","التاسع","العاشر","الحادي عشر","الثاني عشر","الثالث عشر","الرابع عشر","الخامس عشر"];
  let coreIndex = 0;
  for (const t of list) {
    const where = `topics.json/${t.slug ?? "?"}`;
    if (!t.slug || !/^[a-z0-9-]+$/.test(t.slug)) fail(`${where}: slug لازم حروف لاتينية صغيرة وأرقام وشرطات`);
    if (seenSlug.has(t.slug)) fail(`${where}: slug مكرر`);
    seenSlug.add(t.slug);
    if (!t.titleAr) fail(`${where}: ناقص titleAr`);
    const groups = [];
    const own = new Set();
    let chapterTotal = 0;
    let cardTotal = 0;
    for (const g of t.chapters ?? []) {
      const vol = byV.get(g.v);
      if (!vol) {
        fail(`${where}: المجلد ${g.v} مش موجود`);
        continue;
      }
      const rows = [];
      let groupCards = 0;
      for (const key of g.keys ?? []) {
        const meta = vol.chapters.find((c) => c.key === key);
        if (!meta) {
          fail(`${where}: v${g.v}/${key} مش موجود في المجلد`);
          continue;
        }
        const id = `${g.v}/${key}`;
        if (topicOf[id]) fail(`${where}: ${id} متكرر — مُسنَد أصلاً لموضوع ${topicOf[id]}`);
        if (own.has(id)) fail(`${where}: ${id} مكرر جوه نفس الموضوع`);
        own.add(id);
        topicOf[id] = t.slug;
        rows.push({ v: g.v, key, order: meta.order, titleAr: meta.titleAr, count: meta.count });
        groupCards += meta.count;
        chapterTotal++;
      }
      if (rows.length) groups.push({ v: g.v, titleAr: vol.titleAr, chapters: rows, count: groupCards });
      cardTotal += groupCards;
    }
    /* عدد الفصول بدون مقدمة المجلد (ch00) — النص بيقول «خمسة فصول ومعاها المقدمة». */
    const chaptersNoIntro = chapterTotal - groups.reduce((a, g) => a + g.chapters.filter((c) => c.key === "ch00").length, 0);
    const fillCounts = (text) =>
      String(text ?? "")
        .replace(/\{\{volumes\}\}/g, arD(groups.length))
        .replace(/\{\{chaptersNoIntro\}\}/g, arD(chaptersNoIntro))
        .replace(/\{\{chapters\}\}/g, arD(chapterTotal));
    for (const out of [fillCounts(t.summary), fillCounts(t.note)])
      if (/\{\{[a-zA-Z]+\}\}/.test(out)) fail(`${where}: placeholder مش معروف في نص الموضوع — ${out.match(/\{\{[a-zA-Z]+\}\}/)[0]}`);
    if (t.status === "gap" && chapterTotal > 0)
      fail(`${where}: موضوع status=gap مالوش فصول — أي فصل بيتكلم عن الموضوع بيتحسب في فصوله`);

    // إشارات: فصول من برّه الموضوع فيها ذكر صريح لمصطلحاته. عدّ بالبطاقة مش بالتكرار،
    // والفصول دي بتفضل مُسنَدة لموضوعها الأصلي — القائمة هنا للوصول بس.
    const hits = [];
    let hitCards = 0;
    const patterns = (t.mentionPatterns ?? []).map((p) => {
      try {
        return new RegExp(p, "i");
      } catch {
        fail(`${where}: نمط بحث غير صالح «${p}»`);
        return null;
      }
    }).filter(Boolean);
    if (patterns.length) {
      for (const vol of volumes) {
        for (const c of vol.chapters) {
          const id = `${vol.v}/${c.key}`;
          if (own.has(id)) continue;
          const texts = chapterTexts.get(id) ?? [];
          const n = texts.filter((x) => patterns.some((r) => r.test(x))).length;
          if (n) hits.push({ v: vol.v, key: c.key, titleAr: c.titleAr, count: c.count, hits: n });
        }
      }
      hits.sort((a, b) => b.hits - a.hits || a.v - b.v || a.key.localeCompare(b.key));
      hitCards = hits.reduce((a, h) => a + h.hits, 0);
    }

    const isCore = (t.status ?? "core") === "core";
    const computedKicker = isCore ? `الموضوع ${AR_ORD[coreIndex] ?? arD(coreIndex + 1)}` : t.status === "appendix" ? "ملاحق" : (t.kicker ?? "");
    if (isCore) coreIndex++;
    if ((t.kicker ?? "") !== computedKicker) kickerDrift.push(`${t.slug}: المحفوظ «${t.kicker ?? ""}» → المحسوب «${computedKicker}»`);

    topics.push({
      slug: t.slug,
      kicker: computedKicker,
      titleAr: t.titleAr,
      titleEn: t.titleEn ?? "",
      status: t.status ?? "core",
      summary: fillCounts(t.summary),
      note: fillCounts(t.note),
      volumes: groups,
      chapters: chapterTotal,
      cards: cardTotal,
      mentions: { cards: hitCards, chapters: hits.length, list: hits },
    });
  }
  for (const vol of volumes) {
    for (const c of vol.chapters) {
      const id = `${vol.v}/${c.key}`;
      if (!topicOf[id]) fail(`topics.json: الفصل ${id} مش تحت أي موضوع — كل فصل لازم يظهر في التجميع`);
    }
  }
}

if (bad) {
  console.error(`✗ ${bad} خطأ — مفيش ملف اتكتب.`);
  process.exit(1);
}

const ts = `/** مخرَج من scripts/build-encyclopedia.mjs — لا يُحرَّر باليد.
 *  فهرس المجلدات والفصول فقط. بطاقات كل فصل في public/data/encyclopedia/v<N>/<chapter>.json،
 *  وsource_ref في src/data/encyclopedia-admin.json (للأدمن، مش مستورد في أي صفحة). */
export type EncCardType = "concept" | "rule" | "number" | "example" | "mistake" | "check";
export type EncCardDerivation = "source" | "inference" | "advisory" | "authored";
/** derivation: من أين جاء مضمون البطاقة — نص الوثيقة، أو استنتاج فريق المنصة، أو إرشاد منه.
 *  duplicate_of: معرّف البطاقة اللي نفس المضمون بيتكرر معاها في فصل تاني. */
export type EncCard = { id: string; type: EncCardType; type_original?: string; title: string; body: string; authored_addendum?: string; figure?: string; derivation?: EncCardDerivation; duplicate_of?: string; needs_source?: string; computed_value?: string; chat_source?: { date: string; href: string }; value_currency_note?: string };
export type EncChapterMeta = { key: string; order: number; titleAr: string; titleEn: string; count: number };
export type EncVolume = { v: number; titleAr: string; titleEn: string; chapters: EncChapterMeta[] };

export const volumes: EncVolume[] = ${JSON.stringify(volumes)};

export const encyclopediaStats = ${JSON.stringify({ volumes: volumes.length, chapters: totalChapters, cards: totalCards })};

export function volumeByNumber(v: number): EncVolume | undefined {
  return volumes.find((x) => x.v === v);
}
export function chapterMeta(v: number, key: string): EncChapterMeta | undefined {
  return volumeByNumber(v)?.chapters.find((c) => c.key === key);
}
`;

fs.writeFileSync(path.join(ROOT, "src/data/encyclopedia.ts"), ts);
fs.writeFileSync(path.join(ROOT, "src/data/encyclopedia-admin.json"), JSON.stringify(admin, null, 1) + "\n");

// تجميع الموضوعات: ملف عرض بس، مبني من topics.json مع الأعداد الحقيقية من المجلدات.
const topicsTs = `/** مخرَج من scripts/build-encyclopedia.mjs — لا يُحرَّر باليد.
 *  تجميع الفهرس والتنقّل تحت موضوعات، مصدره content/encyclopedia/topics.json.
 *  المجلدات هي مصدر البطاقات: ده فهرس عرض، ومفيش بطاقة بتتحرك بين ملفات. */
export type EncTopicStatus = "core" | "gap" | "appendix";
export type EncTopicChapter = { v: number; key: string; order: number; titleAr: string; count: number };
export type EncTopicVolume = { v: number; titleAr: string; chapters: EncTopicChapter[]; count: number };
export type EncTopicMention = { v: number; key: string; titleAr: string; count: number; hits: number };
export type EncTopic = {
  slug: string;
  kicker: string;
  titleAr: string;
  titleEn: string;
  status: EncTopicStatus;
  summary: string;
  note: string;
  volumes: EncTopicVolume[];
  chapters: number;
  cards: number;
  mentions: { cards: number; chapters: number; list: EncTopicMention[] };
};

export const encyclopediaTopics: EncTopic[] = ${JSON.stringify(topics)};

export const topicStats = ${JSON.stringify({
  topics: topics.length,
  chapters: topics.reduce((a, t) => a + t.chapters, 0),
  cards: topics.reduce((a, t) => a + t.cards, 0),
})};

const TOPIC_OF: Record<string, string> = ${JSON.stringify(topicOf)};

export function topicBySlug(slug: string): EncTopic | undefined {
  return encyclopediaTopics.find((t) => t.slug === slug);
}

/** موضوع الفصل الواحد. كل فصل مُسنَد لموضوع واحد بالضبط (يتحقق منه البناء). */
export function topicOfChapter(v: number, key: string): EncTopic | undefined {
  const slug = TOPIC_OF[v + "/" + key];
  return slug ? topicBySlug(slug) : undefined;
}
`;
fs.writeFileSync(path.join(ROOT, "src/data/encyclopedia-topics.ts"), topicsTs);

// فهرس بحث فوق الموسوعة كلها: بيتحمّل في صفحة البحث بس، ومفيهوش source_ref.
const searchIndex = [];
for (const dir of vols) {
  const v = Number(dir.slice(1));
  const chDir = path.join(OUT_DATA, dir);
  if (!fs.existsSync(chDir)) continue;
  for (const f of fs.readdirSync(chDir).filter((x) => x.endsWith(".json")).sort()) {
    const ch = JSON.parse(fs.readFileSync(path.join(chDir, f), "utf8"));
    // نفس قاعدة العرض: البادئة المشتركة بين كل بطاقات الفصل بتتشال من العنوان المعروض بس.
    const heads = ch.cards.map((c) => {
      const i = (c.title || "").indexOf("—");
      return i > 0 ? c.title.slice(0, i + 1).trim() : null;
    });
    const prefix = heads.length > 1 && heads.every((h) => h && h === heads[0]) ? heads[0] : "";
    for (const c of ch.cards) {
      const d = prefix && c.title.startsWith(prefix) ? c.title.slice(prefix.length).trim() : c.title;
      searchIndex.push({ v, c: ch.key, id: c.id, y: c.type, t: c.title, d, b: (c.body || "").slice(0, 400), q: quoteById.get(`${v}/${ch.key}|${c.id}`) || undefined });
    }
  }
}
fs.writeFileSync(path.join(OUT_DATA, "search-index.json"), JSON.stringify(searchIndex));
// رقم إصدار الفهرس: كاش المتصفح ممكن يخلي زائر قديم يشوف نسخة قديمة بلا اقتباسات،
// فيقراها غلط. الرقم من محتوى الملف نفسه، فالرابط بيتغير مع كل بناء.
const searchIndexSha = crypto.createHash("sha256").update(JSON.stringify(searchIndex)).digest("hex").slice(0, 12);
fs.writeFileSync(path.join(ROOT, "src/data/search-index-version.json"), JSON.stringify({ v: searchIndexSha }) + "\n");
console.log(`بحث: ${searchIndex.length} بطاقة في الفهرس`);
console.log(`encyclopedia: ${volumes.length} مجلد · ${totalChapters} فصل · ${totalCards} بطاقة · ملفات ${fs.readdirSync(OUT_DATA).length} مجلد في public/data/encyclopedia`);
console.log(`ℹ ممارسة: ${practiceCount} من ${PRACTICE_CEILING}`);
const practiceStale = practiceList.filter((u) => !practiceSeen.has(u));
if (practiceStale.length) {
  console.error(`✗ سجل الممارسات فيه ${practiceStale.length} صف مش مطابق — لازم ينزل: ${practiceStale.join(" · ")}`);
  process.exit(1);
}
if (practiceCount > PRACTICE_CEILING) {
  console.error(`✗ سقف الممارسات اتزوّد: ${practiceCount} فوق ${PRACTICE_CEILING}`);
  process.exit(1);
}
console.log(`موضوعات: ${topics.length} · ${topics.reduce((a, t) => a + t.chapters, 0)} فصل مُجمَّع · ${topics.reduce((a, t) => a + t.cards, 0)} بطاقة`);
console.log(`ترقيم الموضوعات (محسوب من الترتيب): ${topics.map((t) => `${t.slug}=${t.kicker}`).join(" · ")}`);
for (const d of kickerDrift) console.log(`ℹ ترقيم محفوظ اتصلّح تلقائيًا — ${d}`);
