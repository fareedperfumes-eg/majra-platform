import puppeteer from "puppeteer-core";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const out = {};
for (const id of ["sv-levels", "cl-seepage"]) {
  const p = await br.newPage();
  const bad = [];
  p.on("response", (r) => { if (r.status() >= 400) bad.push(r.status() + " " + r.url().split("/majra-platform")[1]); });
  await p.setViewport({ width: 1440, height: 900 });
  await p.goto("https://fareedperfumes-eg.github.io/majra-platform/legacy/topic.html?topic=" + id, { waitUntil: "networkidle2" });
  await new Promise((r) => setTimeout(r, 1500));
  const note = await p.evaluate(() => {
    const n = document.querySelector("[data-topic-missing]");
    return n ? n.innerText.trim().slice(0, 100) : null;
  });
  out[id] = { bad, note };
  await p.close();
}
await br.close();
console.log(JSON.stringify(out, null, 1));
