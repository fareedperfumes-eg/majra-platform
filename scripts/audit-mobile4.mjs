import puppeteer from "puppeteer-core";
const SITE = "https://fareedperfumes-eg.github.io/majra-platform";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const out = {};
async function page(path) {
  const p = await br.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const bad = [], errs = [];
  p.on("response", (r) => { if (r.status() >= 400) bad.push(r.status() + " " + r.url().replace(SITE, "")); });
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 120)));
  const r = await p.goto(SITE + path + "?cb=" + Date.now(), { waitUntil: "networkidle2", timeout: 45000 });
  await new Promise((x) => setTimeout(x, 900));
  return { p, status: r.status(), bad, errs };
}
// ١) البحث: رقم مقابل كلمة
for (const [q, key] of [["150", "num150"], ["١٥٠", "num150ar"], ["التصريف", "word"]]) {
  const { p } = await page("/search/");
  await p.waitForSelector("#q", { timeout: 15000 });
  await new Promise((r) => setTimeout(r, 1800));
  await p.type("#q", q, { delay: 30 });
  await new Promise((r) => setTimeout(r, 2500));
  out[key] = await p.evaluate(() => {
    const main = document.querySelector("main") || document.body;
    const t = main.innerText.replace(/\n+/g, " | ");
    const links = [...main.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")).slice(0, 6);
    const digits = (t.match(/الأرقام/g) || []).length;
    return { len: t.length, tail: t.slice(-700), digitsMention: digits, links };
  });
  await p.close();
}
// ٢) صفحات تفاصيل بمسار واحد صحيح
const details = [];
for (const idx of ["/sims/", "/lab3d/", "/tools/", "/courses/", "/topics/"]) {
  const { p } = await page(idx);
  const href = await p.evaluate(() => {
    const a = [...document.querySelectorAll("a[href]")].map((x) => x.getAttribute("href"))
      .filter((h) => h && h.startsWith("/majra-platform/") && !h.includes("#"));
    return a.find((h) => h.replace(/\/$/, "").split("/").length > 3) || null;
  });
  await p.close();
  if (!href) { details.push({ idx, href: null }); continue; }
  const path = href.replace("/majra-platform", "");
  const d = await page(path);
  const m = await d.p.evaluate(() => {
    const de = document.documentElement;
    return { overflow: de.scrollWidth - de.clientWidth, title: document.title.slice(0, 60) };
  });
  details.push({ idx, href: path, status: d.status, ...m, bad: d.bad.slice(0, 3), errs: d.errs.slice(0, 2) });
  await d.p.close();
}
out.details = details;
// ٣) عدّ الروابط الحيّة من صفحة السلاسل والمكتبة
for (const [path, key, rx] of [["/series/", "seriesLinks", /^\/majra-platform\/series\/[^/]+\/?$/], ["/library/", "libLinks", /^\/majra-platform\/library\/[^/]+\/?$/]]) {
  const { p } = await page(path);
  out[key] = await p.evaluate((rxs) => {
    const rx = new RegExp(rxs);
    const all = new Set([...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")).filter((h) => h && rx.test(h)));
    return { count: all.size, sample: [...all].slice(0, 4) };
  }, rx.source);
  await p.close();
}
await br.close();
console.log(JSON.stringify(out, null, 1));
