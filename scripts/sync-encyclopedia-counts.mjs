#!/usr/bin/env node
// مزامنة عدّ البطاقات في مانيفست المجلدات من ملفات البطاقات نفسها.
// ليه: أي باندل بينزل cards.json بس بيسيب count قديم، و build-encyclopedia.mjs
// بيرفض البناء («العد في المانيفست 87 ≠ البطاقات 97») وبيسقط src/data بصمت.
// بيتشغّل أول خطوة في prebuild، فمحدش يقدر ينساه.
import fs from "node:fs";
import path from "node:path";

const SRC = path.join(process.cwd(), "content/encyclopedia");
let touched = 0;

for (const dir of fs.readdirSync(SRC).filter((d) => /^v\d+$/.test(d))) {
  const manPath = path.join(SRC, dir, "manifest.json");
  if (!fs.existsSync(manPath)) continue;
  const man = JSON.parse(fs.readFileSync(manPath, "utf8"));
  let changed = false;
  let total = 0;
  for (const ch of man.chapters ?? []) {
    const rel = (ch.file ?? `${ch.path ?? ""}cards.json`).replace(/\/$/, "");
    const file = path.join(SRC, dir, rel);
    if (!fs.existsSync(file)) continue;
    const n = (JSON.parse(fs.readFileSync(file, "utf8")).cards ?? []).length;
    total += n;
    if (ch.count !== n) {
      console.log(`sync: ${dir}/${ch.path ?? rel} ${ch.count} → ${n}`);
      ch.count = n;
      changed = true;
    }
  }
  if (man.card_count !== total) {
    console.log(`sync: ${dir} card_count ${man.card_count} → ${total}`);
    man.card_count = total;
    changed = true;
  }
  // chapter_count من عدد الفصول المكتوبة في المانيفست نفسه، مش رقم مكتوب باليد:
  // v9 كان مكتوب فيه ١٤ والمانيفست فيه ١٥، فالمنشور كان ١٧٤ والصح ١٧٥.
  const nCh = (man.chapters ?? []).length;
  if (man.chapter_count !== nCh) {
    console.log(`sync: ${dir} chapter_count ${man.chapter_count} → ${nCh}`);
    man.chapter_count = nCh;
    changed = true;
  }
  if (changed) {
    fs.writeFileSync(manPath, JSON.stringify(man, null, 1) + "\n");
    touched += 1;
  }
}
console.log(touched ? `sync: اتزامن ${touched} مانيفست` : "sync: كل العدّادات مطابقة");
