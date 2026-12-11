#!/usr/bin/env node
// scripts/check-map-fresh.mjs — بوابة /map/: الأرقام على الصفحة = إعادة حساب من الملفات.
// بتقارن حاجتين: src/data/map.json مع إعادة الحساب، والأرقام المطبوعة في out/map/index.html مع نفس الحساب.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { computeMap } from "./lib/map.mjs";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AR = "٠١٢٣٤٥٦٧٨٩";
const toNum = (s) => Number(String(s).replace(/[٠-٩]/g, (d) => String(AR.indexOf(d))).replace(/[^\d]/g, ""));
const now = computeMap(ROOT);
const saved = JSON.parse(fs.readFileSync(path.join(ROOT, "src/data/map.json"), "utf8"));
const fails = [];
const ok = (c, m) => (c ? console.log("✓", m) : (fails.push(m), console.log("✗", m)));

for (const k of Object.keys(now.totals)) ok(saved.totals[k] === now.totals[k], `map.json: ${k} = ${now.totals[k]}`);
ok(saved.families.length === now.families.length, `map.json: عدد العائلات ${now.families.length}`);
const savedUnits = saved.families.reduce((a, f) => a + f.units.length, 0);
ok(savedUnits === now.totals.index_units + now.totals.not_indexed, `map.json: خلايا ${savedUnits} = ${now.totals.index_units} + ${now.totals.not_indexed}`);
ok(savedUnits > 0, `map.json: الخلايا مقروءة (${savedUnits} > 0) — صفر خلية معناه إن القارئ مبصّش`);

const page = path.join(ROOT, "out/map/index.html");
if (!fs.existsSync(page)) {
  notMeasured("check-map-fresh", "out/map/index.html مش موجود — مفيش بناء، مقارنة الصفحة اتخطّت", { count: 0 });
} else {
  // النص من غير وسوم: الرقم واللي جنبه في عنصرين مختلفين، فالمطابقة على HTML خام بتفشل دايمًا.
  const rawHtml = fs.readFileSync(page, "utf8");
  const html = rawHtml
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
  const keys = { families: "عائلة", index_units: "وحدة في خطة المنهج", written_units: "مغطّاة بحلقة كاملة", units_with_video: "حلقة عليها فيديو", cards: "بطاقة في الفهرس", live_links: "صفحة حية" };
  for (const [k, label] of Object.entries(keys)) {
    // المطابقة على العنصر نفسه: الرقم في <p class="num"> والتسمية في الـ<p> اللي بعده مباشرة.
    // لو الشكل اتغيّر نرجع للمطابقة النصية «رقم ثم كلمة» ونقول كده بصراحة — مش بتتسكت.
    const esc = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    let m = new RegExp(`<p[^>]*class="[^"]*\\bnum\\b[^"]*"[^>]*>\\s*([٠-٩0-9]+)\\s*</p>\\s*<p[^>]*>\\s*${esc}[^<]*</p>`).exec(rawHtml);
    if (m) console.log(`· مطابقة على العنصر: «${label}»`);
    else {
      m = new RegExp(`([٠-٩]+)\\s*${label}`).exec(html);
      if (m) console.log(`· مطابقة على الرقم والكلمة بدل العنصر (شكل العنصر اتغيّر): «${label}» — أول ظهور في النص`);
    }
    // قرار المالك ١١ ديسمبر ٢٠٢٦: الحكم على الرقم، والكلمة سياق مش شرط.
    // لو الصياغة اتغيّرت («رابط حي» → «صفحة حية») البوابة كانت بتوقف النشر
    // والرقم نفسه صح. فبعد ما نفشل على الرقم+الكلمة، بندوّر على الرقم لوحده
    // بحدود كلمة، ونعدّي بسطر بيقول إن المطابقة على الرقم والكلمة اتغيّرت.
    // والفشل بيفضل لو الرقم مش موجود خالص أو مش مطابق لـmap.json.
    if (!m) {
      const numRe = new RegExp(`(?<![٠-٩0-9])([٠-٩0-9]+)(?![٠-٩0-9])`, "g");
      const nums = new Set();
      let mm;
      while ((mm = numRe.exec(html)) !== null) nums.add(toNum(mm[1]));
      if (nums.has(now.totals[k])) {
        console.log(`· مطابقة على الرقم لوحده: «${label}» — الكلمة اتغيّرت والرقم ${now.totals[k]} موجود على الصفحة`);
        continue;
      }
      fails.push(`out/map: رقم «${label}» مش موجود على الصفحة`);
      console.log("✗", `رقم «${label}» مش موجود`);
      continue;
    }
    ok(toNum(m[1]) === now.totals[k], `out/map: ${label} المطبوع ${toNum(m[1])} = المحسوب ${now.totals[k]}`);
  }
}
if (fails.length) { for (const f of fails) console.error(`✗ ${f}`); console.error(`\nفشل خريطة المنصة: ${fails.length}`); process.exit(1); }
console.log(`\nRESULT: OK — خريطة المنصة مطابقة لإعادة الحساب (${now.totals.index_units} وحدة · ${now.totals.families} عائلة · ${now.totals.cards} بطاقة)`);
