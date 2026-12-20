#!/usr/bin/env node
// بوابة بلوك المصادر: كل حلقة بتستشهد بكود لازم صفحتها تعرضه.
//
// الفكرة: الرقم في `numbers[].code` أو `external_source` كان بيفضل في البيانات
// ومحدش بيشوفه. البوابة دي بتقيس الفرق بين اللي في البيانات واللي في الصفحة:
//  - حلقة عندها أكواد وصفحتها مفيهاش `data-sources-block` = فشل.
//  - بلوك موجود بس ناقصه كود = فشل.
// الحلقة اللي مفيهاش أكواد أصلاً مش داخلة القياس، وبتتعدّ في COVERAGE.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(ROOT, "out");
const CONTENT = path.join(ROOT, "content", "series");
const line = (s) => console.log(s);

function notMeasured(gate, reason) {
  line(`COVERAGE {"gate":"${gate}","status":"not_measured","reason":${JSON.stringify(reason)}}`);
  line(`RESULT: NOT_MEASURED — ${reason}`);
  process.exit(2);
}

if (!fs.existsSync(OUT)) notMeasured("sources-rendered", "out/ مش موجود — مفيش صفحة تتقاس");
if (!fs.existsSync(CONTENT)) notMeasured("sources-rendered", "content/series مش موجود");

const episodes = [];
for (const dir of fs.readdirSync(CONTENT, { withFileTypes: true })) {
  if (!dir.isDirectory()) continue;
  for (const f of fs.readdirSync(path.join(CONTENT, dir.name))) {
    const m = /^e(\d+)\.json$/.exec(f);
    if (!m) continue;
    episodes.push({ series: dir.name, n: Number(m[1]), file: path.join(CONTENT, dir.name, f) });
  }
}
episodes.sort((a, b) => (a.series + String(a.n).padStart(4, "0")).localeCompare(b.series + String(b.n).padStart(4, "0")));

const label = (num) => (/^\d+$/.test(String(num)) ? `LIB-${String(num).replace(/^0+(?=\d)/, "")}` : null);
const expectedOf = (ep) => {
  const codes = new Set();
  for (const n of ep.numbers ?? []) {
    const ext = String(n.external_source ?? "").trim();
    if (ext.startsWith("SRC-")) {
      const bare = ext.slice(4);
      codes.add(/^\d+$/.test(bare) ? `SRC-${bare.padStart(4, "0")}` : ext);
      continue;
    }
    const c = String(n.code ?? "").trim();
    if (/^\d+$/.test(c)) {
      const l = label(c);
      if (l) codes.add(l);
    }
  }
  return codes;
};

let withCodes = 0;
let pagesMissing = 0;
let blocksMissing = 0;
let codesMissing = 0;
const failures = [];

for (const ep of episodes) {
  let data;
  try {
    data = JSON.parse(fs.readFileSync(ep.file, "utf8"));
  } catch {
    failures.push(`${ep.file} · JSON مش مقروء`);
    continue;
  }
  const expected = expectedOf(data);
  if (!expected.size) continue;
  withCodes++;

  const pagePath = path.join(OUT, "series", `${ep.series}-e${ep.n}`, "index.html");
  const rel = `out/series/${ep.series}-e${ep.n}/index.html`;
  if (!fs.existsSync(pagePath)) {
    pagesMissing++;
    failures.push(`${rel} · الصفحة مش موجودة والحلقة بتستشهد بـ ${expected.size} كود`);
    continue;
  }
  const html = fs.readFileSync(pagePath, "utf8");
  const block = /data-sources-block[^>]*data-src-codes="([^"]*)"/.exec(html) ?? /data-src-codes="([^"]*)"[^>]*data-sources-block/.exec(html);
  if (!block) {
    blocksMissing++;
    failures.push(`${rel} · مفيش بلوك مصادر · متوقع ${[...expected].sort().join(", ")}`);
    continue;
  }
  const shown = new Set(block[1].split(",").map((s) => s.trim()).filter(Boolean));
  const missing = [...expected].filter((c) => !shown.has(c));
  if (missing.length) {
    codesMissing++;
    failures.push(`${rel} · البلوك ناقص ${missing.length}: ${missing.slice(0, 6).join(", ")}`);
  }
}

const coverage = {
  gate: "sources-rendered",
  episodes: episodes.length,
  episodes_with_codes: withCodes,
  pages_missing: pagesMissing,
  blocks_missing: blocksMissing,
  blocks_incomplete: codesMissing,
  failing: failures.length,
  status: failures.length ? "fail" : withCodes ? "ok" : "not_measured",
};
line(`COVERAGE ${JSON.stringify(coverage)}`);

if (!withCodes) notMeasured("sources-rendered", "مفيش حلقة فيها أكواد — البوابة مش مقاسة");

if (failures.length) {
  line(`FAIL: ${failures.length} حلقة من ${withCodes} فيها أكواد وصفحتها مش عارضاها`);
  for (const f of failures.slice(0, 12)) line(`  - ${f}`);
  if (failures.length > 12) line(`  … و${failures.length - 12} كمان`);
  line("RESULT: FAIL — الأكواد في البيانات ومش في الصفحة");
  process.exit(1);
}

line(`RESULT: OK — ${withCodes} حلقة فيها أكواد، وكلها عارضة بلوك مصادر مطابق`);
process.exit(0);
