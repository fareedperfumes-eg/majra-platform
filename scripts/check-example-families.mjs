#!/usr/bin/env node
// بوابة عائلات المثال: كل عائلة «مثال X.Y» لازم فيها بطاقة واحدة على الأقل فيها علامة من الست صيغ.
// العلامة في البطاقة؛ السطر الموحّد «مثال تطبيقي — معطياته مفترضة» نص عرض للمنصة، مش نص بيتكتب في البطاقة.
import fs from "node:fs";
import path from "node:path";
const ROOT = process.cwd();
const MARKERS = ["بيانات تجريبية", "بافتراض", "بيانات افتراضية", "مثال افتراضي", "مثال توضيحي", "مثال تطبيقي"];
const fams = new Map();
const markerByPhrase = new Map(MARKERS.map((m) => [m, 0]));
let cardsWithMarker = 0;
for (const v of fs.readdirSync(path.join(ROOT, "content/encyclopedia")).filter((d) => /^v\d+$/.test(d)))
  for (const ch of fs.readdirSync(path.join(ROOT, "content/encyclopedia", v)).filter((d) => /^(ch\d+|apx\w+)$/.test(d))) {
    const doc = JSON.parse(fs.readFileSync(path.join(ROOT, "content/encyclopedia", v, ch, "cards.json"), "utf8"));
    for (const card of doc.cards || []) {
      const m = /^\s*مثال\s+(\d+\.\d+)/.exec(String(card.title || ""));
      const blob = JSON.stringify(card);
      const hits = MARKERS.filter((k) => blob.includes(k));
      if (hits.length) { cardsWithMarker++; for (const h of hits) markerByPhrase.set(h, markerByPhrase.get(h) + 1); }
      if (!m) continue;
      const key = m[1];
      if (!fams.has(key)) fams.set(key, { cards: 0, marked: 0, ids: [], where: [] });
      const f = fams.get(key);
      f.cards++;
      if (hits.length) { f.marked++; if (f.ids.length < 3) f.ids.push(card.unit_id); }
      if (!f.where.includes(`${v}/${ch}`)) f.where.push(`${v}/${ch}`);
    }
  }
const bare = [...fams.entries()].filter(([, f]) => f.marked === 0);
console.log(`عائلات «مثال X.Y»: ${fams.size} · منها ${fams.size - bare.length} فيها علامة · ${bare.length} بلا علامة`);
console.log(`بطاقات فيها علامة: ${cardsWithMarker} — ${MARKERS.map((m) => `${m} ${markerByPhrase.get(m)}`).join(" · ")}`);
if (bare.length) {
  console.log("🔴 عائلات بلا علامة (بتروح للمكتبة بالاسم):");
  for (const [k, f] of bare.sort((a, b) => a[0].localeCompare(b[0], "en", { numeric: true })))
    console.log(`  · مثال ${k} — ${f.cards} بطاقة · ${f.where.join(" · ")}`);
}
console.log(bare.length ? `RESULT: FAIL (${bare.length} عائلة بلا علامة من ${fams.size})` : `RESULT: OK (${fams.size} عائلة كلها بعلامة)`);
process.exit(bare.length ? 1 : 0);
