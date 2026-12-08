#!/usr/bin/env node
// بوابة عائلات المثال: كل عائلة «مثال X.Y» أو «مثال X–Y» لازم فيها بطاقة واحدة على الأقل
// فيها علامة على **المعطيات** — مش على الطريقة.
// الصيغ التسعة، والشرط: الصيغة لازم تكون في جملة فيها (بيانات · معطيات · أرقام · مثال · حالة).
// ممنوع البحث على السيقان («افتراضي» · «مفترض»): «افتراض» لوحدها منهج مش علامة.
import fs from "node:fs";
import path from "node:path";
const ROOT = process.cwd();
const PHRASES = ["بيانات تجريبية", "بافتراض", "بيانات افتراضية", "مثال افتراضي", "مثال توضيحي", "مثال تطبيقي", "مفترضة", "تقديرية", "من صنع"];
const NOUNS = ["بيانات", "معطيات", "أرقام", "مثال", "حالة"];
const norm = (s) => String(s || "").replace(/[\u2013\u2014]/g, "-").replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
const sentences = (t) => String(t || "").split(/[\n.؟!؛]+/).map((s) => s.trim()).filter(Boolean);
function markersIn(card) {
  // العلامة بتتقرا من جسم البطاقة (body) — العنوان والمرجع مش مكان إقرار المعطيات
  const out = [];
  for (const s of sentences([card.body].filter(Boolean).join("\n"))) {
    if (!NOUNS.some((n) => s.includes(n))) continue;
    for (const p of PHRASES) if (s.includes(p)) out.push(p);
  }
  return [...new Set(out)];
}
const fams = new Map();
const byPhrase = new Map(PHRASES.map((p) => [p, 0]));
let cardsWithMarker = 0;
for (const v of fs.readdirSync(path.join(ROOT, "content/encyclopedia")).filter((d) => /^v\d+$/.test(d)))
  for (const ch of fs.readdirSync(path.join(ROOT, "content/encyclopedia", v)).filter((d) => /^(ch\d+|apx\w+)$/.test(d))) {
    const doc = JSON.parse(fs.readFileSync(path.join(ROOT, "content/encyclopedia", v, ch, "cards.json"), "utf8"));
    for (const card of doc.cards || []) {
      const hits = markersIn(card);
      if (hits.length) { cardsWithMarker++; for (const h of hits) byPhrase.set(h, byPhrase.get(h) + 1); }
      const m = /^\s*مثال\s+(\d+)\s*[.\-\u2013\u2014]\s*(\d+)/.exec(norm(card.title));
      if (!m) continue;
      const key = `${m[1]}.${m[2]}`;
      if (!fams.has(key)) fams.set(key, { cards: 0, marked: 0, where: [], ids: [] });
      const f = fams.get(key);
      f.cards++;
      if (hits.length) { f.marked++; if (f.ids.length < 2) f.ids.push(card.unit_id); }
      if (!f.where.includes(`${v}/${ch}`)) f.where.push(`${v}/${ch}`);
    }
  }
const bare = [...fams.entries()].filter(([, f]) => f.marked === 0).sort((a, b) => a[0].localeCompare(b[0], "en", { numeric: true }));
const totalCards = [...fams.values()].reduce((a, f) => a + f.cards, 0);
console.log(`عائلات المثال: ${fams.size} · ${totalCards} بطاقة · منها ${fams.size - bare.length} فيها علامة على المعطيات · ${bare.length} بلا علامة`);
console.log(`بطاقات الموسوعة (cards.json فقط — بنك الدروس topics نظام تاني مش داخل العد): ${cardsWithMarker} بطاقة فيها علامة في body (بشرط الجملة) — ${PHRASES.map((p) => `${p} ${byPhrase.get(p)}`).join(" · ")}`);
if (bare.length) {
  console.log("🔴 عائلات محتاجة سطر (بتروح للمكتبة بالاسم):");
  for (const [k, f] of bare) console.log(`  · مثال ${k} — ${f.cards} بطاقة · ${f.where.join(" · ")}`);
}
console.log(bare.length ? `RESULT: FAIL (${bare.length} عائلة بلا علامة من ${fams.size})` : `RESULT: OK (${fams.size} عائلة كلها بعلامة)`);
process.exit(bare.length ? 1 : 0);
