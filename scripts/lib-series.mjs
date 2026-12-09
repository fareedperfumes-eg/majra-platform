import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const SERIES_DIR = path.join(ROOT, "content/series");

import { readReleaseMap } from "./lib/videos.mjs";

export function readSeasons() {
  const RELEASES = readReleaseMap(ROOT);
  const dirs = fs.readdirSync(SERIES_DIR).filter((d) => fs.statSync(path.join(SERIES_DIR, d)).isDirectory());
  const seasons = dirs.map((d) => {
    const meta = JSON.parse(fs.readFileSync(path.join(SERIES_DIR, d, "series.json"), "utf8"));
    const eps = fs
      .readdirSync(path.join(SERIES_DIR, d))
      .filter((f) => /^e\d+\.json$/.test(f))
      .map((f) => {
        const ep = JSON.parse(fs.readFileSync(path.join(SERIES_DIR, d, f), "utf8"));
        ep.video = RELEASES.get(`${d}/${f.replace(/\.json$/, "")}`) || "";
        return ep;
      })
      .sort((a, b) => a.n - b.n);
    return { ...meta, episodes: eps };
  });
  return seasons.sort((a, b) => a.n - b.n);
}

/** نصوص الحلقة كما تُفحص: النثر والسكربت والأسئلة، بلا سطور المعادلات (تُنقل كما وردت في الفصل). */
export function proseStrings(ep) {
  const out = [];
  for (const b of ep.transcript ?? []) {
    if (b.ar) out.push({ where: `transcript:${b.t}`, text: b.ar });
    if (b.title) out.push({ where: `transcript:${b.t}.title`, text: b.title });
    for (const it of b.items ?? []) out.push({ where: `transcript:ul`, text: it.ar ?? String(it) });
  }
  for (const s of ep.script?.scenes ?? []) {
    out.push({ where: `script:${s.n}.vo`, text: s.vo ?? "" });
    out.push({ where: `script:${s.n}.screen`, text: s.screen ?? "" });
  }
  for (const [i, q] of (ep.quiz ?? []).entries()) {
    out.push({ where: `quiz:${i + 1}.q`, text: q.q ?? "" });
    (q.options ?? []).forEach((o, j) => out.push({ where: `quiz:${i + 1}.opt${j + 1}`, text: o ?? "" }));
    out.push({ where: `quiz:${i + 1}.why`, text: q.why ?? "" });
  }
  if (ep.idea?.ar) out.push({ where: "idea", text: ep.idea.ar });
  return out;
}

export function digits(text) {
  return String(text).match(/\d+(?:[.,]\d+)?/g) ?? [];
}
