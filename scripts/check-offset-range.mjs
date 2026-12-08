#!/usr/bin/env node
// السؤال: كل صفحة مطبوعة في البطاقات تقع في مدى صف إزاحة واحد بالظبط؟
// printed_span = pdf_span − offset. صفر صفوف = صفحة غير قابلة للوصول، أكتر من صف = تداخل.
import fs from "node:fs";
import path from "node:path";
const ROOT = process.cwd();
const AR = (s) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
function rangeOf(ch) {
  let m = /PDF\s*(\d+)\s*[–—-]\s*(\d+)/.exec(ch); if (m) return [+m[1], +m[2]];
  m = /حتى\s*PDF\s*(\d+)/.exec(ch); if (m) return [1, +m[1]];
  m = /من\s*PDF\s*(\d+)/.exec(ch); if (m) return [+m[1], Infinity];
  return null;
}
const rows = new Map();
for (const line of fs.readFileSync(path.join(ROOT, "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split("\n").slice(1)) {
  if (!line.trim() || line.startsWith("#")) continue;
  const c = line.split(",");
  const code = (c[0] || "").trim().replace(/^0+(?=\d)/, "");
  if (!/^\d+$/.test(code)) continue;
  const off = AR((c[3] || "").trim());
  const rng = rangeOf(AR(c[2] || ""));
  if (!rows.has(code)) rows.set(code, { numeric: 0, spans: [] });
  const e = rows.get(code);
  if (/^[+-]\d+$/.test(off)) { e.numeric++; if (rng) e.spans.push({ a: rng[0] - +off, b: rng[1] - +off, ch: AR(c[2] || "") }); }
}
const stats = { cards: 0, ok: 0, none: [], two: [], noRows: 0, noNumeric: 0, noRange: 0 };
for (const v of fs.readdirSync(path.join(ROOT, "content/encyclopedia")).filter((d) => /^v\d+$/.test(d)))
  for (const ch of fs.readdirSync(path.join(ROOT, "content/encyclopedia", v)).filter((d) => /^ch\d+$/.test(d))) {
    const doc = JSON.parse(fs.readFileSync(path.join(ROOT, "content/encyclopedia", v, ch, "cards.json"), "utf8"));
    for (const card of doc.cards || []) {
      const ref = AR(String(card.source_ref || ""));
      const mc = /كود\s*(\d+)/.exec(ref);
      const mrange = /ص\s*(\d+)\s*-\s*(\d+)/.exec(ref), msingle = /ص\s*(\d+)/.exec(ref);
      if (!mc || !msingle) continue;
      stats.cards++;
      const code = mc[1].replace(/^0+(?=\d)/, "");
      const p = +msingle[1], pEnd = mrange ? +mrange[2] : p;
      const e = rows.get(code);
      if (!e) { stats.noRows++; continue; }
      if (!e.numeric) { stats.noNumeric++; continue; }
      if (!e.spans.length) { stats.noRange++; continue; }
      // لو البطاقة بتسمّي الباب (II.4 / II.5 / §6.21)، احسب على صفوف الباب ده بس
      // الباب/الملحق: II.5 أو 16A. البطاقة اللي بتسمّي ملحق تتحسب على صف الملحق بس،
      // واللي مش بتسمّي ملحق تتحسب على صفوف المتن بس.
      const token = /(II\.\d+)/.exec(ref)?.[1] || /(\d{1,2}A)\b/.exec(ref)?.[1];
      const isAppx = (ch) => /(II\.\d+|\d{1,2}A\b)/.test(ch);
      let cand = token ? e.spans.filter((s) => s.ch.includes(token))
                       : e.spans.filter((s) => !isAppx(s.ch));
      const measured = cand.filter((s) => s.ch.startsWith("مقيس"));
      if (measured.some((s) => p >= s.a && pEnd <= s.b)) cand = measured;
      const n = cand.filter((s) => p >= s.a && pEnd <= s.b).length;
      if (n === 1) stats.ok++;
      else if (n === 0) stats.none.push(`${card.unit_id} كود ${code} ص ${p}${pEnd !== p ? "-" + pEnd : ""}${token ? " (" + token + ")" : ""}`);
      else stats.two.push(`${card.unit_id} كود ${code} ص ${p} (${n})`);
    }
}
console.log("السؤال: كل صفحة مطبوعة في البطاقات تقع في مدى صف إزاحة واحد بالظبط؟");
console.log(`بطاقات بكود وصفحة: ${stats.cards} · داخل مدى واحد: ${stats.ok} · صفر مدى: ${stats.none.length} · أكتر من مدى: ${stats.two.length}`);
console.log(`كود بلا أي صف: ${stats.noRows} · كود بصفوف بلا إزاحة رقمية: ${stats.noNumeric} · كود بإزاحة بلا مدى مكتوب: ${stats.noRange}`);
if (stats.none.length) console.log(`صفر مدى (أول ١٠): ${stats.none.slice(0, 10).join(" · ")}`);
if (stats.two.length) console.log(`تداخل (أول ١٠): ${stats.two.slice(0, 10).join(" · ")}`);
process.exit(stats.none.length || stats.two.length ? 1 : 0);
