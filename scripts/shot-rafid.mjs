import puppeteer from "puppeteer-core";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-dev-shm-usage"] });
const res = {};
for (const [name, path, w, h] of [["old-path-landing-1280", "/rafid/code/", 1280, 720], ["old-path-landing-390", "/rafid/code/", 390, 720]]) {
  const p = await br.newPage();
  await p.setViewport({ width: w, height: h });
  await p.goto(`https://fareedperfumes-eg.github.io${path}`, { waitUntil: "networkidle2" }).catch(() => {});
  await new Promise((r) => setTimeout(r, 1500));
  res[name] = { final_url: p.url(), title: await p.title() };
  await p.screenshot({ path: `/downloads/majra-rafid/${name}.png` });
  await p.close();
}
await br.close();
console.log(JSON.stringify(res, null, 1));
