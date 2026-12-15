#!/usr/bin/env node
/* robots.txt + sitemap.xml — من الصفحات المبنية نفسها في out/.
   كل صفحة محتوى حقيقية بتدخل، والـlegacy المؤقتة والصفحات الإدارية مبتدخلش. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "out");
const BASE = (process.env.NEXT_PUBLIC_BASE_PATH || "/majra-platform").replace(/\/$/, "");
const SITE = `https://fareedperfumes-eg.github.io${BASE}`;

const EXCLUDE_TOP = new Set(["legacy", "_next", "data", "fonts", "404"]);

const walk = (dir, rel = "") => {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (!rel && EXCLUDE_TOP.has(e.name)) continue;
    if (e.isDirectory()) out.push(...walk(path.join(dir, e.name), r));
    else if (e.name === "index.html") out.push(rel);
  }
  return out;
};

// /read/ مستبعد من الـsitemap: صفحات قديمة بتفضل بالرابط المباشر بس لحد ما تتحول لبطاقات.
// /cards/ مستبعد: صفحة مساعدة لكل حلقة، والخريطة بتاخد صفحة الحلقة بس.
const routes = (fs.existsSync(OUT) ? walk(OUT) : []).filter((r) => !r.endsWith("/cards"))
  // صفحة تحويل (فصل اتنقل لموسوعته): noindex، فمكانش لازم تبقى في الخريطة.
  .filter((r) => { try { return !fs.readFileSync(path.join(OUT, r, "index.html"), "utf8").includes('name="robots" content="noindex"'); } catch { return true; } });
const urls = routes.map((r) => (r ? `${SITE}/${r}/` : `${SITE}/`));
const today = new Date().toISOString().slice(0, 10);

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${today}</lastmod></url>`).join("\n")}
</urlset>
`;

const robots = `User-agent: *
Allow: /
Disallow: /legacy/admin.html
Disallow: /legacy/admin-requests.html
Disallow: /legacy/studio.html
Disallow: /legacy/track-gate.html

Sitemap: ${SITE}/sitemap.xml
`;

for (const dir of [path.join(ROOT, "public"), OUT]) {
  if (!fs.existsSync(dir)) continue;
  fs.writeFileSync(path.join(dir, "robots.txt"), robots);
  fs.writeFileSync(path.join(dir, "sitemap.xml"), sitemap);
}
console.log(`seo: robots.txt + sitemap.xml · ${urls.length} رابطًا`);
