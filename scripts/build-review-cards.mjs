#!/usr/bin/env node
/**
 * build-review-cards.mjs — بطاقات المراجعة من بطاقات الموسوعة.
 *
 * البطاقة مش مؤلَّفة: كل بطاقة مراجعة أصلها بطاقة موسوعة عندها دليل (اقتباس أو مراجعة بصرية)
 * ومرجع صفحة في `source_ref`. اللي مالوش دليل أو مالوش مرجع صفحة مايدخلش — والقاعدة دي
 * بيتحقق منها `check-review-cards.mjs` بعد البناء، مش بنثق في البناء نفسه.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ENC = path.join(ROOT, "content/encyclopedia");
const OUT = path.join(ROOT, "public/data/review-cards.json");

const hasPage = (ref) => /ص\s*[0-9٠-٩]/.test(String(ref || ""));

function evidence(c) {
  const q = String(c.quote || "").trim();
  if (q) return { kind: "quote", text: q };
  const qv = c.quote_verified_visual;
  if (qv && typeof qv === "object" && String(qv.note || "").trim() && String(qv.page || "").trim()) {
    return { kind: "visual", text: String(qv.note).trim(), page: String(qv.page).trim() };
  }
  return null;
}

const items = [];
const skipped = { no_evidence: 0, no_page: 0 };
for (const vol of fs.readdirSync(ENC).filter((d) => /^v\d+$/.test(d)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))) {
  const vdir = path.join(ENC, vol);
  for (const ch of fs.readdirSync(vdir).filter((d) => /^ch\d+$/.test(d)).sort()) {
    const f = path.join(vdir, ch, "cards.json");
    if (!fs.existsSync(f)) continue;
    const doc = JSON.parse(fs.readFileSync(f, "utf8"));
    for (const c of doc.cards || []) {
      if (c.hidden === true || c.merged_into) continue;
      const ev = evidence(c);
      if (!ev) {
        skipped.no_evidence += 1;
        continue;
      }
      if (!hasPage(c.source_ref)) {
        skipped.no_page += 1;
        continue;
      }
      items.push({
        id: c.unit_id,
        vol,
        chapter: ch,
        type: c.type,
        front: c.title,
        back: c.body,
        evidence_kind: ev.kind,
        evidence: ev.text,
        source_ref: c.source_ref,
        href: `/encyclopedia/${vol}/${ch}/`,
      });
    }
  }
}

const doc = {
  generated_by: "scripts/build-review-cards.mjs",
  rule: "كل بطاقة مراجعة أصلها بطاقة موسوعة عندها دليل (اقتباس أو مراجعة بصرية) ومرجع صفحة في source_ref",
  total_cards: items.length,
  skipped,
  items,
};
fs.writeFileSync(OUT, JSON.stringify(doc, null, 1) + "\n");
console.log(`مراجعة: ${items.length} بطاقة من ${skipped.no_evidence + skipped.no_page + items.length} · من غير دليل ${skipped.no_evidence} · من غير مرجع صفحة ${skipped.no_page}`);
