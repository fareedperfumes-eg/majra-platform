#!/usr/bin/env node
/* بيربط فيديوهات الدروس اللي في public/media/lessons/ بالدروس بتاعتها.
   الملف اسمه <slug>.mp4 بالظبط، والـslug هو نفس slug الدرس في src/data/lessons.ts.
   مفيش جدول يدوي ومفيش تخمين: اللي مش موجود كملف مش بيتعرض. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "public", "media", "lessons");
const OUT = path.join(ROOT, "src", "data", "lesson-videos.ts");

const all = fs.existsSync(DIR) ? fs.readdirSync(DIR) : [];
const ids = all
  .filter((f) => f.endsWith(".mp4"))
  .map((f) => f.replace(/\.mp4$/, ""))
  .filter((id) => /^[a-z0-9-]+$/.test(id))
  .sort();
const posters = ids.filter((id) => all.includes(`${id}.jpg`));

const body = `/* مولَّد تلقائيًا من scripts/build-lesson-videos.mjs — متعدّلوش بإيد. */
export const LESSON_VIDEOS: Record<string, string> = {
${ids.map((id) => `  "${id}": "/media/lessons/${id}.mp4",`).join("\n")}
};

export const LESSON_POSTERS: Record<string, string> = {
${posters.map((id) => `  "${id}": "/media/lessons/${id}.jpg",`).join("\n")}
};

export const lessonVideo = (slug: string): string | undefined => LESSON_VIDEOS[slug];
export const lessonPoster = (slug: string): string | undefined => LESSON_POSTERS[slug];
`;

fs.writeFileSync(OUT, body);
console.log(`lesson videos: ${ids.length}${ids.length ? " · " + ids.join(", ") : ""} · posters: ${posters.length}`);
