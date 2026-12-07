import puppeteer from "puppeteer-core";

const base = process.argv[2] || "http://127.0.0.1:4182/majra-platform";
const shots = [
  { path: "/series/", name: "series-index", widths: [1440, 390], full: true },
  { path: "/series/fm-s1-e1/", name: "ep1", widths: [1440, 390], full: true },
  { path: "/series/fm-s1-e8/", name: "ep8", widths: [1440], full: true },
  { path: "/legacy/episode.html?ep=fm-s1-e1", name: "legacy-ep1", widths: [1440], full: true },
];

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--force-color-profile=srgb", "--font-render-hinting=none"],
});

const errors = [];
for (const shot of shots) {
  for (const w of shot.widths) {
    const page = await browser.newPage();
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
    });
    page.on("pageerror", (e) => errors.push(`pageerror ${e.message}`));
    await page.setViewport({ width: w, height: w > 800 ? 1000 : 844, deviceScaleFactor: 1 });
    await page.goto(base + shot.path, { waitUntil: "networkidle2", timeout: 45000 });
    await new Promise((r) => setTimeout(r, 700));
    const file = `/downloads/series-${shot.name}-${w}.png`;
    await page.screenshot({ path: file, fullPage: !!shot.full });
    const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 260));
    console.log(`${w}px ${shot.path} -> ${file}\n   ${text}`);
    await page.close();
  }
}
await browser.close();
console.log(errors.length ? "أخطاء الشبكة:\n" + [...new Set(errors)].join("\n") : "صفر أخطاء شبكة");
