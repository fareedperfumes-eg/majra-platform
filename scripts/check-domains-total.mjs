#!/usr/bin/env node
/* scripts/check-domains-total.mjs — مجموع صفحة المجالات لازم يساوي total في الفهرس.
 *
 * الحالة اللي ولّدت البوابة (١٤ ديسمبر ٢٠٢٦): صفحة المجالات كانت بتطبع رقم من تصنيف
 * تاني غير اللي الفهرس بيعدّه، والرقمين «صح» في سياقهم ومحدش بيفرقهم. الفرق مش بيتفسّر
 * في نص — الفرق بيتفصّل بالاسم. كل رقم هنا مقروء من الصفحة المبنية نفسها، مش محسوب تاني.
 */
import fs from "node:fs";
import path from "node:path";
import { parseCsvLine } from "./lib/csv.mjs";

const ROOT = process.cwd();
const PAGE = path.join(ROOT, "out/encyclopedia/domains/index.html");
const INDEX = path.join(ROOT, "public/data/cards-index.json");
const CARDS = path.join(ROOT, "src/app/encyclopedia/domains/page.tsx");

// الصفحة بتطبع أرقام عربية-هندية، فالتفكيك لازم يحوّلها الأول — «٣» مش صفر.
const AR = "٠١٢٣٤٥٦٧٨٩";
const digits = (s) => {
  const latin = String(s).replace(/[\u0660-\u0669]/g, (c) => String(AR.indexOf(c))).replace(/[^\d]/g, "");
  return latin ? Number(latin) : 0;
};
const readCount = (html, key) => {
  const m = html.match(new RegExp(`data-count="${key}"[^>]*>([^<]+)<`));
  return m ? digits(m[1]) : null;
};

const fails = [];
if (!fs.existsSync(PAGE)) {
  console.log("RESULT: NOT_MEASURED — صفحة المجالات مش مبنية (شغّل الباني)");
  process.exit(0);
}
const html = fs.readFileSync(PAGE, "utf8");
const index = JSON.parse(fs.readFileSync(INDEX, "utf8"));
const total = Number(index.total) || 0;

const domainCards = readCount(html, "domain-cards");
const published = readCount(html, "published-total");
const published2 = readCount(html, "published-total-2");
const diskTotal = readCount(html, "disk-total");
const auditOnly = readCount(html, "audit-only");

for (const [k, v] of Object.entries({ domainCards, published, published2, diskTotal, auditOnly })) {
  if (v === null) fails.push(`الصفحة مفيهاش data-count="${k}" — الرقم مش موسوم، مش مقروء`);
}

// البطاقات المعلّمة للتدقيق: الأسماء من الصفحة نفسها، مش من قايمة تانية في السكربت.
const src = fs.readFileSync(CARDS, "utf8");
const auditIds = [...(src.match(/AUDIT_ONLY_CARDS\s*=\s*\[([^\]]*)\]/) || [, ""])[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
if (auditIds.length !== auditOnly) fails.push(`الصفحة بتقول ${auditOnly} بطاقة تدقيق والقايمة فيها ${auditIds.length}: ${auditIds.join(" · ")}`);
if (published !== published2) fails.push(`رقم «منشورة» مطبوع مرتين بقيمتين مختلفتين: ${published} و${published2}`);

if (!fails.length) {
  const sum = published + auditOnly;
  if (sum !== total) {
    const diff = total - sum;
    fails.push(`مجموع الصفحة ${published} + ${auditOnly} تدقيق = ${sum} ≠ total ${total} — الفرق ${diff} · البطاقات المعلّمة: ${auditIds.join(" · ")}`);
  }
  if (diskTotal !== published + auditOnly) fails.push(`«على القرص» في الصفحة ${diskTotal} ≠ منشورة ${published} + تدقيق ${auditOnly}`);
}

if (fails.length) {
  for (const f of fails) console.log(`✗ ${f}`);
  console.log(`RESULT: FAIL (${fails.length}) — مجموع صفحة المجالات مش مطابق للفهرس`);
  process.exit(1);
}
console.log(`المجالات ${domainCards} · منشورة ${published} · معلّمة للتدقيق ${auditOnly} (${auditIds.join(" · ")}) · على القرص ${diskTotal} · الفهرس ${total}`);
console.log("RESULT: OK — مجموع صفحة المجالات + البطاقات غير المنشورة = total في الفهرس، والفرق مفصول بالاسم");
