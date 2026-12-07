import puppeteer from "puppeteer-core";
const B = "https://fareedperfumes-eg.github.io/majra-platform";
const hubs = ["/series/", "/tools/", "/legacy/", "/sims/", "/lab3d/"];
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });

// اجمع روابط داخلية من المراكز
const links = new Set();
for (const h of hubs) {
  const p = await br.newPage();
  try {
    await p.goto(B + h, { waitUntil: "domcontentloaded", timeout: 45000 });
    await new Promise((r) => setTimeout(r, 1200));
    const found = await p.evaluate(() => [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")));
    for (const f of found) {
      if (!f || f.startsWith("http") || f.startsWith("#") || f.startsWith("mailto")) continue;
      const clean = f.replace("/majra-platform", "").split("#")[0];
      if (clean && clean !== "/" && !clean.startsWith("/_next")) links.add(clean.endsWith("/") ? clean : clean + "/");
    }
  } catch (e) {
    links.add("__hub_error__" + h);
  }
  await p.close();
}

const list = [...links].filter((l) => !l.startsWith("__")).slice(0, 45);
const bad = [];
for (const r of list) {
  const p = await br.newPage();
  const fails = [];
  p.on("response", (x) => { if (x.status() >= 400) fails.push(x.status() + " " + x.url().split("/majra-platform")[1]); });
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true });
  try {
    await p.goto(B + r, { waitUntil: "domcontentloaded", timeout: 45000 });
    await new Promise((x) => setTimeout(x, 900));
    const m = await p.evaluate(() => {
      const vw = window.innerWidth;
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
        .slice(0, 2)
        .map((el) => el.tagName + ":" + (el.textContent || "").trim().slice(0, 14));
      return { over: document.documentElement.scrollWidth - vw, wide };
    });
    if (m.over > 1 || m.wide.length || fails.length) bad.push({ r, ...m, fails: fails.slice(0, 2) });
  } catch (e) {
    bad.push({ r, err: String(e).slice(0, 50) });
  }
  await p.close();
}
await br.close();
console.log(JSON.stringify({ hubs: hubs.length, discovered: links.size, checked: list.length, bad }, null, 1));
