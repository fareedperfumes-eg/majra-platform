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
  await p.goto(SITE + path + "?cb=" + Date.now(), { waitUntil: "networkidle2" });
  if (act) await act(p);
  await new Promise((r) => setTimeout(r, 1200));
  await p.screenshot({ path: `${OUT}/${name}.png` });
  const t = await p.evaluate(() => document.body.innerText);
  rep[name] = { bad: bad.slice(0, 4), text: t.slice(0, 400).replace(/\n+/g, " | ") };
  await p.close();
}
// ١) صفحة الدروس: المسودات الخمسة ظاهرة «قيد التأليف» وبلا لينك
await shot("lessons-drafts-1440", "/lessons/", 1440, 1400);
// ٢) البحث عن اسم درس مسودة: لازم مفيش نتيجة بتوصل ٤٠٤
await shot("search-draft-term-1440", "/search/", 1440, 1000, async (p) => {
  await p.waitForSelector("#q", { timeout: 15000 });
  await new Promise((r) => setTimeout(r, 2500));
  await p.type("#q", "الضغط الهيدروستاتيكي", { delay: 25 });
  await new Promise((r) => setTimeout(r, 900));
});
await br.close();
console.log(JSON.stringify(rep, null, 1));
