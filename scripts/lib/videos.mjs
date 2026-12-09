// scripts/lib/videos.mjs — مصدر الفيديو الوحيد: docs/videos-release.csv
// الأعمدة: series,episode,sha16,bytes,release
// الـURL بيتبني من عمود release لأن جزء من الأصول على videos-v1 وجزء على videos-v2؛
// تثبيت الإصدار في الكود بيكسر أحدهما بصمت (العدّ بينزل والحلقة بتفتح على لا شيء).
import fs from "node:fs";
import path from "node:path";

export const RELEASE_CSV = "docs/videos-release.csv";

export function readReleaseRows(ROOT) {
  const f = path.join(ROOT, RELEASE_CSV);
  if (!fs.existsSync(f)) return [];
  const lines = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "").trim().split(/\r?\n/);
  const head = lines[0].split(",").map((s) => s.trim());
  const iS = head.indexOf("series"), iE = head.indexOf("episode"), iH = head.indexOf("sha16");
  const iB = head.indexOf("bytes"), iR = head.indexOf("release");
  if ([iS, iE, iH, iR].includes(-1)) return [];
  return lines.slice(1).map((line) => {
    const c = line.split(",");
    return {
      series: (c[iS] || "").trim(),
      episode: (c[iE] || "").trim(),
      sha16: (c[iH] || "").trim(),
      bytes: (c[iB] || "").trim(),
      release: (c[iR] || "").trim(),
    };
  }).filter((r) => r.series && r.episode && r.sha16 && r.release);
}

// اسم الأصل على الـrelease بيستخدم أول ٨ حروف من sha16 — مش الـ١٦ كلهم.
// (مقيس: majra-bm-s1-e1-8a62e86d.mp4 -> 206 · majra-bm-s1-e1-8a62e86d8a31d2c0.mp4 -> 404)
export function videoUrl(row) {
  return `https://github.com/fareedperfumes-eg/rafid/releases/download/videos-${row.release}/majra-${row.series}-${row.episode}-${row.sha16.slice(0, 8)}.mp4`;
}

/** مفتاح الحلقة: "series/episode" زي "bm-s1/e1". */
export function readReleaseMap(ROOT) {
  const map = new Map();
  for (const row of readReleaseRows(ROOT)) map.set(`${row.series}/${row.episode}`, videoUrl(row));
  return map;
}
