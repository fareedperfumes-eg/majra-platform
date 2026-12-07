#!/usr/bin/env node
/**
 * scripts/check-links.mjs — بوابة الروابط الداخلية للموقع كله.
 * بيمشي على كل صفحة HTML في out/، ويجمع كل href/src داخلي، ويتأكد إن لكل واحد
 * ملف فعلي في out/ (يعني 200 على GitHub Pages). أي هدف ناقص = فشل، مع قائمة بكل
 * صفحة فيها اللينك المكسور.
 *
 * الاستخدام: node scripts/check-links.mjs [--json]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "out");
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "/majra-platform";

if (!fs.existsSync(OUT)) {
  console.error("مفيش out/ — ابنِ الموقع الأول (npm run build).");
  process.exit(1);
}

function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc);
    else if (e.name.endsWith(".html")) acc.push(p);
  }
  return acc;
}

/** مسار داخلي → ملف في out/، أو null لو مش داخلي. */
function resolveTarget(href) {
  let u = href.split("#")[0].split("?")[0];
  if (!u) return { internal: false };
  if (/^(mailto:|tel:|sms:|https?:|javascript:|data:|\/\/)/i.test(u)) return { internal: false };
  if (!u.startsWith("/")) return { internal: false }; // نسبي مش مستخدم عندنا
  if (u.startsWith(BASE + "/") || u === BASE) u = u.slice(BASE.length) || "/";
  const clean = decodeURIComponent(u);
  const rel = clean.replace(/^\//, "");
  const candidates = [];
  if (!rel) candidates.push(path.join(OUT, "index.html"));
  else if (clean.endsWith("/")) candidates.push(path.join(OUT, rel, "index.html"));
  else {
    candidates.push(path.join(OUT, rel));
    candidates.push(path.join(OUT, rel + ".html"));
    candidates.push(path.join(OUT, rel, "index.html"));
  }
  return { internal: true, candidates, path: clean };
}

const pages = walk(OUT);
const missing = new Map(); // target -> Set(pages)
let checked = 0;
const targets = new Set();

for (const page of pages) {
  const html = fs.readFileSync(page, "utf8");
  const urls = new Set();
  for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) urls.add(m[1]);
  for (const href of urls) {
    const r = resolveTarget(href);
    if (!r.internal) continue;
    checked++;
    targets.add(r.path);
    if (!r.candidates.some((c) => fs.existsSync(c))) {
      const pageUrl = "/" + path.relative(OUT, page).replace(/index\.html$/, "");
      if (!missing.has(r.path)) missing.set(r.path, new Set());
      missing.get(r.path).add(pageUrl);
    }
  }
}

const broken = [...missing.entries()].sort((a, b) => b[1].size - a[1].size);
if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ pages: pages.length, checked, unique: targets.size, broken: broken.map(([t, s]) => ({ target: t, pages: [...s].slice(0, 5), count: s.size })) }, null, 1));
} else {
  console.log(`صفحات مفحوصة: ${pages.length} · لينكات داخلية: ${checked} · أهداف مختلفة: ${targets.size}`);
  if (!broken.length) {
    console.log("✓ كل لينك داخلي في الموقع بيرجع 200.");
  } else {
    console.log(`✗ أهداف مكسورة: ${broken.length}`);
    for (const [t, s] of broken.slice(0, 40)) console.log(`  ${t}  ←  ${s.size} صفحة (مثال: ${[...s][0]})`);
  }
}
process.exit(broken.length ? 1 : 0);
