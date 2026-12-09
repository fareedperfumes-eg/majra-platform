#!/usr/bin/env node
// scripts/check-videos-release.mjs — بوابة قايمة الفيديو.
// docs/videos-release.csv هو مصدر الفيديو الوحيد (episode,release,asset,url,bytes,duration_s).
// البوابة بتتحقق من:
//   ١) الشكل: كل صف له episode/release/asset/url، والـurl بيطابق (release, asset) فعلًا.
//   ٢) التكرار: مفتاح الحلقة مرة واحدة.
//   ٣) الوجود: كل صف له ملف حلقة في content/series.
//   ٤) العدّ: عدد روابط الفيديو في المخرج المولّد = عدد الصفوف.
//   ٥) الفتح (--net): طلب HTTP لكل صف. اللي مش بيرد 200/206 = FAIL بالـURL.
// ملاحظة مقيسة: fetch في Node بيرجع 404 على redirects جيتهاب مع Range، وcurl بيرجع 206 على نفس
// الـURL — فالبوابة بتقيس بـcurl. أي قياس على الروابط بالـfetch ملوش قيمة.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./lib-series.mjs";
import { readReleaseRows } from "./lib/videos.mjs";

const rows = readReleaseRows(ROOT);
const fails = [];

const seen = new Map();
for (const r of rows) {
  const key = `${r.series}/${r.ep}`;
  if (seen.has(key)) fails.push(`صف مكرر: ${key}`);
  seen.set(key, r);
  if (!/^https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/download\/videos-v\d+\/.+\.mp4$/.test(r.url)) {
    fails.push(`${key}: url مش بصيغة release (${r.url})`);
  } else {
    const want = `/download/videos-${r.release}/${r.asset}`;
    if (!r.url.endsWith(want)) fails.push(`${key}: url لا يطابق release/asset (متوقع ${want})`);
  }
  if (!/^v\d+$/.test(r.release)) fails.push(`${key}: release مش vN (${r.release})`);
  const epFile = path.join(ROOT, "content/series", r.series, `${r.ep}.json`);
  if (!fs.existsSync(epFile)) fails.push(`${key}: مفيش ملف حلقة في content/series`);
}

const bundle = path.join(ROOT, "public/legacy/data/series.js");
if (fs.existsSync(bundle)) {
  const text = fs.readFileSync(bundle, "utf8");
  const mp4 = new Set(text.match(/https:\/\/[^"]*\.mp4/g) || []);
  for (const r of rows) if (!mp4.has(r.url)) fails.push(`${r.series}/${r.ep}: الـURL مش في المخرج المولّد`);
  if (mp4.size !== rows.length) fails.push(`عدد روابط الفيديو في المخرج ${mp4.size} ≠ صفوف الـCSV ${rows.length}`);
} else {
  fails.push("مفيش مخرج مولّد (public/legacy/data/series.js) — شغّل build-series");
}

if (process.argv.includes("--net")) {
  const { execFile } = await import("node:child_process");
  const checkOne = (r) => new Promise((resolve) => {
    execFile("curl", ["-s", "-o", "/dev/null", "-L", "-r", "0-0", "-w", "%{http_code}", "--max-time", "25", r.url],
      (err, stdout) => {
        const code = (stdout || "").trim();
        if (err) return resolve(`${r.series}/${r.ep}: فشل الطلب (${err.message}) — ${r.url}`);
        if (code !== "200" && code !== "206") return resolve(`${r.series}/${r.ep}: HTTP ${code} — ${r.url}`);
        resolve(null);
      });
  });
  const queue = [...rows];
  const netFails = [];
  let checked = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (;;) {
      const r = queue.shift();
      if (!r) return;
      const bad = await checkOne(r);
      checked++;
      if (bad) netFails.push(bad);
    }
  }));
  fails.push(...netFails);
  console.log(`الشبكة: ${checked - netFails.length}/${checked} بترد 200/206`);
}

const found = [...seen.keys()].filter((k) => {
  const [s, e] = k.split("/");
  return fs.existsSync(path.join(ROOT, "content/series", s, `${e}.json`));
}).length;
console.log(`صفوف: ${rows.length} · حلقات موجودة: ${found}/${rows.length}`);
if (fails.length) {
  console.log(`FAIL · ${fails.length} مشكلة:`);
  for (const f of fails.slice(0, 40)) console.log("  ✗ " + f);
  process.exit(1);
}
console.log(`RESULT: OK — ${rows.length} صف، كلهم موجودين، والعدّ مطابق للمخرج`);
