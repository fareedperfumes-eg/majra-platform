// بوابة: card_count في أي مانيفست = عدد البطاقات على القرص.
//
// الحالة اللي ولّدت البوابة (١٤ ديسمبر ٢٠٢٦): v4 كان بيقول ٥٠٢ بطاقة و١٣ فصل،
// والقرص فيه ٤٤٤ و١١ فصل — ملفين (apxA · apxB) مش موجودين، و٥٨ بطاقة غايبة،
// والفهرس الحيّ لسه بيعرضهم.

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "content/encyclopedia");
const bad = [];
let vols = 0;

for (const v of fs.readdirSync(SRC).filter((d) => /^v\d+$/.test(d)).sort()) {
  const man = path.join(SRC, v, "manifest.json");
  if (!fs.existsSync(man)) continue;
  vols += 1;
  let m;
  try {
    m = JSON.parse(fs.readFileSync(man, "utf8"));
  } catch {
    bad.push(`${v}: manifest.json مش مقروء`);
    continue;
  }
  let disk = 0;
  let chapters = 0;
  for (const ch of m.chapters ?? []) {
    const rel = ch.file ?? `${ch.path ?? ""}cards.json`;
    const f = path.join(SRC, v, rel);
    if (!fs.existsSync(f)) {
      bad.push(`${v}: المانيفست بيعلن ${rel} والملف مش على القرص`);
      continue;
    }
    chapters += 1;
    try {
      disk += (JSON.parse(fs.readFileSync(f, "utf8")).cards ?? []).length;
    } catch {
      bad.push(`${v}: ${rel} مش مقروء`);
    }
  }
  const declared = Number(m.card_count);
  if (Number.isFinite(declared) && declared !== disk) bad.push(`${v}: card_count ${declared} ≠ القرص ${disk}`);
  if (Number.isFinite(Number(m.chapter_count)) && Number(m.chapter_count) !== chapters) {
    bad.push(`${v}: chapter_count ${m.chapter_count} ≠ الفصول الموجودة ${chapters}`);
  }
}

console.log(`▶ manifest-disk-parity: ${vols} مجلد · ${bad.length} تعارض`);
if (bad.length) {
  for (const b of bad) console.log(`✗ ${b}`);
  console.log(`RESULT: FAIL — ${bad.length} رقم في مانيفست بيخالف القرص`);
  process.exit(1);
}
console.log("RESULT: OK — كل مانيفست مطابق للقرص");
