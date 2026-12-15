#!/usr/bin/env node
/**
 * scripts/build-media.mjs — بيبني بيان الوسائط (src/data/media.json) من اللي على القرص،
 * وكل ملف بمساره الحقيقي على المنصة. مفيش رقم مكتوب بالإيد: الأحجام بتتقرا من الملفات.
 *
 * المصدر بقى الشجرة نفسها:
 *   public/legacy/assets/media/        → فيديوهات وصور المكتبة القديمة (نسخة assets/media)
 *   public/media/                      → فيديوهات السلاسل والدروس والريلز (مسارها /media/<dir>/<file>)
 *
 * لو مجلد المصدر القديم (/downloads/majra-clone/assets/media) موجود، بيتنسخ منه الأول زي الأول؛
 * لو مش موجود، البيان بيتبني من الشجرة كما هي.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LEGACY_SRC = process.env.MAJRA_MEDIA ?? "/downloads/majra-clone/assets/media";
const DEST = path.join(ROOT, "public/legacy/assets/media");
const MEDIA = path.join(ROOT, "public/media");

// الصور الكبيرة بس هي اللي تتعرض في الشبكة؛ نسخ 480/960 نفس المشهد.
const isBase = (f) => !/-(480|960)\.webp$/.test(f);

// المشاهد اللي النسخة القديمة بتعرضها كأغلفة — دي بس اللي محتاجة نسخ المقاسات.
const coversSrc = path.join(ROOT, "public/legacy/assets/js/covers.js");
const coverNames = fs.existsSync(coversSrc)
  ? new Set([...fs.readFileSync(coversSrc, "utf8").matchAll(/file:\s*"([^"]+)"/g)].map((m) => m[1]))
  : new Set();
const wanted = (f) => isBase(f) || coverNames.has(f.replace(/-(480|960)\.webp$/, ""));

fs.mkdirSync(path.join(DEST, "img"), { recursive: true });

if (fs.existsSync(LEGACY_SRC)) {
  for (const f of fs.readdirSync(LEGACY_SRC).filter((f) => f.endsWith(".mp4"))) {
    fs.copyFileSync(path.join(LEGACY_SRC, f), path.join(DEST, f));
  }
  for (const f of fs.readdirSync(path.join(LEGACY_SRC, "img")).filter(wanted)) {
    fs.copyFileSync(path.join(LEGACY_SRC, "img", f), path.join(DEST, "img", f));
  }
} else {
  console.log("تنبيه: مصدر المكتبة القديمة مش موجود — البيان بيتبني من الشجرة:", LEGACY_SRC);
}

const videos = [];
for (const f of fs.readdirSync(DEST).filter((f) => f.endsWith(".mp4")).sort()) {
  videos.push({ file: f, mb: +(fs.statSync(path.join(DEST, f)).size / 1048576).toFixed(1) });
}

// كل mp4 تاني تحت public/media (سلاسل · shorts · دروس) — مساره على المنصة /media/<dir>/<file>.
const have = new Set(videos.map((v) => v.file));
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (e.name.endsWith(".mp4") && !have.has(e.name)) {
      const rel = path.relative(MEDIA, dir).split(path.sep).join("/");
      videos.push({ file: e.name, mb: +(fs.statSync(full).size / 1048576).toFixed(1), dir: rel === "." ? "" : rel });
      have.add(e.name);
    }
  }
};
if (fs.existsSync(MEDIA)) walk(MEDIA);
videos.sort((a, b) => (a.dir ?? "").localeCompare(b.dir ?? "") || a.file.localeCompare(b.file));

const images = [];
for (const f of fs.readdirSync(path.join(DEST, "img")).filter(wanted).sort()) {
  images.push({ file: f, kb: Math.round(fs.statSync(path.join(DEST, "img", f)).size / 1024) });
}

const manifest = {
  v: 1,
  videos,
  images,
  baseImages: images.filter((i) => isBase(i.file)),
};
fs.writeFileSync(path.join(ROOT, "src/data/media.json"), JSON.stringify(manifest, null, 1) + "\n");

console.log(
  "media:",
  videos.length,
  "فيديو ·",
  images.length,
  "صورة ·",
  manifest.baseImages.length,
  "مشهدًا أساسيًا",
);
