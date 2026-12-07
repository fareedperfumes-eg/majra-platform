#!/usr/bin/env node
/**
 * مسحة الموبايل الكاملة: بتفتح كل صفحة مبنية على عرض ٣٦٠px وبتقيس:
 *   - أخطاء الكونسول وأخطاء الـJS
 *   - تجاوز أفقي (scrollWidth > innerWidth)
 *   - صور ناقصة (img مخلص التحميل وnaturalWidth = 0)
 *   - أي نص لسه أقل من ١٤px (باستثناء KaTeX)
 *
 * الاستخدام: node scripts/mobile-sweep.mjs --base http://127.0.0.1:8099/majra-platform --out /tmp/sweep.json [--limit N]
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import puppeteer from "puppeteer-core";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "out");
const args = process.argv.slice(2);
const arg = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const PORT = Number(arg("port", "8099"));
const PREFIX = "/majra-platform";
let BASE = arg("base", "");
const OUTJSON = arg("out", "/tmp/sweep.json");
const LIMIT = Number(arg("limit", "0"));
const OFFSET = Number(arg("offset", "0"));
const CONCURRENCY = Number(arg("concurrency", "8"));

function pages() {
  const listFile = arg("list", "");
  if (listFile) {
    const arr = JSON.parse(fs.readFileSync(listFile, "utf8"));
    return (Array.isArray(arr) ? arr : arr.pages).map((x) => String(x).replace(/^\/+|\/+$/g, ""));
  }
  const list = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name === "legacy" || e.name === "_next") continue;
        walk(p);
      } else if (e.name === "index.html") {
        list.push(path.relative(OUT, dir).replaceAll(path.sep, "/") || ".");
      }
    }
  };
  walk(OUT);
  return list.sort();
}

// سيرفر ستاتيك مدمج: بيخدم out/ تحت /majra-platform
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".mp4": "video/mp4", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml" };
const server = http.createServer((req, res) => {
  let rel = decodeURIComponent(req.url.split("?")[0]);
  if (rel.startsWith(PREFIX)) rel = rel.slice(PREFIX.length);
  if (rel.endsWith("/")) rel += "index.html";
  const file = path.join(OUT, rel);
  if (!file.startsWith(OUT)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, buf) => {
    if (err) {
      fs.readFile(path.join(OUT, "404.html"), (e2, b2) => {
        if (e2) { res.writeHead(404).end("404"); return; }
        res.writeHead(404, { "content-type": MIME[".html"] }).end(b2);
      });
      return;
    }
    res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream" }).end(buf);
  });
});
await new Promise((r) => server.listen(PORT, "127.0.0.1", r));
if (!BASE) BASE = `http://127.0.0.1:${PORT}${PREFIX}`;

const all = pages();
const targets = LIMIT ? all.slice(OFFSET, OFFSET + LIMIT) : all.slice(OFFSET);
const results = [];
let idx = 0;

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

async function worker() {
  const page = await browser.newPage();
  await page.setViewport({ width: 360, height: 740, deviceScaleFactor: 1 });
  let consoleErrors = [];
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text().slice(0, 200));
  });
  page.on("pageerror", (e) => consoleErrors.push("pageerror: " + String(e).slice(0, 200)));
  while (true) {
    const i = idx++;
    if (i >= targets.length) break;
    const rel = targets[i];
    const url = `${BASE}/${rel === "." ? "" : rel + "/"}`;
    consoleErrors = [];
    let rec = { page: rel, console: 0, consoleMsg: "", overflow: 0, brokenImg: 0, smallText: 0, error: "" };
    try {
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
      await new Promise((r) => setTimeout(r, 120));
      const m = await page.evaluate(() => {
        const vw = window.innerWidth;
        const overflow = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - vw;
        const brokenImg = Array.from(document.images).filter((im) => im.complete && im.naturalWidth === 0).length;
        let smallText = 0;
        for (const el of document.querySelectorAll("body *")) {
          if (el.closest(".katex")) continue;
          if (!el.childNodes.length) continue;
          let hasText = false;
          for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim().length > 1) hasText = true;
          if (!hasText) continue;
          const fs2 = parseFloat(getComputedStyle(el).fontSize);
          if (fs2 && fs2 < 14) smallText++;
        }
        return { overflow: Math.max(0, overflow), brokenImg, smallText };
      });
      rec = { ...rec, ...m, console: consoleErrors.length, consoleMsg: (consoleErrors[0] || "").slice(0, 120) };
    } catch (e) {
      rec.error = String(e).slice(0, 160);
    }
    results.push(rec);
    if (results.length % 25 === 0) {
      try { fs.writeFileSync(OUTJSON + ".partial", JSON.stringify({ done: results.length, results })); } catch {}
    }
  }
  try { await page.close(); } catch {}
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker().catch((e) => { console.error("worker died:", String(e).slice(0, 120)); })));
await browser.close();
server.close();

const bad = results.filter((r) => r.error || r.console || r.overflow > 0 || r.brokenImg || r.smallText);
fs.writeFileSync(OUTJSON, JSON.stringify({ total: results.length, bad: bad.length, results }, null, 0));

const byType = {
  console: results.filter((r) => r.console).length,
  overflow: results.filter((r) => r.overflow > 0).length,
  brokenImg: results.filter((r) => r.brokenImg).length,
  smallText: results.filter((r) => r.smallText).length,
  loadError: results.filter((r) => r.error).length,
};
console.log(`صفحات: ${results.length} · فيها مشكلة: ${bad.length}`);
console.log(JSON.stringify(byType));
const worst = [...bad]
  .sort((a, b) => b.overflow - a.overflow || b.smallText - a.smallText)
  .slice(0, 10)
  .map((r) => ({ page: r.page, overflow: r.overflow, smallText: r.smallText, brokenImg: r.brokenImg, console: r.console, msg: r.consoleMsg }));
console.log("أسوأ ١٠:", JSON.stringify(worst));
