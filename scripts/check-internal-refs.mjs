// فاحص إحالات داخلية بكود البطاقة: كل V5.x.yyy في source_ref لازم يكون بطاقة موجودة في نفس المجلد.
import fs from "node:fs";
import path from "node:path";
const vol = process.argv[2] || "v5";
const dir = path.join("content/encyclopedia", vol);
const files = fs.readdirSync(dir).filter(f => /^ch\d+$/.test(f));
const exists = new Set();
for (const ch of files) {
  const p = path.join(dir, ch, "cards.json");
  if (!fs.existsSync(p)) continue;
  for (const c of JSON.parse(fs.readFileSync(p, "utf8")).cards || []) exists.add(c.unit_id);
}
const re = /V5\.\d+\.\d+/g;
let refs = 0; const dangling = [];
for (const ch of files) {
  const p = path.join(dir, ch, "cards.json");
  if (!fs.existsSync(p)) continue;
  for (const c of JSON.parse(fs.readFileSync(p, "utf8")).cards || []) {
    for (const m of String(c.source_ref || "").matchAll(re)) {
      refs++;
      if (!exists.has(m[0])) dangling.push(`${c.unit_id} → ${m[0]}`);
    }
  }
}
console.log(`بطاقات في ${vol}: ${exists.size} · إحالات بكود بطاقة: ${refs} · معلّقة: ${dangling.length}`);
if (dangling.length) console.log(dangling.slice(0, 10).join(" | "));
