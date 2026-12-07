import fs from "node:fs";
const d = JSON.parse(fs.readFileSync("/downloads/majra-platform/public/data/search.json", "utf8"));
function norm(s) {
  return s
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}
function bare(s) {
  return s.split(" ").map((w) => w.replace(/^ال/, "")).join(" ");
}
const HAS_DIGITS = /[0-9\u0660-\u0669\u06f0-\u06f9]/;
function search(q) {
  if (HAS_DIGITS.test(q)) return { blocked: true, hits: [], total: 0 };
  const nq = norm(q);
  const terms = bare(nq).split(" ").filter(Boolean);
  const scored = [];
  for (const i of d.items) {
    const t = norm(i.title);
    const tb = bare(t);
    const k = bare(norm(i.keys + " " + i.sub));
    let s = 0, ok = true;
    for (const term of terms) {
      if (t.startsWith(term) || tb.startsWith(term)) s += 6;
      else if (t.includes(term) || tb.includes(term)) s += 4;
      else if (k.includes(term)) s += i.kind === "صفحة" ? 3 : 1;
      else { ok = false; break; }
    }
    if (ok) scored.push({ i, s });
  }
  scored.sort((a, b) => b.s - a.s);
  return { blocked: false, hits: scored.slice(0, 60).map((x) => x.i), total: scored.length };
}
const words = process.argv.slice(2);
const out = {};
for (const w of words) {
  const r = search(w);
  const kinds = {};
  for (const h of r.hits) kinds[h.kind] = (kinds[h.kind] || 0) + 1;
  out[w] = { total: r.total, kinds, first: r.hits[0] ? { title: r.hits[0].title, url: r.hits[0].url, kind: r.hits[0].kind } : null };
}
console.log(JSON.stringify(out, null, 1));
