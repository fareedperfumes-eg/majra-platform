// scripts/lib/videos.mjs — مصدر الفيديو الوحيد: docs/videos-release.csv
// الأعمدة: episode,release,asset,url,bytes,duration_s
// الـurl هو المرجع وبيتقري كما هو — مش بيتشتق من (series, episode, sha).
// السبب مقيس: أسماء v1 القديمة مش قابلة للاشتقاق (hs-s1-e17 بلا بادئة majra- · majra_ep04-... ·
// وصفّان على ريبو majra-platform نفسه مش rafid)، والاشتقاق كان بيكسر ٢٠ صف بصمت.
import fs from "node:fs";
import path from "node:path";
import { parseCsvLine } from "./csv.mjs";

export const RELEASE_CSV = "docs/videos-release.csv";

export function readReleaseRows(ROOT) {
  const f = path.join(ROOT, RELEASE_CSV);
  if (!fs.existsSync(f)) return [];
  const lines = fs.readFileSync(f, "utf8").replace(/^\uFEFF/, "").trim().split(/\r?\n/);
  const head = parseCsvLine(lines[0]).map((s) => s.trim());
  const iE = head.indexOf("episode"), iR = head.indexOf("release"), iA = head.indexOf("asset");
  const iU = head.indexOf("url"), iB = head.indexOf("bytes"), iD = head.indexOf("duration_s");
  if ([iE, iR, iA, iU].includes(-1)) return [];
  return lines.slice(1).map((line) => {
    const c = parseCsvLine(line);
    const ep = (c[iE] || "").trim();
    const m = /^(.*)-(e\d+)$/.exec(ep);
    return {
      episode: ep,
      series: m ? m[1] : "",
      ep: m ? m[2] : "",
      release: (c[iR] || "").trim(),
      asset: (c[iA] || "").trim(),
      url: (c[iU] || "").trim(),
      bytes: (c[iB] || "").trim(),
      duration_s: iD >= 0 ? (c[iD] || "").trim() : "",
    };
  }).filter((r) => r.series && r.ep && r.url);
}

/** مفتاح الحلقة: "series/episode" زي "bm-s1/e1" — نفس شكل محتوى السلاسل. */
export function readReleaseMap(ROOT) {
  const map = new Map();
  for (const row of readReleaseRows(ROOT)) map.set(`${row.series}/${row.ep}`, row.url);
  return map;
}
