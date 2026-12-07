#!/usr/bin/env node
/**
 * scripts/build-media.mjs — ينقل وسائط المصدر (legacy/assets/media) إلى public/legacy/assets/media
 * (المسار الوحيد للوسائط بعد دمج التكرار — صفحة /media/ تقرا منه مباشرة، مفيش نسخة تانية)
 * ويبني بيانًا بها، لكل ملف مسار حقيقي على المنصة.
 *
 * اللي بيتشحن: الصور الأساسية + نسخ 480/960 للمشاهد اللي بتظهر كأغلفة في النسخة القديمة
 * (covers.js بيبني الـsrcset من نفس المجلد). أي نسخة مقاس تانية مش مستخدمة ومش بتتشحن.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = process.env.MAJRA_MEDIA ?? "/downloads/majra-clone/assets/media";
const DEST = path.join(ROOT, "public/legacy/assets/media");

// الصور الكبيرة بس هي اللي تتعرض في الشبكة؛ نسخ 480/960 نفس المشهد.
const isBase = (f) => !/-(480|960)\.webp$/.test(f);

// المشاهد اللي النسخة القديمة بتعرضها كأغلفة — دي بس اللي محتاجة نسخ المقاسات.
const coversSrc = path.join(ROOT, "public/legacy/assets/js/covers.js");
const coverNames = new Set(
  [...fs.readFileSync(coversSrc, "utf8").matchAll(/file:\s*"([^"]+)"/g)].map((m) => m[1]),
);
const wanted = (f) => isBase(f) || coverNames.has(f.replace(/-(480|960)\.webp$/, ""));

fs.mkdirSync(path.join(DEST, "img"), { recursive: true });

const videos = [];
for (const f of fs.readdirSync(SRC).filter((f) => f.endsWith(".mp4"))) {
  fs.copyFileSync(path.join(SRC, f), path.join(DEST, f));
  videos.push({ file: f, mb: +(fs.statSync(path.join(SRC, f)).size / 1048576).toFixed(1) });
}

const images = [];
for (const f of fs.readdirSync(path.join(SRC, "img")).filter(wanted)) {
  fs.copyFileSync(path.join(SRC, "img", f), path.join(DEST, "img", f));
  images.push({ file: f, kb: Math.round(fs.statSync(path.join(SRC, "img", f)).size / 1024) });
}

const manifest = {
  v: 1,
  videos,
  images,
  baseImages: images.filter((i) => isBase(i.file)),
};
fs.writeFileSync(path.join(ROOT, "src/data/media.json"), JSON.stringify(manifest, null, 1));

console.log("media:", videos.length, "فيديو ·", images.length, "صورة ·", manifest.baseImages.length, "مشهدًا أساسيًا");
