import puppeteer from "puppeteer-core";
const SITE = "https://fareedperfumes-eg.github.io/majra-platform";
const pages = [
  ["/", "الرئيسية"],
  ["/series/", "السلاسل"],
  ["/series/fm-s1-e1/", "حلقة"],
  ["/library/", "المكتبة"],
  ["/library/ports/", "مجلد سلسلة"],
  ["/read/ports-1/", "قارئ"],
  ["/read/ports-1/p/9/", "صفحة قارئ"],
  ["/curriculum/", "المنهج"],
  ["/search/", "البحث"],
  ["/glossary/", "المسرد"],
  ["/lessons/", "الدروس"],
  ["/tools/", "الأدوات"],
  ["/calculators/", "الحاسبات"],
  ["/topics/", "الموضوعات"],
  ["/exam/", "الامتحانات"],
  ["/bank/", "بنك الأسئلة"],
  ["/media/", "الوسائط"],
  ["/courses/", "الكورسات"],
];
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const out = [];
for (const [path, name] of pages) {
  const p = await br.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errs = [], bad = [];
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 160)); });
  p.on("pageerror", (e) => errs.push("pageerror: " + String(e).slice(0, 160)));
  p.on("response", (r) => { if (r.status() >= 400) bad.push(r.status() + " " + r.url().replace(SITE, "")); });
  let status = 0;
  try {
    const resp = await p.goto(SITE + path + "?cb=" + Date.now(), { waitUntil: "networkidle2", timeout: 45000 });
    status = resp.status();
  } catch (e) { errs.push("goto: " + String(e).slice(0, 100)); }
  await new Promise((r) => setTimeout(r, 900));
  const m = await p.evaluate(() => {
    const de = document.documentElement;
    const over = [];
    document.querySelectorAll("body *").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > de.clientWidth + 2 && r.height > 0) {
        const cs = getComputedStyle(el);
        if (cs.position !== "fixed") over.push(el.tagName.toLowerCase() + "." + String(el.className).slice(0, 45) + " w=" + Math.round(r.width) + " right=" + Math.round(r.right));
      }
    });
    const tables = [...document.querySelectorAll("table")].map((t) => Math.round(t.scrollWidth));
    return { sw: de.scrollWidth, cw: de.clientWidth, over: over.slice(0, 5), overCount: over.length, tables };
  });
  out.push({ name, path, status, sw: m.sw, cw: m.cw, overflow: m.sw - m.cw, overCount: m.overCount, over: m.over, tables: m.tables, errs: errs.slice(0, 4), bad: bad.slice(0, 6) });
  await p.close();
}
await br.close();
console.log(JSON.stringify(out, null, 1));
