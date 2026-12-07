#!/usr/bin/env node
/* بيربط فيديوهات الحلقات اللي في public/media/series/ بالحلقات بتاعتها.
   الملف اسمه <series>-e<N>.mp4 (والصورة <series>-e<N>.jpg) بالظبط، فمفيش جدول يدوي ومفيش تخمين. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "public", "media", "series");
const OUT = path.join(ROOT, "src", "data", "series-videos.ts");

const all = fs.existsSync(DIR) ? fs.readdirSync(DIR) : [];
const ids = all
  .filter((f) => f.endsWith(".mp4"))
  .map((f) => f.replace(/\.mp4$/, ""))
  .filter((id) => /^[a-z0-9-]+-e\d+$/.test(id))
  .sort();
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
console.log(`series videos: ${ids.length}${ids.length ? " · " + ids.join(", ") : ""} · posters: ${posters.length}`);
