#!/usr/bin/env node
/**
 * scripts/build-shelf-cards.mjs — ينقل من المصدر:
 *   rafid/data/shelf.js       → public/data/shelf.json  (رف المجلدات: 252 عنوانًا، 21 رفًا)
 *   rafid/data/flash-cards.js → public/data/cards.json  (5752 بطاقة مراجعة)
 * النصوص منقولة حرفيًا.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = process.env.RAFID_DIR ?? "/downloads/rafid-clone/data";

function load(file, key) {
  const ctx = { console };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(SRC, file), "utf8"), ctx);
  return ctx[key];
}

// ── الرف ───────────────────────────────────────────────────────────────
const shelf = load("shelf.js", "SHELF") ?? [];
const specs = load("shelf.js", "SHELF_SPECIALTIES") ?? [];
const shelfOut = {
  v: 1,
  count: shelf.length,
  specialties: specs.map((s) => ({ name: s.name, n: s.n, tracks: s.tracks ?? [] })),
  items: shelf.map((i) => ({
    i: i.i,
    t: i.t,
    sp: i.sp ?? "",
    ty: i.ty ?? "",
    au: i.au ?? "",
    p: i.p ?? null,
    mb: i.mb ?? null,
    sh: i.sh ?? "",
    sn: i.sn ?? "",
    note: i.note ?? "",
  })),
};
fs.writeFileSync(path.join(ROOT, "public/data/shelf.json"), JSON.stringify(shelfOut));

// ── البطاقات ───────────────────────────────────────────────────────────
const F = load("flash-cards.js", "FLASH_CARDS");
const topics = {};
for (const c of F.cards) if (c.tt) topics[c.t] = c.tt;
const cardsOut = {
  v: 1,
  built: F.built ?? "",
  count: F.cards.length,
  counts: F.counts ?? {},
  topics,
  cards: F.cards.map((c) => ({ i: c.i, t: c.t, s: c.s, f: c.f ?? "", b: c.b ?? "" })),
};
fs.writeFileSync(path.join(ROOT, "public/data/cards.json"), JSON.stringify(cardsOut));

fs.writeFileSync(
  path.join(ROOT, "src/data/cards-counts.json"),
  JSON.stringify({ count: cardsOut.count, counts: cardsOut.counts, topics: Object.keys(topics).length }, null, 1)
);

console.log("shelf:", shelfOut.count, "shelves", new Set(shelfOut.items.map((i) => i.sn)).size);
console.log("cards:", cardsOut.count, JSON.stringify(cardsOut.counts), "topics", Object.keys(topics).length);
