#!/usr/bin/env node
// scripts/check-material-numbers.mjs — قاعدة الرقم المعروض للطالب.
//
// صفحة الحلقة بتطبع `#n` جنب اسم المادة، والطالب بياخده كمرجع للوثيقة.
// الرقم ده ميتطبعش غير لما المادة عليها source_verified: true — يعني حد قرا الصفحة.
// `n_verified` معناها حاجة تانية خالص: الرقم موجود في المانيفست. دي شرط شكل مش إسناد.
//
// البوابة بتقارن عدد المواد اللي عليها source_verified بعدد `#n` المطبوعة في الصفحات المبنية.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const seriesDir = path.join(ROOT, "content/series");
let withN = 0;
let verified = 0;
let unverifiedWithN = 0;
for (const s of fs.readdirSync(seriesDir)) {
  const dir = path.join(seriesDir, s);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) {
    if (!/^e\d+\.json$/.test(f)) continue;
    const ep = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    for (const m of ep.material ?? []) {
      if (m.n == null) continue;
      withN++;
      if (m.source_verified === true) verified++;
      else unverifiedWithN++;
    }
  }
}
if (withN === 0) {
  notMeasured("check-material-numbers", "صفر مادة برقم — القارئ مبصّش أو شكل البيانات اتغيّر", { count: 0 });
}

const outDir = path.join(ROOT, "out/series");
let printed = 0;
if (!fs.existsSync(outDir)) {
  notMeasured("check-material-numbers", "out/series مش موجود — مفيش بناء، مقارنة الصفحات اتخطّت", { count: withN, exit: false });
} else {
  for (const s of fs.readdirSync(outDir)) {
    const p = path.join(outDir, s, "index.html");
    if (!fs.existsSync(p)) continue;
    printed += (fs.readFileSync(p, "utf8").replace(/<!-- -->/g, "").match(/>#\d+</g) ?? []).length;
  }
}

const fails = [];
const ok = (c, m) => (c ? console.log("✓", m) : (fails.push(m), console.log("✗", m)));
ok(printed === verified, `#n المطبوعة في الصفحات (${printed}) = المواد اللي عليها source_verified (${verified})`);
console.log(`ℹ المواد: ${withN} برقم · ${verified} متحققة · ${unverifiedWithN} رقمها موجود ومش متحقق (الرقم مش بيتعرض)`);
if (fails.length) {
  for (const f of fails) console.error(`✗ ${f}`);
  console.error(`\nفشل أرقام المواد: ${fails.length}`);
  process.exit(1);
}
console.log("RESULT: OK — مفيش رقم صفحة بيتعرض من غير تحقق");
