import puppeteer from "puppeteer-core";
const SITE = "https://fareedperfumes-eg.github.io/majra-platform";
const OUT = "/downloads/majra-batch";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const rep = {};
async function shot(name, path, w, h, act) {
  const p = await br.newPage();
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  const bad = [];
  p.on("response", (r) => { if (r.status() >= 400) bad.push(r.status() + " " + r.url()); });
  await p.goto(SITE + path, { waitUntil: "networkidle2" });
  if (act) await act(p);
  await new Promise((r) => setTimeout(r, 900));
  await p.screenshot({ path: `${OUT}/${name}.png` });
  const t = await p.evaluate(() => document.body.innerText);
  const at = t.indexOf("نتيجة");
  rep[name] = { bad: bad.slice(0, 3), snippet: t.slice(at > 0 ? at - 60 : 0, at > 0 ? at + 190 : 240).replace(/\n+/g, " | ") };
  await p.close();
}
await shot("search-akara-1440", "/search/", 1440, 1200, async (p) => {
  await p.waitForSelector("#q", { timeout: 15000 });
  await new Promise((r) => setTimeout(r, 2500));
  await p.type("#q", "العكارة", { delay: 30 });
  await new Promise((r) => setTimeout(r, 800));
});
await shot("library-drinking-water-1440", "/library/drinking-water/", 1440, 1500);
await br.close();
console.log(JSON.stringify(rep, null, 1));
