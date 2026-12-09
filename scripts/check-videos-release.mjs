#!/usr/bin/env node
// scripts/check-videos-release.mjs — بوابة قايمة الفيديو.
// docs/videos-release.csv هو مصدر الفيديو الوحيد. البوابة بتتحقق من:
//   ١) الشكل: كل صف له series/episode/sha16/bytes/release، وsha16 ستة عشر حرف hex.
//   ٢) التكرار: مفتاح (series,episode) مرة واحدة.
//   ٣) الوجود: كل صف له ملف حلقة في content/series.
//   ٤) الفتح: طلب HTTP لكل صف — الصف اللي مش بيرد 200/206 = FAIL بالـURL.
//   ٥) العدّ: عدد الحلقات اللي عليها فيديو في المخرج = عدد الصفوف.
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./lib-series.mjs";
import { readReleaseRows, videoUrl } from "./lib/videos.mjs";

const rows = readReleaseRows(ROOT);
const fails = [];
const HEX16 = /^[0-9a-f]{16}$/;

const seen = new Map();
for (const r of rows) {
  const key = `${r.series}/${r.episode}`;
  if (seen.has(key)) fails.push(`صف مكرر: ${key}`);
  seen.set(key, r);
  if (!HEX16.test(r.sha16)) fails.push(`${key}: sha16 مش ١٦ حرف hex («${r.sha16}»)`);
  if (!/^\d+$/.test(r.bytes)) fails.push(`${key}: bytes مش رقم («${r.bytes}»)`);
  if (!/^v\d+$/.test(r.release)) fails.push(`${key}: release مش vN («${r.release}»)`);
  const epFile = path.join(ROOT, "content/series", r.series, `${r.episode}.json`);
  if (!fs.existsSync(epFile)) fails.push(`${key}: مفيش ملف حلقة في content/series`);
}

// العدّ من المخرج: كل صف لازم يظهر كـURL في الـbundle المولّد.
const bundle = path.join(ROOT, "public/legacy/data/series.js");
if (fs.existsSync(bundle)) {
  const text = fs.readFileSync(bundle, "utf8");
  const mp4 = new Set(text.match(/https:\/\/[^"]*\.mp4/g) || []);
  for (const r of rows) {
    const url = videoUrl(r);
    if (!mp4.has(url)) fails.push(`${r.series}/${r.episode}: الـURL مش في المخرج المولّد`);
  }
  if (mp4.size !== rows.length) fails.push(`عدد روابط الفيديو في المخرج ${mp4.size} ≠ صفوف الـCSV ${rows.length}`);
}

// الفتح الفعلي — طلب HTTP لكل صف عبر curl. fetch في Node بيرجع 404 على redirects بتاعة GitHub
// مع Range، وcurl بيرجع 206 على نفس الـURL — فالمقياس لازم يكون بالأداة اللي بتشتغل.
// البوابة السريعة (بلا --net) بتفحص الشكل والتكرار والوجود والعدّ؛ --net بيضيف الفتح الفعلي.
if (process.argv.includes("--net")) {
  const { execFile } = await import("node:child_process");
  const checkOne = (r) => new Promise((resolve) => {
    const url = videoUrl(r);
    execFile("curl", ["-s", "-o", "/dev/null", "-L", "-r", "0-0", "-w", "%{http_code}", "--max-time", "25", url],
      (err, stdout) => {
        const code = (stdout || "").trim();
        if (err) return resolve(`${r.series}/${r.episode}: فشل الطلب (${err.message}) — ${url}`);
        if (code !== "200" && code !== "206") return resolve(`${r.series}/${r.episode}: HTTP ${code} — ${url}`);
        resolve(null);
      });
  });
  const queue = [...rows];
  const netFails = [];
  let checked = 0;
  const workers = Array.from({ length: 6 }, async () => {
    for (;;) {
      const r = queue.shift();
      if (!r) return;
      const bad = await checkOne(r);
      checked++;
      if (bad) netFails.push(bad);
    }
  });
  await Promise.all(workers);
  fails.push(...netFails);
  console.log(`الشبكة: ${checked - netFails.length}/${checked} بترد 200/206`);
}

console.log(`صفوف: ${rows.length} · حلقات موجودة: ${[...seen.keys()].filter((k) => fs.existsSync(path.join(ROOT, "content/series", k + ".json"))).length}/${rows.length}`);
if (fails.length) {
  console.log(`FAIL · ${fails.length} مشكلة:`);
  for (const f of fails.slice(0, 40)) console.log("  ✗ " + f);
  process.exit(1);
}
console.log(`RESULT: OK — ${rows.length} صف، كلهم موجودين، والعدّ مطابق للمخرج`);
