#!/usr/bin/env node
/**
 * scripts/deploy-closed.mjs — ينشر صفحة واحدة بس: «المنصة قيد التجهيز».
 *
 * الهدف: الموقع العام ميكنش فيه أي محتوى خالص. اللي بيتنشر هو مجلد closed/ فقط
 * (صفحة واحدة + 404 بنفس الصفحة + robots يمنع الزحف + sitemap فيه الجذر بس).
 * المحتوى والكود بيفضلوا في الريبو على main زي ما هما.
 *
 *   GITHUB_TOKEN=... node scripts/deploy-closed.mjs
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE_PATH = process.env.BASE_PATH || "/majra-platform";
const OWNER_REPO = process.env.GH_REPO || "fareedperfumes-eg/majra-platform";
const SRC = path.join(ROOT, "closed");
const DEPLOY = path.join(ROOT, ".deploy-closed");
const run = (cmd, opts = {}) => execSync(cmd, { stdio: "inherit", cwd: ROOT, ...opts });

if (!fs.existsSync(path.join(SRC, "index.html"))) throw new Error("مفيش closed/index.html");

console.log("\n▸ 1/2 تجهيز صفحة الإغلاق");
fs.rmSync(DEPLOY, { recursive: true, force: true });
fs.mkdirSync(DEPLOY, { recursive: true });
fs.copyFileSync(path.join(SRC, "index.html"), path.join(DEPLOY, "index.html"));
fs.copyFileSync(path.join(SRC, "index.html"), path.join(DEPLOY, "404.html"));
fs.writeFileSync(path.join(DEPLOY, ".nojekyll"), "");
fs.writeFileSync(path.join(DEPLOY, "robots.txt"), "User-agent: *\nDisallow: /\n");
fs.writeFileSync(
  path.join(DEPLOY, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://fareedperfumes-eg.github.io${BASE_PATH}/</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>\n</urlset>\n`,
);

const files = fs.readdirSync(DEPLOY).sort();
console.log(`  الملفات المنشورة (${files.length}): ${files.join(" · ")}`);

run(`git init -q`, { cwd: DEPLOY });
run(`git checkout -q -b gh-pages`, { cwd: DEPLOY });
run(`git add -A`, { cwd: DEPLOY });
run(`git -c user.name="majra-deploy" -c user.email="deploy@majra.local" commit -q -m "closed site ${new Date().toISOString()}"`, {
  cwd: DEPLOY,
});

const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
if (!token) {
  console.error("\n✗ مفيش GITHUB_TOKEN. الناتج جاهز في .deploy-closed.");
  process.exit(1);
}
console.log("▸ 2/2 دفع gh-pages (نسخة الإغلاق)");
run(`git push --force -q https://x-access-token:${token}@github.com/${OWNER_REPO}.git gh-pages`, { cwd: DEPLOY });
console.log(`\n✓ اتنشرت صفحة الإغلاق. https://fareedperfumes-eg.github.io${BASE_PATH}/`);
