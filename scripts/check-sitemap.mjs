#!/usr/bin/env node
/**
 * scripts/check-sitemap.mjs — بوابة الـsitemap.
 * بيتأكد من أربع حاجات:
 *   ١) كل صفحة محتوى مبنية في out/ موجودة في sitemap.xml (الاتجاه اللي محدش كان بيفحصه)
 *   ٢) كل URL في الـsitemap له ملف فعلي في out/ (يعني ٢٠٠ على GitHub Pages)
 *   ٣) مفيش URL مكرر
 *   ٤) robots.txt بيسمح بالزحف وبيشاور على الـsitemap
 * أي اختلاف = فشل، والبناء يقف.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "out");
const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || "/majra-platform").replace(/\/$/, "");
const SITE = `https://fareedperfumes-eg.github.io${BASE}`;
// نفس استثناءات مولّد الـsitemap — أي تغيير في واحد لازم يتغيّر في التاني.
const EXCLUDE_TOP = new Set(["legacy", "_next", "data", "fonts", "404"]);

if (!fs.existsSync(OUT)) notMeasured("check-sitemap", "مفيش out/ — مفيش بناء تتقاس صفحاته (شغّل npm run build)");
const fails = [];
const ok = (cond, msg) => (cond ? console.log("✓", msg) : (fails.push(msg), console.log("✗", msg)));

const sitemapPath = path.join(OUT, "sitemap.xml");
if (!fs.existsSync(sitemapPath)) {
  console.error("✗ مفيش out/sitemap.xml");
  process.exit(1);
}
const xml = fs.readFileSync(sitemapPath, "utf8");
const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());

// ── الصفحات المبنية
const pages = [];
const walk = (dir, rel = "") => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (!rel && EXCLUDE_TOP.has(e.name)) continue;
    if (e.isDirectory()) walk(path.join(dir, e.name), r);
    else if (e.name === "index.html") pages.push(rel);   // جذر الصفحة نفسها، مش اسم الملف
  }
};
walk(OUT);

// ١) كل صفحة في الـsitemap
const inSitemap = new Set(locs.map((u) => u.replace(SITE, "").replace(/^\//, "").replace(/\/$/, "")));
// صفحات /read/ مش مطلوبة في الـsitemap (مستبعدة عن قصد).
const required = pages.filter((p) => !p.endsWith("/cards"));
const missing = required.filter((p) => !inSitemap.has(p));
ok(missing.length === 0, `كل صفحة مبنية مطلوبة موجودة في الـsitemap: ${required.length} صفحة، ناقص ${missing.length}${missing.length ? " — مثال: " + missing.slice(0, 3).join(", ") : ""} (و${pages.filter((x) => x.endsWith("/cards")).length} صفحة /cards/ مستبعدة عن قصد)`);

// ٢) كل URL في الـsitemap له ملف
const broken = [];
for (const u of locs) {
  const rel = u.replace(SITE, "").replace(/^\//, "");
  const file = rel ? path.join(OUT, rel, "index.html") : path.join(OUT, "index.html");
  if (!fs.existsSync(file)) broken.push(u);
}
ok(broken.length === 0, `كل URL في الـsitemap له ملف: ${locs.length} رابطًا، مكسور ${broken.length}${broken.length ? " — مثال: " + broken.slice(0, 3).join(", ") : ""}`);

// ٣) تكرار
const dupes = locs.length - new Set(locs).size;
ok(dupes === 0, `مفيش URL مكرر في الـsitemap (${dupes} مكرر)`);

// ٤) robots.txt
const robotsPath = path.join(OUT, "robots.txt");
if (!fs.existsSync(robotsPath)) {
  fails.push("مفيش out/robots.txt");
  console.log("✗ مفيش out/robots.txt");
} else {
  const robots = fs.readFileSync(robotsPath, "utf8");
  ok(/^User-agent:\s*\*/m.test(robots) && /^Allow:\s*\/\s*$/m.test(robots), "robots.txt بيسمح بالزحف");
  ok(robots.includes(`Sitemap: ${SITE}/sitemap.xml`), `robots.txt بيشاور على ${SITE}/sitemap.xml`);
}

if (fails.length) {
  console.error(`\nفشل فحص الـsitemap: ${fails.length}`);
  process.exit(1);
}
console.log(`\nالـsitemap: required ${required.length}/${required.length} · excluded ${pages.filter((x) => x.endsWith("/cards")).length} (/cards) · missing ${missing.length} · إجمالي الصفحات المبنية ${pages.length}.`);
