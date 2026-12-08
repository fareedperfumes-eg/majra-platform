#!/usr/bin/env node
// scripts/build-map.mjs — بيولّد src/data/map.json من ملفات المحتوى. مفيش رقم مكتوب بالإيد.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { computeMap } from "./lib/map.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const map = computeMap(ROOT);
fs.writeFileSync(path.join(ROOT, "src/data/map.json"), JSON.stringify(map, null, 1) + "\n");
const t = map.totals;
console.log(`map: ${t.families} عائلة · ${t.index_units} وحدة في الفهرس · ${t.written_units} مغطّاة · ${t.units_with_video} عليها فيديو (${t.episodes} حلقة) · ${t.source_not_held} مصدرها مش عندنا · ${t.index_only} في الفهرس بس · ${t.cards} بطاقة`);
