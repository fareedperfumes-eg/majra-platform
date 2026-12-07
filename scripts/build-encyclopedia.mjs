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
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "content/encyclopedia");
const OUT_DATA = path.join(ROOT, "public/data/encyclopedia");
const TYPES = new Set(["concept", "rule", "number", "example", "mistake", "check"]);
let bad = 0;
const fail = (m) => {
  console.error(`✗ ${m}`);
  bad++;
};

fs.rmSync(OUT_DATA, { recursive: true, force: true });
fs.mkdirSync(OUT_DATA, { recursive: true });

const volumes = [];
const admin = {};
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
      for (const f of ["unit_id", "type", "title", "source_ref"]) {
        if (!c[f]) fail(`${where}: ناقص ${f}`);
      }
      // جسم فاضي مسموح بس لو البطاقة شكل (figure) — ٨٥ بطاقة في الموسوعة كده.
      if (!c.body && !c.figure) fail(`${where}: جسم فاضي ومفيش شكل`);
      if (!TYPES.has(c.type)) fail(`${where}: نوع غير معروف ${c.type}`);
      if (seen.has(c.unit_id)) fail(`${where}: unit_id مكرر ${c.unit_id}`);
      seen.add(c.unit_id);
      pub.push({ id: c.unit_id, type: c.type, title: c.title, body: c.body ?? "", figure: c.figure || undefined });
      adm.push({ id: c.unit_id, type: c.type, title: c.title, body: c.body ?? "", figure: c.figure || undefined, source_ref: c.source_ref });
    }
    const payload = { v: man.volume, key, titleAr: ch.title_ar ?? data.title_ar ?? "", titleEn: ch.title_en ?? data.title_en ?? "", count: pub.length, cards: pub };
    const outDir = path.join(OUT_DATA, `v${man.volume}`);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, `${key}.json`), JSON.stringify(payload));
    chapters.push({ key, order: ch.order, titleAr: payload.titleAr, titleEn: payload.titleEn, count: pub.length });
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

if (bad) {
  console.error(`✗ ${bad} خطأ — مفيش ملف اتكتب.`);
  process.exit(1);
}

const ts = `/** مخرَج من scripts/build-encyclopedia.mjs — لا يُحرَّر باليد.
 *  فهرس المجلدات والفصول فقط. بطاقات كل فصل في public/data/encyclopedia/v<N>/<chapter>.json،
 *  وsource_ref في src/data/encyclopedia-admin.json (للأدمن، مش مستورد في أي صفحة). */
export type EncCardType = "concept" | "rule" | "number" | "example" | "mistake" | "check";
export type EncCard = { id: string; type: EncCardType; title: string; body: string; figure?: string };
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
      searchIndex.push({ v, c: ch.key, id: c.id, y: c.type, t: c.title, d, b: (c.body || "").slice(0, 400) });
    }
  }
}
fs.writeFileSync(path.join(OUT_DATA, "search-index.json"), JSON.stringify(searchIndex));
console.log(`بحث: ${searchIndex.length} بطاقة في الفهرس`);
console.log(`encyclopedia: ${volumes.length} مجلد · ${totalChapters} فصل · ${totalCards} بطاقة · ملفات ${fs.readdirSync(OUT_DATA).length} مجلد في public/data/encyclopedia`);
