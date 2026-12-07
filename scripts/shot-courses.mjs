import puppeteer from "puppeteer-core";
const SITE = "https://fareedperfumes-eg.github.io/majra-platform";
const OUT = "/downloads/majra-courses";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const shots = [
  ["courses-1440", `${SITE}/courses/`, 1440, 900],
  ["courses-390", `${SITE}/courses/`, 390, 844],
  ["course-professional-1440", `${SITE}/courses/professional/`, 1440, 900],
  ["course-professional-390", `${SITE}/courses/professional/`, 390, 844],
  ["ask-1440", `${SITE}/ask/`, 1440, 1000],
  ["ask-390", `${SITE}/ask/`, 390, 844],
];
const report = {};
for (const [name, url, w, h] of shots) {
  const p = await br.newPage();
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  const bad = [];
  p.on("response", (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  await p.goto(url, { waitUntil: "networkidle2" });
  await new Promise((r) => setTimeout(r, 1200));
  await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
  const info = await p.evaluate(() => {
    const h1 = document.querySelector("h1")?.textContent?.trim() ?? "";
    const nav = document.querySelector('nav[aria-label="أقسام المنصة"]');
    const links = nav ? nav.querySelectorAll("a").length : 0;
    const badges = nav ? [...nav.querySelectorAll("span")].filter((s) => s.textContent.trim() === "٢").length : 0;
    const cards = document.querySelectorAll("main li.card").length;
    const mail = document.querySelector('a[href^="mailto:"]')?.getAttribute("href") ?? "";
    const text = (document.querySelector("main")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 260);
    return { h1, links, badges, cards, mail, text };
  });
  report[name] = { ...info, bad };
  await p.close();
}
// قايمة جانبية مفتوحة على الموبايل
const p = await br.newPage();
await p.setViewport({ width: 390, height: 844 });
await p.goto(`${SITE}/courses/`, { waitUntil: "networkidle2" });
await p.click('button[aria-controls="mobile-nav"]');
await new Promise((r) => setTimeout(r, 500));
await p.screenshot({ path: `${OUT}/sidenav-390.png` });
report["sidenav-390"] = await p.evaluate(() => {
  const nav = document.querySelector("#mobile-nav nav");
  return { links: nav ? nav.querySelectorAll("a").length : 0, badges: nav ? [...nav.querySelectorAll("span")].filter((s) => s.textContent.trim() === "٢").length : 0 };
});
await p.close();
await br.close();
console.log(JSON.stringify(report, null, 1));
