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
import { loadSourcesRegistry } from "./lib/sources-registry.mjs";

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

// التطبيع من نفس مكان الجسر — بوابة بتطبّع لوحدها وبوابة بتبني لوحدها = نزاع على التسمية.
const { normalize } = loadSourcesRegistry();
const expectedOf = (ep) => {
  const codes = new Set();
  for (const n of ep.numbers ?? []) {
    const ext = String(n.external_source ?? "").trim();
    const raw = /^SRC-/i.test(ext) ? ext : n.code;
    const l = normalize(raw);
    if (l) codes.add(l);
  }
  return codes;
};

let withCodes = 0;
let pagesMissing = 0;
let blocksMissing = 0;
let codesMissing = 0;
let mismatches = 0;
const badPages = [];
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
  // البادئات SRC- · REG- · LIB- بأرقامها — استخراج بالنمط، مش تقسيم نص (مش CSV).
  const shown = new Set(block[1].match(/[A-Z]+-\d+/g) ?? []);
  const missing = [...expected].filter((c) => !shown.has(c));
  if (missing.length) {
    codesMissing++;
    failures.push(`${rel} · البلوك ناقص ${missing.length}: ${missing.slice(0, 6).join(", ")}`);
  }
  const bad = (html.match(/الربط مش متطابق/g) || []).length;
  if (bad) {
    mismatches += bad;
    if (badPages.length < 12) badPages.push(`${rel} · ${bad}`);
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
  binding_mismatch: mismatches,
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

// وسم «الربط مش متطابق»: تحذير لحد ما نصوص الإسناد تتصلح.
// مع GATE_STRICT_BINDING=1 يبقى مانع — يتشغّل لما التحذير يوصل صفر.
if (mismatches) {
  const strict = process.env.GATE_STRICT_BINDING === "1";
  line(`WARN: ${mismatches} وسم «الربط مش متطابق» في ${badPages.length} صفحة`);
  for (const b of badPages) line(`  - ${b}`);
  if (strict) {
    line("RESULT: FAIL — ربط مش متطابق (GATE_STRICT_BINDING=1)");
    process.exit(1);
  }
  line("RESULT: OK مع تحذير — الربط مش متطابق مش مانع لحد ما يتصلح");
}
process.exit(0);
