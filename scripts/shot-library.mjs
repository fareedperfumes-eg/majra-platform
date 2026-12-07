import puppeteer from "puppeteer-core";
const S = "https://fareedperfumes-eg.github.io/majra-platform";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const bad = {};
for (const [n, w, h] of [["library-1440", 1440, 1500], ["library-390", 390, 1600]]) {
  const p = await br.newPage(); await p.setViewport({ width: w, height: h });
  const b = []; p.on("response", r => { if (r.status() >= 400) b.push(r.status() + " " + r.url()); });
  await p.goto(`${S}/library/`, { waitUntil: "networkidle2" }); await new Promise(r => setTimeout(r, 1200));
  await p.screenshot({ path: `/downloads/majra-batch/${n}.png` }); bad[n] = b; await p.close();
}
await br.close(); console.log(JSON.stringify(bad));
