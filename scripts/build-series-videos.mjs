#!/usr/bin/env node
/* بيربط فيديوهات الحلقات اللي في public/media/series/ بالحلقات بتاعتها.
   الملف اسمه <series>-e<N>.mp4 (والصورة <series>-e<N>.jpg) بالظبط، فمفيش جدول يدوي ومفيش تخمين.

   بوابة المقاس: السلسلة أفقية، فأي ملف عمودي (أو مقاسه مش متقري) مبيتربطش،
   وبيتطبع سطر تخطّي بصوت عالي. الملف العمودي بيتحفظ في public/media/series/shorts/. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "public", "media", "series");
const OUT = path.join(ROOT, "src", "data", "series-videos.ts");

/* مقاس الفيديو من صندوق tkhd في الـmp4 — من غير ffprobe ومن غير أي أداة برّه node. */
function mp4Size(file) {
  const b = fs.readFileSync(file);
  const findBox = (start, end, name) => {
    let off = start;
    while (off + 8 <= end) {
      let size = b.readUInt32BE(off);
      const type = b.toString("ascii", off + 4, off + 8);
      if (size === 1) {
        if (off + 16 > end) return null;
        size = Number(b.readBigUInt64BE(off + 8));
      }
      if (size === 0) size = end - off;
      if (size < 8 || off + size > end) return null;
      if (type === name) return [off, off + size];
      off += size;
    }
    return null;
  };
  const moov = findBox(0, b.length, "moov");
  if (!moov) return null;
  const trak = findBox(moov[0] + 8, moov[1], "trak");
  if (!trak) return null;
  const tkhd = findBox(trak[0] + 8, trak[1], "tkhd");
  if (!tkhd) return null;
  const end = tkhd[1];
  const w = b.readUInt32BE(end - 8) / 65536;
  const h = b.readUInt32BE(end - 4) / 65536;
  return w > 0 && h > 0 ? { w, h } : null;
}

const all = fs.existsSync(DIR) ? fs.readdirSync(DIR) : [];
const candidates = all
  .filter((f) => f.endsWith(".mp4"))
  .map((f) => f.replace(/\.mp4$/, ""))
  .filter((id) => /^[a-z0-9-]+-e\d+$/.test(id))
  .sort();

const ids = [];
const skipped = [];
for (const id of candidates) {
  const size = mp4Size(path.join(DIR, `${id}.mp4`));
  if (!size) {
    skipped.push(`${id}: مقاس الملف مش متقري`);
    continue;
  }
  if (size.h >= size.w) {
    skipped.push(`${id}: ${size.w}×${size.h} عمودي — السلسلة أفقية، مش بيتربط`);
    continue;
  }
  ids.push(id);
}
const posters = ids.filter((id) => all.includes(`${id}.jpg`));

const body = `/* مولَّد تلقائيًا من scripts/build-series-videos.mjs — متعدّلوش بإيد. */
export const SERIES_VIDEOS: Record<string, string> = {
${ids.map((id) => `  "${id}": "/media/series/${id}.mp4",`).join("\n")}
};

export const SERIES_POSTERS: Record<string, string> = {
${posters.map((id) => `  "${id}": "/media/series/${id}.jpg",`).join("\n")}
};

export const seriesVideo = (id: string): string | undefined => SERIES_VIDEOS[id];
export const seriesPoster = (id: string): string | undefined => SERIES_POSTERS[id];
`;

fs.writeFileSync(OUT, body);
for (const s of skipped) console.log(`تخطّي — ${s}`);
console.log(`series videos: ${ids.length}${ids.length ? " · " + ids.join(", ") : ""} · posters: ${posters.length}`);
