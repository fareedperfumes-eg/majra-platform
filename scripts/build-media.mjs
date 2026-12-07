#!/usr/bin/env node
/**
 * scripts/build-media.mjs — ينقل وسائط المصدر (rafid/assets/media) إلى public/legacy/assets/media
 * (المسار الوحيد للوسائط بعد دمج التكرار — صفحة /media/ تقرا منه مباشرة، مفيش نسخة تانية)
 * ويبني بيانًا بها: 3 فيديوهات + 63 صورة، لكل ملف مسار حقيقي على المنصة.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = process.env.RAFID_MEDIA ?? "/downloads/rafid-clone/assets/media";
const DEST = path.join(ROOT, "public/legacy/assets/media");

fs.mkdirSync(path.join(DEST, "img"), { recursive: true });

const videos = [];
for (const f of fs.readdirSync(SRC).filter((f) => f.endsWith(".mp4"))) {
  fs.copyFileSync(path.join(SRC, f), path.join(DEST, f));
  videos.push({ file: f, mb: +(fs.statSync(path.join(SRC, f)).size / 1048576).toFixed(1) });
}

const images = [];
for (const f of fs.readdirSync(path.join(SRC, "img"))) {
  fs.copyFileSync(path.join(SRC, "img", f), path.join(DEST, "img", f));
  images.push({ file: f, kb: Math.round(fs.statSync(path.join(SRC, "img", f)).size / 1024) });
}

// الصور الكبيرة بس هي اللي تتعرض في الشبكة؛ نسخ 480/960 نفس المشهد.
const isBase = (f) => !/-(480|960)\.webp$/.test(f);
const manifest = {
  v: 1,
  videos,
  images,
  baseImages: images.filter((i) => isBase(i.file)),
};
fs.writeFileSync(path.join(ROOT, "src/data/media.json"), JSON.stringify(manifest, null, 1));

console.log("media:", videos.length, "فيديو ·", images.length, "صورة ·", manifest.baseImages.length, "مشهدًا أساسيًا");
