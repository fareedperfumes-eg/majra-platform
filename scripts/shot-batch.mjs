import puppeteer from "puppeteer-core";
const SITE = "https://fareedperfumes-eg.github.io/majra-platform";
const OUT = "/downloads/majra-batch";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const shots = [
  ["courses-1440", "/courses/", 1440, 1400],
  ["courses-390", "/courses/", 390, 1600],
  ["course-tools-1440", "/courses/software-tools/", 1440, 1400],
  ["course-tools-390", "/courses/software-tools/", 390, 1600],
  ["course-university-1440", "/courses/university/", 1440, 1400],
  ["topics-1440", "/topics/", 1440, 900],
];
const report = {};
for (const [name, path, w, h] of shots) {
  const p = await br.newPage();
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  const bad = [];
  p.on("response", (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); });
  await p.goto(SITE + path, { waitUntil: "networkidle2" });
  await new Promise((r) => setTimeout(r, 1200));
  await p.screenshot({ path: `${OUT}/${name}.png` });
  report[name] = bad;
  await p.close();
}
await br.close();
console.log(JSON.stringify(report, null, 1));
