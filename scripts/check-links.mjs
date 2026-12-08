#!/usr/bin/env node
/**
 * scripts/check-links.mjs — بوابة الروابط الداخلية للموقع كله.
 * أربع فحوص في بوابة واحدة:
 *   ١) html   — كل href/src داخل صفحات out/**.html
 *   ٢) data   — كل لينك داخلي متخزّن جوه ملفات بيانات out/**\/*.json (search.json وأي فهرس)
 *   ٣) css    — كل url(...) جوه ملفات out/**\/*.css (نسبي أو مطلق)
 *   ٤) sitemap— كل <loc> في out/sitemap.xml
 * أي هدف ناقص = فشل (exit 1)، والتقرير بيعدّ المكسور لكل نوع على حدة.
 *
 * الاستخدام: node scripts/check-links.mjs [--json]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "out");
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "/majra-platform";

if (!fs.existsSync(OUT)) notMeasured("check-links", "مفيش out/ — مفيش بناء تتقاس لينكاته (شغّل npm run build)");

function walk(dir, ext, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, ext, acc);
    else if (e.name.endsWith(ext)) acc.push(p);
  }
  return acc;
}

const OUTSIDE = /^(mailto:|tel:|sms:|https?:|javascript:|about:|data:|blob:|file:|#|\/\/)/i;

// ملفات ميديا: بتتحقق بالوجود في out/، مش كمسار صفحة.
const MEDIA = /\.(mp4|webm|ogg|m4a|mp3|wav|vtt|srt|m3u8)$/i;
const isMedia = (u) => MEDIA.test(u.split("#")[0].split("?")[0]);

// الدومين بتاعنا: الـURL الكامل لنفس الموقع بيتحسب لينك داخلي، مش خارجي.
const OWN_HOST = "fareedperfumes-eg.github.io";
const TOP_LEVEL = new Set(fs.readdirSync(OUT));
const PATH_CHARS = /^[A-Za-z0-9._~\-/%]+$/;

/** مسار داخلي → ملفات مرشحة في out/، أو {internal:false}، أو {skipped:true}. */
function resolveTarget(u, fromFile) {
  let s = u.split("#")[0].split("?")[0].trim();
  if (!s) return { internal: false };
  // URL كامل على دومين الموقع → نحوّله لمسار
  if (/^https?:/i.test(s)) {
    let parsed;
    try {
      parsed = new URL(s);
    } catch {
      return { internal: false };
    }
    if (parsed.hostname !== OWN_HOST || !(parsed.pathname === BASE || parsed.pathname.startsWith(BASE + "/"))) {
      return { internal: false };
    }
    s = parsed.pathname;
  }
  if (OUTSIDE.test(s)) return { internal: false };
  if (!s.startsWith("/")) {
    if (fromFile) {
      // في CSS بنحلّه بالنسبة لمكان الملف
      s = "/" + path.relative(OUT, path.resolve(path.dirname(fromFile), s)).split(path.sep).join("/");
    } else {
      // في البيانات: مسار من غير / بنحسبه من جذر الموقع، وبس لو أول جزء منه
      // موجود فعلًا كقسم في الموقع (وإلا يبقى نص عادي زي text/html، مش لينك).
      if (!PATH_CHARS.test(s) || !s.includes("/")) return { internal: false };
      const first = s.split("/")[0];
      if (!TOP_LEVEL.has(first)) return { skipped: true, raw: s };
      s = "/" + s;
    }
  }
  if (s === BASE || s.startsWith(BASE + "/")) s = s.slice(BASE.length) || "/";
  let clean;
  try {
    clean = decodeURIComponent(s);
  } catch {
    clean = s;
  }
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

const results = new Map(); // kind -> { checked, targets:Set, missing:Map }
function report(kind) {
  if (!results.has(kind)) results.set(kind, { checked: 0, targets: new Set(), missing: new Map() });
  return results.get(kind);
}

/** يفحص مجموعة روابط ناتجة عن ملف واحد. */
function check(kind, urls, origin, fromFile) {
  const r = report(kind);
  for (const href of new Set(urls)) {
    const t = resolveTarget(href, fromFile);
    if (t.skipped) {
      r.skipped = (r.skipped || 0) + 1;
      continue;
    }
    if (!t.internal) continue;
    r.checked++;
    r.targets.add(t.path);
    if (!t.candidates.some((c) => fs.existsSync(c))) {
      if (!r.missing.has(t.path)) r.missing.set(t.path, new Set());
      r.missing.get(t.path).add(origin);
    }
  }
}

// ١) صفحات HTML
//    أرشيف الكود out/legacy/code/ مستثنى: دي لقطات جزئية من شجرة كود قديمة،
//    بتشاور على ملفات مكانت اتنسخت أصلًا (assets/js, data, style.css) — مش صفحات موقع.
//    العدد بيتطبع في التقرير، ولو كبر يبان.
const allPages = walk(OUT, ".html");
const codePages = allPages.filter((f) => path.relative(OUT, f).split(path.sep).slice(0, 2).join("/") === "legacy/code");
const pages = allPages.filter((f) => !codePages.includes(f));
for (const page of pages) {
  const html = fs.readFileSync(page, "utf8");
  const all = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  // fromFile = الصفحة نفسها، عشان أي مسار نسبي يتحلّ بالنسبة لمكانها زي المتصفح.
  check("html", all.filter((u) => !isMedia(u)), "/" + path.relative(OUT, page).replace(/index\.html$/, ""), page);
  // ملفات الميديا: الهدف ملف في out/ مش صفحة — بنتأكد إنه موجود فعلًا.
  const media = all.filter(isMedia).filter((u) => !OUTSIDE.test(u));
  if (media.length) {
    const r = report("media");
    for (const u of new Set(media)) {
      let rel = u.split("#")[0].split("?")[0].trim();
      if (rel.startsWith(BASE + "/")) rel = rel.slice(BASE.length);
      if (!rel.startsWith("/")) rel = "/" + path.relative(OUT, path.resolve(path.dirname(page), rel)).split(path.sep).join("/");
      r.checked++;
      r.targets.add(rel);
      if (!fs.existsSync(path.join(OUT, rel.replace(/^\//, "")))) {
        if (!r.missing.has(rel)) r.missing.set(rel, new Set());
        r.missing.get(rel).add("/" + path.relative(OUT, page));
      }
    }
  }
}

// ٢) ملفات بيانات JSON — كل نص شكله مسار داخلي.
//    شجرة out/legacy/ مستثناة: دي نسخة كود وأرشيف (ملفات harness وخطوات تشغيل فيها
//    مسارات محلية زي /tmp/build/{v}/...)، مش بيانات موقع. المستثنى بيتعدّ ويتقال في التقرير.
const allJson = walk(OUT, ".json");
const legacyJson = allJson.filter((f) => path.relative(OUT, f).split(path.sep)[0] === "legacy");
const dataFiles = allJson.filter((f) => path.relative(OUT, f).split(path.sep)[0] !== "legacy");
const looksLikePath = (s) => typeof s === "string" && s.startsWith("/") && !OUTSIDE.test(s) && s.length < 400 && !/\s/.test(s);
function collectPaths(node, acc) {
  if (typeof node === "string") {
    if (looksLikePath(node)) acc.push(node);
  } else if (Array.isArray(node)) {
    for (const v of node) collectPaths(v, acc);
  } else if (node && typeof node === "object") {
    for (const v of Object.values(node)) collectPaths(v, acc);
  }
  return acc;
}
for (const f of dataFiles) {
  let data;
  try {
    data = JSON.parse(fs.readFileSync(f, "utf8"));
  } catch {
    continue; // ملف مش JSON صالح (نادر) — مش شغل البوابة
  }
  check("data", collectPaths(data, []), path.relative(OUT, f), null);
}

// ٣) ملفات CSS — url(...)
for (const f of walk(OUT, ".css")) {
  const css = fs.readFileSync(f, "utf8");
  const urls = [...css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)].map((m) => m[1].trim());
  check("css", urls, path.relative(OUT, f), f);
}

// ٤) sitemap.xml
const sitemap = path.join(OUT, "sitemap.xml");
if (fs.existsSync(sitemap)) {
  const xml = fs.readFileSync(sitemap, "utf8");
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  const paths = locs.map((u) => {
    try {
      const p = new URL(u).pathname;
      return p;
    } catch {
      return u;
    }
  });
  check("sitemap", paths, "sitemap.xml", null);
}

const summary = {};
let totalBroken = 0;
for (const [kind, r] of results) {
  const broken = [...r.missing.entries()].sort((a, b) => b[1].size - a[1].size);
  totalBroken += broken.length;
  summary[kind] = { checked: r.checked, unique: r.targets.size, broken: broken.length, items: broken };
}

if (process.argv.includes("--json")) {
  console.log(JSON.stringify({
    pages: pages.length,
    kinds: Object.fromEntries(Object.entries(summary).map(([k, v]) => [k, { checked: v.checked, unique: v.unique, broken: v.broken, items: v.items.slice(0, 60).map(([t, s]) => ({ target: t, pages: [...s].slice(0, 5), count: s.size })) }])),
  }, null, 1));
} else {
  console.log(`صفحات HTML: ${pages.length} (مستثنى أرشيف الكود out/legacy/code: ${codePages.length} صفحة)`);
  console.log(`ملفات بيانات مفحوصة: ${dataFiles.length} (مستثنى أرشيف out/legacy: ${legacyJson.length} ملف كود)`);
  for (const kind of ["html", "data", "css", "media", "sitemap"]) {
    const s = summary[kind];
    if (!s) {
      console.log(`  ${kind}: مش موجود في البناء`);
      continue;
    }
    console.log(`  ${kind}: ${s.checked} لينك · ${s.unique} هدف · ${s.broken ? "✗ " + s.broken + " مكسور" : "✓ صفر مكسور"}${s.skipped ? ` · ${s.skipped} نص اتخطى (مش مسار)` : ""}`);
    for (const [t, ps] of s.items.slice(0, 25)) console.log(`      ${t}  ←  ${ps.size} موضع (مثال: ${[...ps][0]})`);
  }
  console.log(totalBroken ? `\n✗ إجمالي الأهداف المكسورة: ${totalBroken}` : "\n✓ كل لينك داخلي في الموقع (HTML + بيانات + CSS + sitemap) بيرجع 200.");
}
process.exit(totalBroken ? 1 : 0);
