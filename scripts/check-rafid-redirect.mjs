import puppeteer from "puppeteer-core";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-dev-shm-usage"] });
const out = {};
for (const path of ["/rafid/", "/rafid/code/", "/rafid/data/bank-index.js", "/rafid/anything/deep/"]) {
  const p = await br.newPage();
  await p.setViewport({ width: 1200, height: 800 });
  const bad = [];
  p.on("response", (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  await p.goto(`https://fareedperfumes-eg.github.io${path}`, { waitUntil: "domcontentloaded" }).catch((e) => { bad.push("goto " + e.message); });
  await new Promise((r) => setTimeout(r, 2500));
  const url = p.url();
  const title = await p.title().catch(() => "");
  const h1 = await p.evaluate(() => document.querySelector("h1")?.textContent?.trim() ?? "").catch(() => "");
  out[path] = { url, title, h1, bad };
  await p.close();
}
await br.close();
console.log(JSON.stringify(out, null, 1));
