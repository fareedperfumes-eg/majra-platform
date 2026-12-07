#!/usr/bin/env node
/**
 * scripts/build-encyclopedia.mjs — يبني بيانات الموسوعة من content/encyclopedia/vN/ وقت البناء.
 *
 * قواعد من spec.md:
 *  - manifest.json هو مصدر الترتيب (order)، مش أسماء المجلدات.
 *  - ch00 أولاً، والملاحق (apxA/apxB) في آخر المجلد.
 *  - ترتيب البطاقات = ترتيب المصفوفة، ممنوع إعادة ترتيب أو دمج أو قصّ.
 *  - source_ref لا يخرج للطالب: بيتكتب في ملف أدمن لوحده ومش بيتصدّر في src/data.
 *
 * الناتج:
 *   src/data/encyclopedia.ts          → volumes + chapters + cards (من غير source_ref)
 *   src/data/encyclopedia-admin.json  → نفس البطاقات + source_ref (للأدمن فقط)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "content/encyclopedia");
const TYPES = new Set(["concept", "rule", "number", "example", "mistake", "check"]);
let bad = 0;
const fail = (m) => {
  console.error(`✗ ${m}`);
  bad++;
};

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
    const file = path.join(vdir, ch.file ?? `${ch.path}cards.json`);
    if (!fs.existsSync(file)) {
      fail(`${dir}/${ch.path}: ملف الفصل مش موجود`);
      continue;
    }
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    const cards = data.cards ?? [];
    if (ch.count !== undefined && cards.length !== ch.count) {
      fail(`${dir}/${ch.chapter ?? ch.path}: العد في المانيفست ${ch.count} ≠ البطاقات ${cards.length}`);
    }
    const seen = new Set();
    const pub = [];
    const adm = [];
    for (const [k, c] of cards.entries()) {
      const where = `${dir}/${ch.chapter ?? ch.path} بطاقة ${k + 1}`;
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
    chapters.push({
      key: data.chapter ?? ch.path.replace(/\/$/, ""),
      order: ch.order,
      titleAr: ch.title_ar ?? data.title_ar ?? "",
      titleEn: ch.title_en ?? data.title_en ?? "",
      count: pub.length,
      cards: pub,
    });
    admin[`${man.volume}/${chapters[chapters.length - 1].key}`] = adm;
    totalCards += pub.length;
    totalChapters++;
  }

  volumes.push({
    v: man.volume,
    titleAr: man.title_ar ?? "",
    titleEn: man.title_en ?? "",
    chapters,
  });
}

if (bad) {
  console.error(`✗ ${bad} خطأ — مفيش ملف اتكتب.`);
  process.exit(1);
}

const ts = `/** مخرَج من scripts/build-encyclopedia.mjs — لا يُحرَّر باليد.
 *  المصدر: content/encyclopedia/vN/ (manifest.json + chNN/cards.json).
 *  source_ref مش موجود هنا خالص: بيتكتب في src/data/encyclopedia-admin.json للأدمن بس. */
export type EncCardType = "concept" | "rule" | "number" | "example" | "mistake" | "check";
export type EncCard = { id: string; type: EncCardType; title: string; body: string; figure?: string };
export type EncChapter = { key: string; order: number; titleAr: string; titleEn: string; count: number; cards: EncCard[] };
export type EncVolume = { v: number; titleAr: string; titleEn: string; chapters: EncChapter[] };

export const volumes: EncVolume[] = ${JSON.stringify(volumes)};

export const encyclopediaStats = ${JSON.stringify({ volumes: volumes.length, chapters: totalChapters, cards: totalCards })};

export function volumeByNumber(v: number): EncVolume | undefined {
  return volumes.find((x) => x.v === v);
}
export function chapterOf(v: number, key: string): EncChapter | undefined {
  return volumeByNumber(v)?.chapters.find((c) => c.key === key);
}
`;

fs.writeFileSync(path.join(ROOT, "src/data/encyclopedia.ts"), ts);
fs.writeFileSync(path.join(ROOT, "src/data/encyclopedia-admin.json"), JSON.stringify(admin, null, 1) + "\n");
console.log(`encyclopedia: ${volumes.length} مجلد · ${totalChapters} فصل · ${totalCards} بطاقة`);
