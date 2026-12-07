#!/usr/bin/env node
/**
 * scripts/build-bank.mjs — ينقل بنك الأسئلة الكامل من المصدر (rafid/data/bank-index.js)
 * إلى public/data/bank.json بلا تغيير في النص: السؤال، نص الإجابة، معايير التقييم.
 * 3938 سؤالًا، 158 موضوعًا، 5 أنواع.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = process.env.RAFID_BANK ?? "/downloads/rafid-clone/data/bank-index.js";

const ctx = { console };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(SRC, "utf8"), ctx);
const B = ctx.BANK_INDEX;
if (!B?.items?.length) throw new Error("BANK_INDEX فاضي أو مش موجود");

const ttById = new Map();
for (const i of B.items) if (i.tt) ttById.set(i.t, i.tt);
const items = B.items.map((i) => ({
  i: i.i,
  t: i.t,
  g: i.g,
  q: i.q ?? "",
  e: i.e ?? "",
  n: i.n ?? "",
  h: i.h ?? "",
}));

const groups = {};
const topics = {};
for (const it of items) {
  groups[it.g] = (groups[it.g] ?? 0) + 1;
  const t = (topics[it.t] ??= { n: 0, ar: ttById.get(it.t) ?? it.t });
  t.n++;
}

fs.mkdirSync(path.join(ROOT, "public/data"), { recursive: true });
fs.writeFileSync(
  path.join(ROOT, "public/data/bank.json"),
  JSON.stringify({ v: 1, count: items.length, built: B.built ?? "", groups, topics, items })
);
console.log("bank:", items.length, JSON.stringify(groups), "topics", Object.keys(topics).length);
