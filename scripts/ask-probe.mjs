#!/usr/bin/env node
/* scripts/ask-probe.mjs — بيشغّل أسئلة على محرك «اسأل المهندس» ويطبع أقرب ٣ بطاقات لكل سؤال.
 *
 * الاستخدام: node scripts/ask-probe.mjs data/ask-questions-real.txt
 * بيسيب نفس منطق AskEngine.tsx بالظبط (تطبيع · idf · عنوان ×٤ · حد القبول).
 */
import { tokens } from "./lib/ar-stem.mjs";
import fs from "node:fs";

const MIN_COVERAGE = 0.6, MIN_MASS = 0.4;

const ix = JSON.parse(fs.readFileSync("public/data/ask-index.json", "utf8"));
const file = process.argv[2] || "data/ask-questions-real.txt";
const qs = fs.readFileSync(file, "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

function probe(text) {
  const terms = tokens(text);
  const N = ix.total;
  const idf = (t) => { const df = (ix.post[t] || []).length; return df ? Math.log(1 + N / df) : 0; };
  const mass = terms.reduce((a, t) => a + idf(t), 0);
  const scores = new Map();
  let matched = 0;
  for (const t of terms) {
    const hits = ix.post[t];
    if (!hits) continue;
    matched++;
    const w = idf(t);
    const inTitle = new Set(ix.tk[t] || []);
    for (const i of hits) {
      const cur = scores.get(i) || { m: 0, s: 0 };
      cur.m += 1;
      cur.s += w * (inTitle.has(i) ? 5 : 1);
      scores.set(i, cur);
    }
  }
  const ranked = [...scores.entries()].sort((a, b) => (b[1].m - a[1].m) || (b[1].s - a[1].s));
  const available = terms.filter((t) => (ix.post[t] || []).length > 0).length;
  const coverage = available ? matched / available : 0;
  const availMass = terms.reduce((a, t) => a + ((ix.post[t] || []).length ? idf(t) : 0), 0);
  const ok = !!ranked.length && coverage >= MIN_COVERAGE && ranked[0][1].s >= MIN_MASS * availMass;
  const top = ranked.slice(0, 3).map(([i]) => ix.meta[i]).filter(Boolean);
  return { ok, coverage, terms: terms.length, top };
}

let answered = 0;
qs.forEach((q, n) => {
  const r = probe(q);
  if (r.ok) answered++;
  console.log(`${n + 1}. ${q}`);
  console.log(`   ${r.ok ? "إجابة" : "مش عندي"} · تغطية ${(r.coverage * 100).toFixed(0)}% · كلمات ${r.terms}`);
  for (const t of r.top) console.log(`     · ${t[0]} — ${String(t[3]).slice(0, 62)}`);
});
console.log(`\nإجمالي: ${qs.length} · جاوب: ${answered} · قال مش عندي: ${qs.length - answered}`);
