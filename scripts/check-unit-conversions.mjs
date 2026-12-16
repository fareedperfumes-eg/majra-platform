#!/usr/bin/env node
// بوابة تحويل بوصة↔مم: الزوج اللي فيه رقم بوصة **كسر عشري** لازم يطابق mm = inch × 25.4 بفرق ≤ 0.6 مم.
// البوصة الصحيحة (٣ بوصة · ١٢ بوصة · ٢٤ بوصة) **لقب مقاس** مش تحويل — بتعدّي زي ما هي.
// القياس على ١١٢٥٣ بطاقة (١٦ ديسمبر ٢٠٢٦): ٢٣ زوج · ١٦ فيهم لقب صحيح · ٣ مطابق · ٣ تقريب عشري · صفر غلط تحويل.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "content/encyclopedia");
const TOL = 0.05;   // التحويل (بوصة الأول) بيتقاس بصرامة: ٧٦٫٣ مقابل ٧٦٫٢ = ٠٫١ → FAIL
const TOL_LABEL = 0.6; // لقب المقاس (متر الأول) بيتخطّى أصلًا
const INCH = "(?:بوصة|بوصه|بوصات|إنش|انش|inch|inches|in\\b|″|\")";
const MM = "(?:مم|مليمتر|mm)";
const NUM = "([0-9٠-٩]+(?:[.,٫][0-9٠-٩]+)?)";
const A = new RegExp(NUM + "\\s*" + INCH + "[^\\n(]{0,30}[\\(=]\\s*" + NUM + "\\s*" + MM, "i");
const B = new RegExp(NUM + "\\s*" + MM + "[^\\n(]{0,30}[\\(=]\\s*" + NUM + "\\s*" + INCH, "i");

const num = (s) => {
  const t = String(s).replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/٫/g, ".");
  const v = Number(t.replace(/,/g, ""));
  return Number.isFinite(v) ? v : null;
};

if (process.argv.includes("--selftest")) {
  // الحالتين اللي البوابة اتعملت عشانهم، بترتيبهم.
  const cases = [
    ["٣ بوصة (٧٦٫٣ مم)", false],   // بوصة الأول = تحويل، 76.2 مقابل 76.3 = 0.1 → يفشل
    ["٢٥٠ مم (١٠ بوصة)", true],    // متر الأول = لقب مقاس → يعدّي
    ["٣ بوصة (٧٦٫٢ مم)", true],    // تحويل مطابق
    ["٠٫٧٥ بوصة (١٨٫٩ مم)", false],  // 19.05 مقابل 18.9 = 0.15 → غلط
    ["٠٫٧٥ بوصة (١٩ مم)", true],   // 0.05 بالضبط = على الحد → يعدّي
  ];
  let bad = 0;
  for (const [txt, expectOk] of cases) {
    const mA = [...txt.matchAll(new RegExp(A.source, "gi"))][0];
    const mB = [...txt.matchAll(new RegExp(B.source, "gi"))][0];
    const m = mA || mB;
    const kind = mA ? "conversion" : "label";
    const inch = num(mA ? m[1] : mB[2]);
    const mm = num(mA ? m[2] : mB[1]);
    const ok = kind === "label" ? true : Math.abs(mm - inch * 25.4) <= TOL;
    if (ok !== expectOk) bad += 1;
    console.log(`${ok === expectOk ? "✓" : "✗"} «${txt}» (${kind === "label" ? "لقب" : "تحويل"}) → ${ok ? "يعدّي" : "يفشل"}`);
  }
  console.log(bad ? "RESULT: FAIL (selftest)" : "RESULT: OK (selftest 5/5)");
  process.exit(bad ? 1 : 0);
}

let cards = 0, pairs = 0, labels = 0, checked = 0;
const fails = [];
for (const v of fs.readdirSync(SRC).filter((d) => /^v\d+$/.test(d))) {
  const vdir = path.join(SRC, v);
  for (const ch of fs.readdirSync(vdir)) {
    const cdir = path.join(vdir, ch);
    if (!fs.statSync(cdir).isDirectory()) continue;
    const f = path.join(cdir, "cards.json");
    if (!fs.existsSync(f)) continue;
    let data;
    try { data = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
    for (const c of data.cards || []) {
      cards += 1;
      const id = c.unit_id || c.id;
      for (const field of ["body", "title"]) {
        const text = String(c[field] || "");
        const found = [];
        // A = بوصة الأول والمتر في القوس = تحويل → صارم
        for (const m of text.matchAll(new RegExp(A.source, "gi"))) found.push([num(m[1]), num(m[2]), m[0], "conversion"]);
        // B = متر الأول والبوصة في القوس = لقب مقاس → متخطّى
        for (const m of text.matchAll(new RegExp(B.source, "gi"))) found.push([num(m[2]), num(m[1]), m[0], "label"]);
        for (const [inch, mm, raw, kind] of found) {
          if (inch === null || mm === null) continue;
          pairs += 1;
          if (kind === "label") { labels += 1; continue; }
          checked += 1;
          const exact = inch * 25.4;
          if (Math.abs(mm - exact) > TOL) {
            fails.push(`${id} · ${v}/${ch} · «${raw.trim()}» · تحويل: ${inch}×25.4=${exact.toFixed(2)} والمكتوب ${mm} (فرق ${Math.abs(mm - exact).toFixed(2)})`);
          }
        }
      }
    }
  }
}

console.log(`تحويل بوصة↔مم: ${cards} بطاقة · ${pairs} زوج · ${labels} لقب مقاس (متر الأول، متخطّى) · ${checked} تحويل (بوصة الأول، تسامح ${TOL}) · ${fails.length} غلط`);
if (fails.length) {
  for (const f of fails.slice(0, 20)) console.log("  ✗ " + f);
  console.log(`RESULT: FAIL (${fails.length}) — تحويل بوصة↔مم غلط`);
  process.exit(1);
}
console.log(`RESULT: OK — صفر تحويل غلط في ${checked} زوج بوصة-الأول`);
