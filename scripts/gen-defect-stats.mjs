#!/usr/bin/env node
// يولّد src/data/defect-stats.ts — أرقام فئات العيوب المسمّاة اللي بتظهر في /status/.
// المصدر: content/encyclopedia/*/*/cards.json (نفس مصدر check-encyclopedia.mjs).
// السبب: الرقم لازم يبان في /status/ كرقم منصة، مش يتدفن في سطر «الوسوم» جوه الفحص.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd());
const base = path.join(root, "content", "encyclopedia");

let totalCards = 0;
let circularInternalRefs = 0;
let internalRefs = 0;

if (fs.existsSync(base)) {
  for (const vol of fs.readdirSync(base)) {
    const volDir = path.join(base, vol);
    if (!fs.statSync(volDir).isDirectory()) continue;
    for (const ch of fs.readdirSync(volDir)) {
      const f = path.join(volDir, ch, "cards.json");
      if (!fs.existsSync(f)) continue;
      let data;
      try { data = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
      for (const c of data.cards || []) {
        totalCards += 1;
        const ref = String(c.source_ref || "").trim();
        if (ref.startsWith("إحالة داخلية")) internalRefs += 1;
        if (ref.startsWith("المجلد")) circularInternalRefs += 1;
      }
    }
  }
}

// دروس كورس التأسيس (trackId = foundation): من ملفات src/data/lesson-*.ts، مش من عدّ نص في صفحة.
let foundationLessons = 0;
let foundationPublished = 0;
const dataDir = path.join(root, "src", "data");
if (fs.existsSync(dataDir)) {
  for (const f of fs.readdirSync(dataDir)) {
    if (!/^lesson-.+\.ts$/.test(f) || f === "lesson-videos.ts") continue;
    const src = fs.readFileSync(path.join(dataDir, f), "utf8");
    const track = /trackId:\s*"([^"]+)"/.exec(src);
    if (!track || track[1] !== "foundation") continue;
    foundationLessons += 1;
    const st = /status:\s*"([^"]+)"/.exec(src);
    if (st && st[1] === "PUBLISHED") foundationPublished += 1;
  }
}

const out = `// ملف مولّد آليًا من scripts/gen-defect-stats.mjs — متعدّلوش بإيدك.
// المصدر: content/encyclopedia/*/*/cards.json
export const totalCards = ${totalCards};
export const internalRefCards = ${internalRefs};
export const circularInternalRefCards = ${circularInternalRefs};
export const foundationLessons = ${foundationLessons};
export const foundationPublishedLessons = ${foundationPublished};
`;

const target = path.join(root, "src", "data", "defect-stats.ts");
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, out, "utf8");
console.log(`defect-stats: ${totalCards} بطاقة · إحالة داخلية ${internalRefs} · دائرية «المجلد N · ص X» ${circularInternalRefs} · دروس التأسيس ${foundationPublished}/${foundationLessons} منشور`);
