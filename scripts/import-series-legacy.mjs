#!/usr/bin/env node
/** يستورد موسم gw-s1 من data/series.js إلى content/series/gw-s1 بصيغة التأليف نفسها. */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ctx = { window: {}, console };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "public/legacy/data/series.js"), "utf8"), ctx);
const season = ctx.window.SERIES.seasons.find((s) => s.id === "gw-s1");
if (!season) throw new Error("gw-s1 not found");
const dir = path.join(ROOT, "content/series/gw-s1");
fs.mkdirSync(dir, { recursive: true });
const meta = { id: season.id, n: season.n, code: "06", curriculum: { ar: "المياه الجوفية والهيدروجيولوجيا", en: "" }, title: season.title, note: season.note };
fs.writeFileSync(path.join(dir, "series.json"), JSON.stringify(meta, null, 2) + "\n");
for (const ep of season.episodes) {
  const out = {
    id: ep.id, n: ep.n, title: ep.title, idea: { ar: "", en: "" },
    minutes: ep.minutes, units: [], material: ep.material, topic: ep.topic,
    poster: ep.poster ?? "", video: ep.video ?? "", audio: ep.audio ?? "",
    status: ep.status, transcript: ep.transcript, numbers: [], script: { scenes: [] }, quiz: []
  };
  fs.writeFileSync(path.join(dir, `e${ep.n}.json`), JSON.stringify(out, null, 2) + "\n");
}
console.log("imported gw-s1:", season.episodes.length, "episodes");
