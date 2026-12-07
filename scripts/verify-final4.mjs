import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";
const B = "https://fareedperfumes-eg.github.io/majra-platform";
const OUT = "/downloads/majra-final4";
mkdirSync(OUT, { recursive: true });
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const fails = [];
const page = async (url, w = 1440, h = 1000) => {
  const p = await br.newPage();
  p.on("response", (r) => { if (r.status() >= 400) fails.push(r.status() + " " + r.url()); });
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 2 });
  await p.goto(B + url, { waitUntil: "domcontentloaded", timeout: 60000 });
  return p;
};
const out = {};

// lectures
const lec = await page("/lectures/");
await lec.waitForSelector("ul.divide-y li");
await new Promise((r) => setTimeout(r, 900));
out.lectures = await lec.evaluate(() => ({
  header: document.body.innerText.match(/([٠-٩]+)\s*محاضرة نصية/)?.[1],
  chips: [...document.querySelectorAll("button.chip")].map((b) => b.innerText.replace(/\n/g, " ")),
  rows: document.querySelectorAll("ul.divide-y li").length,
}));
await lec.screenshot({ path: OUT + "/lectures-fixed.png", clip: { x: 0, y: 0, width: 1440, height: 700 } });

// projects
const pr = await page("/projects/");
await pr.waitForSelector("ul.divide-y li");
out.projects = await pr.evaluate(() => {
  const t = [...document.querySelectorAll("ul.divide-y li p.text-\\[11px\\]")].map((x) => x.innerText.trim());
  const counts = {};
  t.forEach((x) => (counts[x] = (counts[x] ?? 0) + 1));
  return { rows: t.length, maxRepeat: Math.max(...Object.values(counts)), sample: t.slice(0, 4) };
});
await pr.screenshot({ path: OUT + "/projects-fixed.png", clip: { x: 0, y: 0, width: 1440, height: 700 } });

// bank
const bk = await page("/bank/");
await bk.waitForSelector("ol li");
await new Promise((r) => setTimeout(r, 900));
out.bank = await bk.evaluate(() => ({
  firstTopic: document.querySelector("ol li")?.innerText.split("\n")[1],
  header: document.body.innerText.match(/([٠-٩]+)\s*سؤالًا/)?.[1],
}));
await bk.screenshot({ path: OUT + "/bank-fixed.png", clip: { x: 0, y: 0, width: 1440, height: 700 } });

// cards
const cd = await page("/cards/");
await cd.waitForSelector("select#ct", { timeout: 30000 });
await new Promise((r) => setTimeout(r, 1200));
out.cards = await cd.evaluate(() => ({
  header: document.body.innerText.match(/([٠-٩]+)\s*بطاقة على/)?.[1],
  deck: document.body.innerText.match(/([٠-٩]+)\s*بطاقة في المجموعة/)?.[1],
  front: document.querySelector(".card p.whitespace-pre-wrap")?.innerText.slice(0, 60),
}));
await cd.screenshot({ path: OUT + "/cards.png", clip: { x: 0, y: 0, width: 1440, height: 800 } });

// shelf
const sh = await page("/shelf/");
await sh.waitForSelector("section.card");
out.shelf = await sh.evaluate(() => ({
  header: document.body.innerText.match(/([٠-٩]+)\s*عنوانًا على/)?.[1],
  sections: document.querySelectorAll("section.card").length,
}));
await sh.screenshot({ path: OUT + "/shelf.png", clip: { x: 0, y: 0, width: 1440, height: 800 } });

await br.close();
console.log(JSON.stringify({ ...out, fails: fails.length, failList: fails.slice(0, 5) }, null, 1));
