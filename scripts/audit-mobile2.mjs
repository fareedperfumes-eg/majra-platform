import puppeteer from "puppeteer-core";
const SITE = "https://fareedperfumes-eg.github.io/majra-platform";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const res = [];
async function probe(path, label, act) {
  const p = await br.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errs = [], bad = [];
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 140)); });
  p.on("pageerror", (e) => errs.push("pageerror: " + String(e).slice(0, 140)));
  p.on("response", (r) => { if (r.status() >= 400) bad.push(r.status() + " " + r.url().replace(SITE, "")); });
  let status = 0;
  try { const r = await p.goto(SITE + path + "?cb=" + Date.now(), { waitUntil: "networkidle2", timeout: 45000 }); status = r.status(); }
  catch (e) { errs.push("goto: " + String(e).slice(0, 90)); }
  await new Promise((r) => setTimeout(r, 800));
  let extra = null;
  if (act) extra = await act(p).catch((e) => "act-error: " + String(e).slice(0, 80));
  if (typeof extra === "string" && extra.startsWith("/")) {
    try { const r2 = await p.goto(SITE + extra + "?cb=" + Date.now(), { waitUntil: "networkidle2", timeout: 45000 }); status = status + "->" + r2.status(); }
    catch (e) { errs.push("goto2: " + String(e).slice(0, 90)); }
    await new Promise((r) => setTimeout(r, 700));
  }
  const m = await p.evaluate(() => {
    const de = document.documentElement;
    const over = [];
    document.querySelectorAll("body *").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > de.clientWidth + 2 && r.height > 0 && getComputedStyle(el).position !== "fixed")
        over.push(el.tagName.toLowerCase() + " w=" + Math.round(r.width) + " right=" + Math.round(r.right) + " " + String(el.className).slice(0, 40));
    });
    return { sw: de.scrollWidth, cw: de.clientWidth, overCount: over.length, over: over.slice(0, 4) };
  });
  res.push({ label, path, status, overflow: m.sw - m.cw, overCount: m.overCount, over: m.over, errs: errs.slice(0, 3), bad: bad.slice(0, 5), extra });
  await p.close();
}
const idx = [["/about/", "من نحن"], ["/ask/", "اسأل المهندس"], ["/tracks/", "المسارات"], ["/lectures/", "المحاضرات"],
  ["/projects/", "المشروعات"], ["/references/", "المراجع"], ["/shelf/", "الرف"], ["/cards/", "الكروت"], ["/sims/", "المحاكيات"],
  ["/lab3d/", "ثلاثية الأبعاد"], ["/tools/", "الأدوات"]];
for (const [p, l] of idx) await probe(p, l, async (pg) => {
  const href = await pg.evaluate((base) => {
    const a = [...document.querySelectorAll("a[href]")].map((x) => x.getAttribute("href"))
      .filter((h) => h && h.includes(base) && h.replace(/\/$/, "").split("/").length > base.replace(/\/$/, "").split("/").length);
    return a[0] || null;
  }, p);
  return href;
});
// صفحات محتوى محددة
await probe("/lesson/manning-equation/", "درس مانينج");
await probe("/lessons/manning-equation/", "درس (مسار lessons)");
await probe("/read/vol-wte-1/p/40/", "قارئ مياه الشرب ص٤٠");
await probe("/read/vol-floods-1/p/1/", "قارئ سيول ص١");
await probe("/series/wd-s1-e11/", "حلقة wd-11");
await probe("/courses/", "الكورسات", async (pg) => {
  const href = await pg.evaluate(() => {
    const a = [...document.querySelectorAll("a[href]")].map((x) => x.getAttribute("href")).filter((h) => h && /\/courses\/[^/]+/.test(h));
    return a[0] || null;
  });
  return href;
});
// البحث: رقم مقابل كلمة
await probe("/search/", "بحث برقم", async (pg) => {
  await pg.waitForSelector("#q", { timeout: 15000 });
  await new Promise((r) => setTimeout(r, 1500));
  await pg.type("#q", "150", { delay: 30 });
  await new Promise((r) => setTimeout(r, 1800));
  return (await pg.evaluate(() => document.body.innerText)).replace(/\n+/g, " | ").slice(-700);
});
await probe("/search/", "بحث بكلمة", async (pg) => {
  await pg.waitForSelector("#q", { timeout: 15000 });
  await new Promise((r) => setTimeout(r, 1500));
  await pg.type("#q", "التصريف", { delay: 30 });
  await new Promise((r) => setTimeout(r, 1800));
  return (await pg.evaluate(() => document.body.innerText)).replace(/\n+/g, " | ").slice(-500);
});
// صورة صفحة القارئ: هل بتحمّل فعلاً
await probe("/read/ports-1/p/9/", "قارئ صورة", async (pg) => {
  await new Promise((r) => setTimeout(r, 1200));
  return pg.evaluate(() => {
    const im = [...document.querySelectorAll("img")].map((i) => ({ src: i.currentSrc.split("/").slice(-2).join("/"), w: i.naturalWidth, h: i.naturalHeight }));
    return im.slice(0, 3);
  });
});
await br.close();
console.log(JSON.stringify(res, null, 1));
