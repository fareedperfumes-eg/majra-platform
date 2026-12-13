#!/usr/bin/env node
/**
 * npm run deploy — المسار الوحيد للنشر.
 *
 * يبني الموقع بـ basePath=/majra-platform ثم يدفع الناتج كامل إلى فرع gh-pages
 * في مستودع majra-platform، وهو الفرع الذي يخدمه GitHub Pages.
 * مفيش خطوة بشرية بعد الأمر ده.
 *
 *   GITHUB_TOKEN=... npm run deploy
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE_PATH = process.env.BASE_PATH || "/majra-platform";
const OWNER_REPO = process.env.GH_REPO || "fareedperfumes-eg/majra-platform";
const OUT = path.join(ROOT, "out");
const DEPLOY = path.join(ROOT, ".deploy");

const run = (cmd, opts = {}) => execSync(cmd, { stdio: "inherit", cwd: ROOT, ...opts });

console.log(`\n▸ 1/3 بناء الموقع (basePath ${BASE_PATH})`);
if (process.env.SKIP_BUILD === "1") {
  console.log("  تخطي البناء — استخدام out/ الموجودة (SKIP_BUILD=1)");
} else {
  run(`npx next build`, { env: { ...process.env, NEXT_PUBLIC_BASE_PATH: BASE_PATH } });
}
if (!fs.existsSync(path.join(OUT, "index.html"))) throw new Error("البناء لم ينتج out/index.html");

// ── بوابات ما بعد البناء: deploy بينده npx next build على طول، فمابيعديش على postbuild.
console.log("▸ 1b/3 بوابات ما بعد البناء (postbuild)");
run("npm run postbuild");

console.log("▸ 2/3 تجهيز مجلد النشر");
// قرار المالك ١٤ ديسمبر ٢٠٢٦: السكربت كان بيمسح .deploy كله كل مرة، فكل دفعة كانت
// بتبدأ مستودع جديد وترفع الموقع كله من الصفر — والدفع بياخد دقيقة+ وبيتقطع.
// بنسيب .git ونمسح المحتوى بس، فالدفع بيبقى تدريجي (الملفات اللي اتغيرت بس).
const keepGit = fs.existsSync(path.join(DEPLOY, ".git"));
if (keepGit) {
  for (const name of fs.readdirSync(DEPLOY)) {
    if (name === ".git") continue;
    fs.rmSync(path.join(DEPLOY, name), { recursive: true, force: true });
  }
} else {
  fs.rmSync(DEPLOY, { recursive: true, force: true });
}
fs.cpSync(OUT, DEPLOY, { recursive: true });
fs.writeFileSync(path.join(DEPLOY, ".nojekyll"), "");
if (!keepGit) {
  run(`git init -q`, { cwd: DEPLOY });
  run(`git checkout -q -b gh-pages`, { cwd: DEPLOY });
}
run(`git add -A`, { cwd: DEPLOY });
run(
  `git -c user.name="majra-deploy" -c user.email="deploy@majra.local" commit -q -m "deploy ${new Date().toISOString()}"`,
  { cwd: DEPLOY },
);

const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
if (!token) {
  console.error(
    "\n✗ مفيش GITHUB_TOKEN. الناتج جاهز في .deploy وانتظر الدفع:\n" +
      `  git -C .deploy push --force https://x-access-token:<TOKEN>@github.com/${OWNER_REPO}.git gh-pages\n`,
  );
  process.exit(1);
}

console.log("▸ 3/3 دفع gh-pages");
// دفع بيقطع = حالة نص-half للمشغّل، مش للمستودع (الدفع ذرّي). لو فشل بنقول بالظبط
// إيه اللي فاضل بدل ما نسيب اللي بيقرا اللوج يخمّن.
try {
  run(`git push --force -q https://x-access-token:${token}@github.com/${OWNER_REPO}.git gh-pages`, {
    cwd: DEPLOY,
  });
} catch (e) {
  console.error(
    "\n✗ دفع gh-pages فشل أو اتقطع. المستودع نفسه سليم (الدفع ذرّي)، والناتج جاهز في .deploy.",
  );
  console.error(`  الفاضل أمر واحد:\n  git -C .deploy push --force https://x-access-token:<TOKEN>@github.com/${OWNER_REPO}.git gh-pages`);
  console.error(`  السبب: ${String(e.message).split("\n")[0]}`);
  process.exit(1);
}
console.log(`\n✓ اتنشر. https://fareedperfumes-eg.github.io${BASE_PATH}/`);
