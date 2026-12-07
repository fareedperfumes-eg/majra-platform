import puppeteer from "puppeteer-core";
const SITE = "https://fareedperfumes-eg.github.io/majra-platform";
const OUT = "/downloads/majra-batch";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const rep = {};

// ١) البحث: تنبيه المرادفات
{
  const p = await br.newPage();
  await p.setViewport({ width: 1440, height: 1100, deviceScaleFactor: 1 });
  const bad = [];
  p.on("response", (r) => { if (r.status() >= 400) bad.push(r.status() + " " + r.url()); });
  await p.goto(SITE + "/search/", { waitUntil: "networkidle2" });
  await p.waitForSelector("#q", { timeout: 15000 });
  await new Promise((r) => setTimeout(r, 2500));
  await p.type("#q", "التعقيم", { delay: 30 });
  await new Promise((r) => setTimeout(r, 800));
  await p.screenshot({ path: `${OUT}/search-synonym-1440.png` });
  const t = await p.evaluate(() => document.body.innerText);
  const at = t.indexOf("جرّب كذا كمان");
  rep.synonym = { bad: bad.slice(0, 3), notice: at > 0 ? t.slice(at, at + 120).replace(/\n+/g, " | ") : "NOT FOUND" };
  await p.close();
}

// ٢) المنهج: وحدة مفتوحة وعليها الحلقة
{
  const p = await br.newPage();
  await p.setViewport({ width: 1440, height: 1100, deviceScaleFactor: 1 });
  const bad = [];
  p.on("response", (r) => { if (r.status() >= 400) bad.push(r.status() + " " + r.url()); });
  await p.goto(SITE + "/curriculum/", { waitUntil: "networkidle2" });
  await p.evaluate(() => {
    for (const d of document.querySelectorAll("details")) {
      if (d.textContent && d.textContent.includes("معالجة مياه الشرب والصرف الصحي")) d.open = true;
    }
  });
  await new Promise((r) => setTimeout(r, 600));
  await p.evaluate(() => {
    const el = document.getElementById("u-08-01");
    if (el) el.scrollIntoView({ block: "center" });
  });
  await new Promise((r) => setTimeout(r, 600));
  await p.screenshot({ path: `${OUT}/curriculum-unit-episode-1440.png` });
  const t = await p.evaluate(() => document.body.innerText);
  const at = t.indexOf("مصادر المياه وجودتها");
  rep.unit = { bad: bad.slice(0, 3), around: at > 0 ? t.slice(at - 80, at + 200).replace(/\n+/g, " | ") : "NOT FOUND" };
  await p.close();
}
await br.close();
console.log(JSON.stringify(rep, null, 1));
