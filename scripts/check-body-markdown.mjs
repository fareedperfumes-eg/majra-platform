#!/usr/bin/env node
// بوابة ماركداون في متن البطاقة: جسم البطاقة بيترندر كنص عادي، فأي ماركداون بيطلع حرفيًا للقارئ.
// القرار (المالك ١٦ ديسمبر ٢٠٢٦): ممنوع ** أو __ أو ` أو [نص](رابط) أو # في body.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "content/encyclopedia");
const PATTERNS = [
  [/\*\*/, "**"],
  [/__/, "__"],
  [/`/, "`"],
  [/\[[^\]]+\]\([^)]+\)/, "[نص](رابط)"],
  [/^\s*#{1,6}\s/m, "# عنوان"],
];
let cards = 0;
const hits = [];
for (const v of fs.readdirSync(SRC).filter((d) => /^v\d+$/.test(d))) {
  const vdir = path.join(SRC, v);
  for (const ch of fs.readdirSync(vdir)) {
    const cdir = path.join(vdir, ch);
    if (!fs.statSync(cdir).isDirectory()) continue;
    for (const f of fs.readdirSync(cdir).filter((x) => x.endsWith(".json") && x !== "manifest.json")) {
      let o;
      try { o = JSON.parse(fs.readFileSync(path.join(cdir, f), "utf8")); } catch { continue; }
      const list = Array.isArray(o) ? o : Array.isArray(o.cards) ? o.cards : [];
      for (const c of list) {
        cards += 1;
        const body = typeof c.body === "string" ? c.body : "";
        for (const [re, label] of PATTERNS) if (re.test(body)) hits.push(`${c.unit_id || c.id} · ${v}/${ch} · ${label}`);
      }
    }
  }
}
if (!cards) { console.log("RESULT: NOT_MEASURED — مفيش بطاقات مقروءة"); process.exit(0); }
if (hits.length) {
  console.log(`FAIL ماركداون في المتن: ${hits.length} بطاقة`);
  for (const h of hits.slice(0, 40)) console.log("  · " + h);
  console.log(`RESULT: FAIL (${hits.length})`);
  process.exit(1);
}
console.log(`RESULT: OK — ${cards} بطاقة، صفر ماركداون في المتن`);
