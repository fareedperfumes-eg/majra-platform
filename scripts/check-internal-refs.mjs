#!/usr/bin/env node
// بوابة الإحالات الداخلية: كل «V<مجلد>.<فصل>.<رقم>» في source_ref لازم يكون بطاقة موجودة في نفس المجلد.
//
// ليه اتكتبت تاني: النسخة القديمة كانت `const vol = process.argv[2] || "v5"` بـregex مثبّت
// على `V5\.\d+\.\d+`، و`v5` هو المجلد الوحيد اللي فيه صفر إحالة داخلية. فالبوابة كانت
// بتطبع «معلّقة: 0» وتخرج 0 للأبد: مش لاقي = OK. الإحالات الحقيقية (١٠٣٠ في ستة مجلدات)
// مكانت مش مقاسة أصلًا، والبوابة مكانت بتفشل بأي حال.
import fs from "node:fs";
import path from "node:path";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ENC = path.join(ROOT, "content/encyclopedia");
const only = process.argv[2];
if (!fs.existsSync(ENC)) notMeasured("check-internal-refs", "content/encyclopedia مش موجود — مفيش بطاقات تتفحص");
const vols = fs.readdirSync(ENC).filter((d) => /^v\d+$/.test(d) && (!only || d === only)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
if (!vols.length) notMeasured("check-internal-refs", `مفيش مجلد مطابق${only ? ` لـ${only}` : ""} — مفيش حاجة تتفحص`);

let totalRefs = 0;
let totalDangling = 0;
const report = [];
for (const vol of vols) {
  const dir = path.join(ENC, vol);
  const chapters = fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isDirectory());
  const exists = new Set();
  const cards = [];
  for (const ch of chapters) {
    const p = path.join(dir, ch, "cards.json");
    if (!fs.existsSync(p)) continue;
    let doc;
    try { doc = JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) { report.push(`⚠ ${vol}/${ch}: cards.json مش مقروء — ${e.message}`); continue; }
    for (const c of doc.cards || []) { exists.add(c.unit_id); cards.push(c); }
  }
  const re = new RegExp(`${vol.toUpperCase()}\\.\\d+\\.\\d+`, "g");
  let refs = 0;
  const dangling = [];
  for (const c of cards) {
    for (const m of String(c.source_ref || "").matchAll(re)) {
      refs += 1;
      if (!exists.has(m[0])) dangling.push(`${c.unit_id} → ${m[0]}`);
    }
  }
  totalRefs += refs;
  totalDangling += dangling.length;
  report.push(`  ${vol}: ${exists.size} بطاقة · ${refs} إحالة بكود بطاقة · معلّقة ${dangling.length}${dangling.length ? " — " + dangling.slice(0, 5).join(" | ") : ""}`);
}

if (!totalRefs) notMeasured("check-internal-refs", `صفر إحالة داخلية في ${vols.length} مجلد — شكل الإحالة اتغيّر أو الإحالات اتشالت، ومفيش حاجة تتقاس`);
console.log(`▶ بوابة الإحالات الداخلية · ${vols.length} مجلد · ${totalRefs} إحالة · ${totalDangling} معلّقة`);
for (const r of report) console.log(r);
if (totalDangling) {
  console.log(`RESULT: FAIL (check-internal-refs: ${totalDangling} إحالة على بطاقة مش موجودة)`);
  process.exit(1);
}
console.log(`RESULT: OK (check-internal-refs: ${totalRefs} إحالة كلها بتشاور على بطاقات موجودة)`);
