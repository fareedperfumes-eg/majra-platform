import puppeteer from "puppeteer-core";
const B = "https://fareedperfumes-eg.github.io/majra-platform";
const routes = [
  "/", "/tracks/", "/curriculum/", "/library/", "/calculators/", "/lessons/",
  "/lesson/manning-equation/", "/about/", "/glossary/", "/exam/", "/topics/",
  "/topic/cl-seepage/", "/lectures/", "/projects/", "/bank/", "/cards/", "/shelf/",
  "/media/", "/search/", "/references/", "/sims/", "/series/", "/lab3d/", "/tools/",
  "/sims/darcy-weisbach/", "/tools/dashboard/", "/tools/search/",
];
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const rows = [];
for (const r of routes) {
  const p = await br.newPage();
  const fails = [];
  p.on("response", (x) => { if (x.status() >= 400) fails.push(x.status() + " " + x.url().split("/majra-platform")[1]); });
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true });
  let err = "";
  try {
    await p.goto(B + r, { waitUntil: "domcontentloaded", timeout: 45000 });
    await new Promise((x) => setTimeout(x, 1400));
    const m = await p.evaluate(() => {
      const vw = window.innerWidth;
      const over = document.documentElement.scrollWidth - vw;
      const scrollable = (el) => {
        let n = el.parentElement;
        while (n && n !== document.body) {
          const st = getComputedStyle(n);
          if (/auto|scroll/.test(st.overflowX) && n.scrollWidth > n.clientWidth) return true;
          n = n.parentElement;
        }
        return false;
      };
      const wide = [...document.querySelectorAll("a,button,input,select,textarea")]
        .filter((el) => {
          const b = el.getBoundingClientRect();
          if (!b.width || getComputedStyle(el).position === "fixed") return false;
          if (b.right <= vw + 2 && b.left >= -2) return false;
          return !scrollable(el);
        })
        .slice(0, 3)
        .map((el) => el.tagName + ":" + (el.textContent || "").trim().slice(0, 18));
      return { over, wide, h: document.body.scrollHeight };
    });
    rows.push({ r, ...m, fails: fails.length, err });
  } catch (e) {
    rows.push({ r, err: String(e).slice(0, 60), fails: fails.length });
  }
  await p.close();
}
await br.close();
const bad = rows.filter((x) => x.err || x.over > 1 || (x.wide && x.wide.length) || x.fails);
console.log(JSON.stringify({ checked: rows.length, bad, all: rows.map((x) => ({ r: x.r, over: x.over, fails: x.fails })) }, null, 1));
