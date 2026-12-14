#!/usr/bin/env node
/**
 * scripts/build-cards.mjs — يبني بطاقات الوحدات من content/cards/<code>.json وقت البناء.
 *
 * قواعد المحتوى (مفروضة هنا، مش بالكلام):
 *  1) كود الوحدة لازم يكون موجود في src/data/curriculum.ts (470 وحدة).
 *  2) كل بطاقة لازم يكون فيها: id · type · title · body · source · quote_ok.
 *  3) quote_ok = true مسموح بس لو source.kind = "public-domain" أو "encyclopedia"
 *     (المجلدات الثمانية مؤلَّفة للمنصة، فالنقل منها مسموح).
 *     أي مصدر تاني (all-rights-reserved / authored / unknown) لازم quote_ok = false.
 *  4) source مش بيتصدّر للطالب: المولّد بيكتب ملفين — واحد للطالب (من غير source)
 *     وواحد للأدمن فيه source كامل.
 *
 * الناتج:
 *   src/data/cards.ts         → unitCards (من غير source) + unitCardStats
 *   src/data/cards-admin.json → نفس البطاقات + source (للأدمن فقط، مش مستورد في أي صفحة)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
import { CARD_TYPES_SET as TYPES, resolveCardType } from "./lib/card-types.mjs";
const SOURCE_KINDS = new Set(["public-domain", "authored", "all-rights-reserved", "encyclopedia", "unknown", "topic"]);
const fail = (m) => {
  console.error(`✗ ${m}`);
  process.exitCode = 1;
};
const warn = (m) => console.warn(`! ${m}`);

// ── عزل الأرقام والوحدات LTR
// قاعدة: الرقم مع وحدته البسيطة يتلف في U+2066…U+2069 عشان ما يتقلبش ترتيبه.
// الوحدات المركّبة (م³/ث · كجم/م³ · لتر/ث …) ممنوعة في جسم البطاقة خالص:
// بتتكسر في النص العربي، فالحل إنها تتقال بالكلام مرة واحدة قبل قايمة الأرقام.
const UNITS = ["م/ث", "م³", "م²", "مم", "سم", "كجم", "%", "ث"];
const COMPOSITE = /(?:م[³²]|سم[³²]|مم[³²]|كجم|لتر|ل)\s*\/\s*(?:ث|ثانية|يوم|ساعة|م|م³|م²|كجم|لتر|ل)/;
const esc = (u) => u.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NUM_RE = new RegExp(`([0-9]+(?:[.,][0-9]+)?)(\\s?)(${UNITS.map(esc).join("|")})`, "g");
function isolate(text) {
  const s = String(text);
  if (s.includes("\u2066")) return s; // متعمول قبل كده
  // لفة واحدة بس: رقم + وحدته مع بعض. مفيش لفة تانية عشان ما يحصلش تعشيش.
  return s.replace(NUM_RE, (m) => `\u2066${m}\u2069`);
}

// ── الوحدات من المنهج
const cur = (() => {
  const src = fs.readFileSync(path.join(ROOT, "src/data/curriculum.ts"), "utf8");
  const at = src.indexOf("= {");
  return JSON.parse(src.slice(at + 2, src.lastIndexOf("}") + 1));
})();
const units = new Map();
for (const s of cur.series) {
  s.units.forEach((title, i) => {
    const code = `${s.n}-${String(i + 1).padStart(2, "0")}`;
    units.set(code, { title, series: s.n, seriesAr: s.ar });
  });
}

// ── البطاقات
const dir = path.join(ROOT, "content/cards");
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort() : [];
const publicCards = {};
const adminCards = {};
const seenIds = new Set();
let totalCards = 0;

for (const f of files) {
  const raw = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  const code = raw.unit ?? path.basename(f, ".json");
  const unit = units.get(code);
  if (!unit) {
    fail(`${f}: كود الوحدة "${code}" مش موجود في المنهج`);
    continue;
  }
  if (!Array.isArray(raw.cards) || !raw.cards.length) {
    fail(`${f}: مفيش بطاقات`);
    continue;
  }
  if (raw.title && raw.title !== unit.title) {
    warn(`${f}: عنوان الملف "${raw.title}" مختلف عن عنوان المنهج "${unit.title}" — بستخدم عنوان المنهج`);
  }
  const list = [];
  const admin = [];
  for (const [k, c] of raw.cards.entries()) {
    const where = `${f} بطاقة ${k + 1}`;
    for (const field of ["id", "type", "title", "body", "source", "quote_ok"]) {
      if (c[field] === undefined || c[field] === null || c[field] === "") fail(`${where}: ناقص ${field}`);
    }
    const rt = resolveCardType(c.type);
    if (!TYPES.has(rt.type)) fail(`${where}: نوع غير معروف "${c.type}"`);
    c.type = rt.type;
    c.type_original = rt.type_original;
    if (seenIds.has(c.id)) fail(`${where}: id مكرر "${c.id}"`);
    seenIds.add(c.id);
    if (typeof c.quote_ok !== "boolean") fail(`${where}: quote_ok لازم true/false`);
    const kind = c.source?.kind ?? "unknown";
    if (!SOURCE_KINDS.has(kind)) fail(`${where}: source.kind غير معروف "${kind}"`);
    if (c.quote_ok === true && kind !== "public-domain" && kind !== "encyclopedia") {
      fail(`${where}: quote_ok = true مسموح بس لمصدر public-domain أو مجلدات الموسوعة (المصدر: ${kind})`);
    }
    if (kind === "all-rights-reserved" && c.quote_ok !== false) {
      fail(`${where}: مصدر all-rights-reserved لازم quote_ok = false`);
    }
    const body = isolate(String(c.body).trim());
    const title = isolate(String(c.title).trim());
    if (body.length < 20) fail(`${where}: الجسم قصير أوي (${body.length} حرف)`);
    const lam = String(c.body).match(/لـ\s*[A-Za-z]/);
    if (lam) {
      fail(`${where}: «${lam[0]}» — لام + تطويل قبل حرف لاتيني بتتقري «g» في الحجم الصغير. استخدم «من» أو مسافة`);
    }
    const comp = String(c.body).match(COMPOSITE);
    if (comp) {
      fail(
        `${where}: وحدة مركّبة "${comp[0]}" — اكتبها بالكلام مرة واحدة قبل قايمة الأرقام ` +
          `(مثال: «بالمتر المكعب في الثانية: 0.0206، 0.0105») أو استخدم وحدة بسيطة`,
      );
    }
    list.push({ id: c.id, type: c.type, title, body });
    admin.push({ id: c.id, unit: code, type: c.type, title, body, source: c.source, quote_ok: c.quote_ok });
  }
  publicCards[code] = list;
  adminCards[code] = admin;
  totalCards += list.length;
}

if (!process.exitCode) {
  const stats = {
    unitsWithCards: Object.keys(publicCards).length,
    totalUnits: units.size,
    totalCards,
    generated: "scripts/build-cards.mjs",
  };
  const ts = `/** مخرَج من scripts/build-cards.mjs — لا يُحرَّر باليد.
 *  المصدر: content/cards/<code>.json. الحقل source مش بيتصدّر هنا خالص (للأدمن بس). */
export type UnitCardType = "concept" | "rule" | "number" | "example" | "mistake" | "check";
export type UnitCard = { id: string; type: UnitCardType; title: string; body: string };

export const unitCardStats = ${JSON.stringify(stats)} as const;

export const unitCards: Record<string, UnitCard[]> = ${JSON.stringify(publicCards, null, 1)};

export function cardsFor(code: string): UnitCard[] {
  return unitCards[code] ?? [];
}
`;
  fs.writeFileSync(path.join(ROOT, "src/data/cards.ts"), ts);
  fs.writeFileSync(path.join(ROOT, "src/data/cards-admin.json"), JSON.stringify(adminCards, null, 1) + "\n");
  console.log(
    `cards: ${stats.totalCards} بطاقة في ${stats.unitsWithCards} وحدة من ${stats.totalUnits} — ` +
      `(${((stats.unitsWithCards / stats.totalUnits) * 100).toFixed(1)}%)`
  );
} else {
  console.error("✗ فيه أخطاء فوق — مفيش ملف اتكتب.");
}
