#!/usr/bin/env node
/* بيربط فيديوهات الحلقات بمصدرها على يوتيوب (غير مدرج).
   المصدر الوحيد: content/series/videos.json — خريطة <series>-e<N> → { kind: "youtube", id }.
   مفيش ملفات mp4 في الشجرة ومفيش تخمين من اسم ملف: السقف على GitHub Pages مش بيسمح
   باستضافة الفيديو (٧٩٦ من ١٠٠٠ ميجا قبل أي فيديو، والحلقة ٣–٩ ميجا).

   بوابة الشكل: أي مدخل مش { kind: "youtube", id: ١١ حرف } = FAIL بصوت عالي (exit 1).
   الغلاف من يوتيوب نفسه (i.ytimg.com) — صفر بايت على الريبو. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "content", "series", "videos.json");
const OUT = path.join(ROOT, "src", "data", "series-videos.ts");

const ID_RE = /^[A-Za-z0-9_-]{11}$/;

const raw = fs.existsSync(SRC) ? JSON.parse(fs.readFileSync(SRC, "utf8")) : { videos: {} };
const map = raw.videos ?? {};
const bad = [];
const ids = [];
for (const [epId, v] of Object.entries(map)) {
  if (!/^[a-z0-9-]+-e\d+$/.test(epId)) { bad.push(`${epId}: اسم حلقة مش بالشكل <series>-e<N>`); continue; }
  if (!v || v.kind !== "youtube") { bad.push(`${epId}: kind لازم يكون "youtube" — الملفات المحلية ممنوعة`); continue; }
  if (typeof v.id !== "string" || !ID_RE.test(v.id)) { bad.push(`${epId}: id مش ١١ حرف يوتيوب صالح («${v.id ?? ""}»)`); continue; }
  ids.push([epId, v.id]);
}
ids.sort((a, b) => a[0].localeCompare(b[0]));

const body = `/* مولَّد تلقائيًا من scripts/build-series-videos.mjs — متعدّلوش بإيد.
   المصدر: content/series/videos.json. الفيديو على يوتيوب (غير مدرج) والصفحة بتعرض embed. */
export const SERIES_VIDEOS: Record<string, string> = {
${ids.map(([id, yt]) => `  "${id}": "${yt}",`).join("\n")}
};

export const SERIES_POSTERS: Record<string, string> = {
${ids.map(([id, yt]) => `  "${id}": "https://i.ytimg.com/vi/${yt}/hqdefault.jpg",`).join("\n")}
};

export const seriesVideo = (id: string): string | undefined => SERIES_VIDEOS[id];
export const seriesPoster = (id: string): string | undefined => SERIES_POSTERS[id];
`;

fs.writeFileSync(OUT, body);
console.log(`series videos: ${ids.length}${ids.length ? " · " + ids.map(([e, y]) => `${e}=${y}`).join(", ") : ""}`);
for (const b of bad) console.log(`✗ ${b}`);
if (bad.length) {
  console.log(`RESULT: FAIL — ${bad.length} مدخل مش YouTube ID في content/series/videos.json`);
  process.exit(1);
}
console.log("RESULT: OK — كل فيديو حلقة YouTube ID، مفيش ملف فيديو في الشجرة");
