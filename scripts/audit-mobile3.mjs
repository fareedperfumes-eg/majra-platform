import puppeteer from "puppeteer-core";
const SITE = "https://fareedperfumes-eg.github.io/majra-platform";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const res = [];
async function measure(p) {
  return p.evaluate(() => {
    const de = document.documentElement;
    const over = [];
    document.querySelectorAll("body *").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > de.clientWidth + 2 && r.height > 0 && getComputedStyle(el).position !== "fixed")
        over.push(el.tagName.toLowerCase() + " w=" + Math.round(r.width) + " right=" + Math.round(r.right));
    });
    return { overflow: de.scrollWidth - de.clientWidth, overCount: over.length, over: over.slice(0, 3) };
  });
}
async function visit(path, label, act) {
  const p = await br.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errs = [], bad = [];
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 120)); });
  p.on("pageerror", (e) => errs.push("pageerror: " + String(e).slice(0, 120)));
  p.on("response", (r) => { if (r.status() >= 400) bad.push(r.status() + " " + r.url().replace(SITE, "")); });
  let status = 0;
  try { const r = await p.goto(SITE + path + "?cb=" + Date.now(), { waitUntil: "networkidle2", timeout: 45000 }); status = r.status(); }
  catch (e) { errs.push("goto: " + String(e).slice(0, 80)); }
  await new Promise((r) => setTimeout(r, 700));
  let extra = null;
  if (act) extra = await act(p).catch((e) => "act-error: " + String(e).slice(0, 80));
  const m = await measure(p);
  res.push({ label, path, status, ...m, errs: errs.slice(0, 3), bad: bad.slice(0, 4), extra });
  await p.close();
}
// تفاصيل: نستخرج أول رابط داخلي حقيقي مختلف عن الصفحة
async function firstDetail(indexPath, re) {
  return async (pg) => {
    const href = await pg.evaluate((rx) => {
      const r = new RegExp(rx);
      const base = location.origin + "/majra-platform";
      const a = [...document.querySelectorAll("a[href]")].map((x) => x.href).filter((h) => h.startsWith(base) && r.test(h.replace(base, "")));
      return a[0] ? a[0].replace(location.origin, "") : null;
    }, re);
    if (!href) return "no-detail-link";
    await pg.goto(location0 + href + "?cb=" + Date.now(), { waitUntil: "networkidle2", timeout: 45000 }).catch(() => {});
    return href;
  };
}
const location0 = SITE;
for (const [p, l, rx] of [["/sims/", "محاكي", "^/sims/[^/]+/?$"], ["/lab3d/", "ثلاثية", "^/lab3d/[^/]+/?$"],
  ["/tools/", "أداة", "^/tools/[^/]+/?$"], ["/courses/", "كورس", "^/courses/[^/]+/?$"],
  ["/topics/", "موضوع", "^/topic/[^/]+/?$"], ["/shelf/", "الرف", "^/shelf/"], ["/cards/", "كروت", "^/cards/"],
  ["/ask/", "اسأل", "^/ask/"]]) await visit(p, l, await firstDetail(p, rx));
// قارئ بمعرّفات صحيحة
await visit("/read/wte-1/p/40/", "قارئ مياه الشرب ص٤٠");
await visit("/read/floods-1/p/1/", "قارئ سيول ص١");
await visit("/read/wte-0/", "قارئ المجلد المجمع", async (pg) => (await pg.evaluate(() => location.pathname)));
// البحث: رقم مقابل كلمة، مع استخراج منطقة النتائج
const searchTest = (q) => async (pg) => {
  await pg.waitForSelector("#q", { timeout: 15000 });
  await new Promise((r) => setTimeout(r, 1500));
  await pg.type("#q", q, { delay: 30 });
  await new Promise((r) => setTimeout(r, 2200));
  return pg.evaluate(() => {
    const main = document.querySelector("main") || document.body;
    const t = main.innerText.replace(/\n+/g, " | ");
    return t.slice(0, 900);
  });
};
await visit("/search/", "بحث رقم 150", searchTest("150"));
await visit("/search/", "بحث رقم ١٥٠", searchTest("١٥٠"));
await visit("/search/", "بحث كلمة التصريف", searchTest("التصريف"));
await br.close();
console.log(JSON.stringify(res, null, 1));
