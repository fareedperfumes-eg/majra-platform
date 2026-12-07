import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";

const B = "https://fareedperfumes-eg.github.io/majra-platform";
const OUT = "/downloads/majra-search";
mkdirSync(OUT, { recursive: true });

const br = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--force-color-profile=srgb"],
});
const fails = [];
const watch = (p) => p.on("response", (r) => { if (r.status() >= 400) fails.push(r.status() + " " + r.url()); });

// 1) header 1440 — one line?
const p = await br.newPage();
watch(p);
await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
await p.goto(B + "/", { waitUntil: "networkidle0" });
await p.evaluate(() => document.fonts.ready);
await new Promise((r) => setTimeout(r, 700));
await p.screenshot({ path: OUT + "/header-1440.png", clip: { x: 0, y: 0, width: 1440, height: 190 } });
const navInfo = await p.evaluate(() => {
  const nav = document.querySelector("header nav") || document.querySelector("nav");
  const links = [...nav.querySelectorAll(":scope > a, :scope > details")];
  const ys = links.map((a) => Math.round(a.getBoundingClientRect().top));
  return { count: links.length, tops: [...new Set(ys)], labels: links.map((a) => a.textContent.trim().slice(0, 22)), navH: Math.round(nav.getBoundingClientRect().height) };
});
// open المزيد
await p.click("header details > summary");
await new Promise((r) => setTimeout(r, 350));
await p.screenshot({ path: OUT + "/header-1440-more-open.png", clip: { x: 0, y: 0, width: 1440, height: 330 } });

// 2) header 390
const m = await br.newPage();
watch(m);
await m.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true });
await m.goto(B + "/", { waitUntil: "networkidle0" });
await new Promise((r) => setTimeout(r, 600));
await m.screenshot({ path: OUT + "/header-390.png", clip: { x: 0, y: 0, width: 390, height: 150 } });
await m.click("header button[aria-controls='mobile-nav']");
await new Promise((r) => setTimeout(r, 400));
await m.screenshot({ path: OUT + "/menu-390.png", clip: { x: 0, y: 0, width: 390, height: 844 } });
const mobileLabels = await m.evaluate(() => [...document.querySelectorAll("#mobile-nav a")].map((a) => a.textContent.replace(/\s+/g, " ").trim()));

// 2b) header 1024 — intermediate width
const t = await br.newPage();
watch(t);
await t.setViewport({ width: 1024, height: 800, deviceScaleFactor: 2 });
await t.goto(B + "/", { waitUntil: "networkidle0" });
await new Promise((r) => setTimeout(r, 500));
await t.screenshot({ path: OUT + "/header-1024.png", clip: { x: 0, y: 0, width: 1024, height: 150 } });

// 3) search page with a real query
const s = await br.newPage();
watch(s);
await s.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 });
await s.goto(B + "/search/", { waitUntil: "networkidle0" });
await s.type("#q", "مانينج");
await new Promise((r) => setTimeout(r, 700));
const res = await s.evaluate(() => ({
  count: document.querySelectorAll("ul > li").length,
  line: [...document.querySelectorAll("p")].map((x) => x.textContent.trim()).find((t) => t.includes("نتيجة")),
  first: document.querySelector("ul > li a")?.textContent?.trim().slice(0, 60),
}));
await s.screenshot({ path: OUT + "/search-manning-1440.png", clip: { x: 0, y: 0, width: 1440, height: 900 } });
await s.evaluate(() => { const i = document.querySelector("#q"); i.value = ""; });
await s.type("#q", "scada");
await new Promise((r) => setTimeout(r, 600));
const res2 = await s.evaluate(() => ({
  count: document.querySelectorAll("ul > li").length,
  line: [...document.querySelectorAll("p")].map((x) => x.textContent.trim()).find((t) => t.includes("نتيجة")),
}));
await s.screenshot({ path: OUT + "/search-scada-1440.png", clip: { x: 0, y: 0, width: 1440, height: 900 } });

// 4) references page
const r2 = await br.newPage();
watch(r2);
await r2.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 });
await r2.goto(B + "/references/", { waitUntil: "networkidle0" });
await new Promise((r) => setTimeout(r, 500));
const refInfo = await r2.evaluate(() => ({ rows: document.querySelectorAll("tbody tr").length }));
await r2.screenshot({ path: OUT + "/references-1440.png", clip: { x: 0, y: 0, width: 1440, height: 900 } });

await br.close();
console.log(JSON.stringify({ mobileLabels, navInfo, searchManning: res, searchScada: res2, refInfo, fails: fails.length, failList: fails.slice(0, 10) }, null, 1));
