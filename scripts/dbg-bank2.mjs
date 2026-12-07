import puppeteer from "puppeteer-core";
const B = "https://fareedperfumes-eg.github.io/majra-platform";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const p = await br.newPage();
p.on("pageerror", (e) => console.log("pageerror:", String(e).slice(0, 300)));
await p.setViewport({ width: 1440, height: 1000 });
await p.goto(B + "/bank/", { waitUntil: "domcontentloaded", timeout: 60000 });
for (const ms of [3000, 3000, 4000]) {
  await new Promise((r) => setTimeout(r, ms));
  const s = await p.evaluate(() => ({
    li: document.querySelectorAll("ol li").length,
    hasInput: !!document.querySelector("#bq"),
    warn: [...document.querySelectorAll("p")].map((x) => x.textContent).filter((t) => t.includes("تعذّر")).join(" "),
  }));
  console.log(JSON.stringify(s));
}
await br.close();
