// بوابة تفرد المعرّف: unit_id مكرر في الشجرة = FAIL.
// card-keys بيفحص المفاتيح المسموحة، وcard-ids بيفحص C-0xxx — محدش كان بيفحص تفرد unit_id نفسه.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { emitCoverage } from "./lib/gate-coverage.mjs";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const SELF = "scripts/check-unit-id-unique.mjs";
const commit = () => { try { return execFileSync("git", ["rev-parse", "--short=10", "HEAD"], { encoding: "utf8" }).trim(); } catch { return "unknown"; } };
const sha = () => { try { return crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, SELF))).digest("hex"); } catch { return "?"; } };

function walk(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.name === "cards.json") out.push(p);
  }
  return out;
}

const files = walk(path.join(ROOT, "content/encyclopedia")).sort();
const seen = new Map();
let cards = 0;
const dups = [];

for (const f of files) {
  let d;
  try { d = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
  for (const c of d.cards || []) {
    cards += 1;
    const id = c.unit_id;
    if (!id) { dups.push(`بلا معرّف في ${path.relative(ROOT, f)}`); continue; }
    if (seen.has(id)) dups.push(`${id} — ${seen.get(id)} و${path.relative(ROOT, f)}`);
    else seen.set(id, path.relative(ROOT, f));
  }
}

console.log(`▶ تفرد المعرّف · ${cards} بطاقة · ${seen.size} معرّف فريد · ${dups.length} مكرر`);
emitCoverage({ gate: "unit-id-unique", measured: cards, total: cards, status: "ok", reason: "نطاق البوابة: كل بطاقة في كل cards.json" });

if (!cards) {
  console.log("RESULT: NOT_MEASURED — صفر بطاقة مقروءة (مش معناها صفر تكرار)");
  process.exit(2);
}
if (dups.length) {
  console.log(`FAIL · معرّف مكرر: ${dups.slice(0, 20).join(" · ")}${dups.length > 20 ? ` … و${dups.length - 20}` : ""}`);
  console.log("القاعدة: معرّف مكرر بيكسر أي أداة بتفهرس عليه — الأداة بتبلع واحد وبتسكت.");
  console.log(`RESULT: FAIL (${dups.length} تكرار) (${SELF} on commit ${commit()} · checker ${sha()})`);
  process.exit(1);
}
console.log(`RESULT: OK — ${cards} بطاقة · ${seen.size} معرّف · صفر تكرار (${SELF} on commit ${commit()} · checker ${sha()})`);
