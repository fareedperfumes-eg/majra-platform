#!/usr/bin/env node
/**
 * بوابة نضارة النشر — FAIL مش تحذير.
 *
 * المشكلة اللي بتمنعها: public/data وsrc/data/encyclopedia-admin.json بيفضلوا
 * على حالة قديمة بعد باتشات المحتوى، فالمنشور بيعرض سطر مصدر مش بتاع البطاقة.
 * (مثال حقيقي: V3.1.058 كان منشور عليه «كود 262» والمحتوى «كود 74».)
 *
 * بيشغّل مولّد الموسوعة ويقارن ناتجه بالملفات المسجلة. أي فرق ⇒ exit 1.
 * الاستخدام: node scripts/check-build-fresh.mjs   (ومربوط في predeploy)
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WATCH_DIRS = [path.join(ROOT, "public/data/encyclopedia")];
const WATCH_FILES = [
  path.join(ROOT, "public/data/cards-index.json"),
  path.join(ROOT, "src/data/encyclopedia-admin.json"),
  path.join(ROOT, "src/data/encyclopedia.ts"),
  path.join(ROOT, "src/data/encyclopedia-topics.ts"),
];

const sha = (p) => createHash("sha256").update(fs.readFileSync(p)).digest("hex");
const walk = (dir) =>
  fs.existsSync(dir)
    ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
        const p = path.join(dir, e.name);
        return e.isDirectory() ? walk(p) : [p];
      })
    : [];
const snapshot = () => {
  const m = new Map();
  for (const p of [...WATCH_DIRS.flatMap(walk), ...WATCH_FILES]) if (fs.existsSync(p)) m.set(p, sha(p));
  return m;
};

const before = snapshot();
if (!before.size) notMeasured("check-build-fresh", "مفيش ولا ملف مولَّد في المسارات المراقبة — مفيش حاجة تتقارن بتوليد المحتوى");
execFileSync(process.execPath, [path.join(ROOT, "scripts/build-encyclopedia.mjs")], { cwd: ROOT, stdio: "pipe" });
const after = snapshot();

const changed = [];
for (const [p, h] of after) if (before.get(p) !== h) changed.push(path.relative(ROOT, p));
for (const [p] of before) if (!after.has(p)) changed.push(path.relative(ROOT, p) + " (محذوف)");

if (changed.length) {
  console.log(`✗ نضارة النشر: التوليد أنتج ${changed.length} ملف مختلف عن المسجل في git.`);
  for (const c of changed.slice(0, 20)) console.log("   - " + c);
  if (changed.length > 20) console.log(`   … و${changed.length - 20} غيرهم`);
  console.log("  شغّل الباني واعمل كوميت للناتج قبل النشر.");
  process.exit(1);
}
console.log("✓ نضارة النشر: public/data وملف الأدمن مطابقين لتوليد المحتوى الحالي.");
