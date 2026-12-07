/**
 * مسحة الموبايل: جرد عيوب العرض على عرض الموبايل، بلا أي تصليح.
 * الاستخدام:
 *   node scripts/audit-mobile-full.mjs --list /tmp/list.json --out /tmp/report.json [--widths 360,390] [--budget 90] [--shots /tmp/shots]
 * list.json = ["/search/", "/read/floods-2/", ...]
 * المخرجات: مصفوفة سجلات، كل سجل = صفحة × عرض.
 */
import fs from "node:fs";
import puppeteer from "puppeteer-core";

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : dflt;
};
const SITE = "https://fareedperfumes-eg.github.io/majra-platform";
const LIST = arg("list", "/tmp/list.json");
const OUT = arg("out", "/tmp/report.json");
const WIDTHS = arg("widths", "360,390").split(",").map(Number);
const BUDGET = Number(arg("budget", "600")) * 1000;
const SHOTS = arg("shots", "");

const paths = JSON.parse(fs.readFileSync(LIST, "utf8"));
const br = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const started = Date.now();
const rows = [];
let done = 0;

for (const path of paths) {
  if (Date.now() - started > BUDGET) {
    console.error(`توقف على الميزانية بعد ${done} صفحة`);
    break;
  }
  for (const width of WIDTHS) {
    if (Date.now() - started > BUDGET) break;
    const p = await br.newPage();
    const errs = [], bad = [];
    p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 140)); });
    p.on("pageerror", (e) => errs.push("pageerror: " + String(e).slice(0, 140)));
    p.on("response", (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url().replace(SITE, "").slice(0, 90)}`); });
    let status = 0;
    try {
      await p.setViewport({ width, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
      const res = await p.goto(SITE + path, { waitUntil: "domcontentloaded", timeout: 25000 });
      status = res ? res.status() : 0;
      await new Promise((r) => setTimeout(r, 350));
      const data = await p.evaluate(() => {
        const vw = window.innerWidth;
        const doc = document.documentElement;
        const overflowX = Math.max(doc.scrollWidth, document.body.scrollWidth) - vw;
        // عناصر بتطلع برّه الشاشة
        const over = [];
        for (const el of document.querySelectorAll("body *")) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          const right = r.right + window.scrollX;
          const left = r.left + window.scrollX;
          if (right > vw + 2 || left < -2) {
            const st = getComputedStyle(el);
            if (st.position === "fixed" || st.overflow === "hidden" || st.overflowX === "hidden") continue;
            over.push({
              tag: el.tagName.toLowerCase(),
              cls: String(el.className || "").slice(0, 60),
              w: Math.round(r.width),
              right: Math.round(right),
              left: Math.round(left),
              text: (el.textContent || "").trim().slice(0, 40),
            });
            if (over.length >= 8) break;
          }
        }
        // جداول مقصوصة
        const tables = [];
        for (const t of document.querySelectorAll("table")) {
          const wrap = t.parentElement;
          const tw = t.scrollWidth, cw = wrap ? wrap.clientWidth : vw;
          if (tw > cw + 2) tables.push({ tableW: Math.round(tw), wrapW: Math.round(cw), cols: t.querySelectorAll("thead th").length });
        }
        // خط أصغر من ١٤px في نص مقروء
        const small = [];
        let smallCount = 0;
        for (const el of document.querySelectorAll("p, li, td, dd, figcaption")) {
          if (!el.textContent || el.textContent.trim().length < 8) continue;
          const fs = parseFloat(getComputedStyle(el).fontSize);
          if (fs && fs < 14) {
            smallCount++;
            if (small.length < 5) small.push({ fs: Math.round(fs * 10) / 10, text: el.textContent.trim().slice(0, 40) });
          }
        }
        // أهداف لمس صغيرة
        const tap = [];
        let tapCount = 0;
        for (const el of document.querySelectorAll("a, button, select, input[type=checkbox]")) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          if (r.width < 32 || r.height < 32) {
            tapCount++;
            if (tap.length < 5) tap.push({ tag: el.tagName.toLowerCase(), w: Math.round(r.width), h: Math.round(r.height), text: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30) });
          }
        }
        // صور مش محمّلة
        const imgs = [];
        for (const im of document.querySelectorAll("img")) {
          if (!im.complete || im.naturalWidth === 0) imgs.push((im.getAttribute("src") || "").slice(0, 90));
        }
        return {
          sw: doc.scrollWidth, cw: vw, overflowX,
          over, tables, small, smallCount, tap, tapCount, imgs: imgs.slice(0, 6), imgCount: imgs.length,
        };
      });
      if (SHOTS && (data.overflowX > 0 || data.tables.length || data.imgCount)) {
        const name = path.replace(/[^\w-]+/g, "_").replace(/^_|_$/g, "") || "root";
        await p.screenshot({ path: `${SHOTS}/${name}@${width}.png`, fullPage: false }).catch(() => {});
      }
      rows.push({ path, width, status, ...data, errs: errs.slice(0, 3), bad: bad.slice(0, 3) });
    } catch (e) {
      rows.push({ path, width, status, error: String(e).slice(0, 120) });
    }
    await p.close().catch(() => {});
    done++;
  }
}

await br.close();
fs.writeFileSync(OUT, JSON.stringify(rows, null, 1));
const bad = rows.filter((r) => r.overflowX > 0 || (r.tables && r.tables.length) || r.imgCount || r.status >= 400 || r.error);
console.log(`صفحات: ${rows.length} · فيها مشكلة: ${bad.length}`);
for (const r of bad) {
  console.log(`${r.path} @${r.width} http=${r.status} overflowX=${r.overflowX ?? "-"} tables=${(r.tables || []).length} imgs=${r.imgCount ?? "-"} small=${r.smallCount ?? "-"} tap=${r.tapCount ?? "-"}`);
}
