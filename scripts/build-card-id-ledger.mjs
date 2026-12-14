#!/usr/bin/env node
/* scripts/build-card-id-ledger.mjs — سجل الأرقام مُولَّد من الشجرة، مش مكتوب بالإيد.
 * قرار المالك ١٤ ديسمبر ٢٠٢٦: السجل وصف للحالة، والشجرة هي الحالة.
 * أي فرق بينهم مستحيل، مش عيب بيتصلح. التاريخ (reassign) في docs/card-id-history.csv.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const TREE = path.join(ROOT, "content/encyclopedia");
const OUT = path.join(ROOT, "docs/card-id-ledger.csv");

const rows = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === "cards.json") {
      const rel = path.relative(TREE, p).split(path.sep);
      const volume = rel[0], chapter = rel[1];
      const doc = JSON.parse(fs.readFileSync(p, "utf8"));
      for (const c of doc.cards || []) {
        const ref = String(c.ref || "").trim();
        if (!/^C-\d{4}$/.test(ref)) continue;
        const m = String(c.source_ref || "").match(/كود\s*(\d{1,3})/);
        rows.push({ ref, code: m ? m[1] : "", unit_id: c.unit_id || "", volume, chapter });
      }
    }
  }
};
walk(TREE);
rows.sort((a, b) => a.ref.localeCompare(b.ref, "en", { numeric: true }));
const head = "card_id,code,unit_id,volume,chapter,source";
const body = rows.map((r) => [r.ref, r.code, r.unit_id, r.volume, r.chapter, `tree:${r.volume}/${r.chapter}`].join(","));
fs.writeFileSync(OUT, `${head}\n${body.join("\n")}\n`, "utf8");

// سجل «كل رقم اتولد مرة» — append-only. البوابة بتقارنه بالشجرة: رقم اختفى من غير
// سطر إزالة في docs/card-removals.md = شجرة بتفقد بطاقات في الهدوء.
const EVER = path.join(ROOT, "docs/card-ids-ever.txt");
const ever = new Set();
if (fs.existsSync(EVER)) {
  for (const l of fs.readFileSync(EVER, "utf8").split(/\r?\n/)) {
    const v = l.trim();
    if (/^C-\d{4}$/.test(v)) ever.add(v);
  }
}
let added = 0;
for (const r of rows) if (!ever.has(r.ref)) { ever.add(r.ref); added++; }
fs.writeFileSync(EVER, [...ever].sort((a, b) => a.localeCompare(b, "en", { numeric: true })).join("\n") + "\n", "utf8");
console.log(`▶ card-ids-ever: ${ever.size} رقم مسجّل (+${added} جديد)`);
console.log(`▶ card-id-ledger: ${rows.length} مرجع مولّد من الشجرة → docs/card-id-ledger.csv`);
