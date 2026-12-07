// قاعدة الاتجاه: في سطر عربي RTL، أول مقطع معزول LTR في الكود لازم يظهر على اليمين.
// أي سهم أو علاقة اتجاهية تتقاس بالبكسل بعد الرسم، مش تتفترض من الكود.
import puppeteer from "puppeteer-core";

const EPS = (process.env.EPS || "7,8").split(",").map(Number);
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const p = await b.newPage();
await p.setViewport({ width: 1000, height: 900 });
let bad = 0, checked = 0;
for (const ep of EPS) {
  await p.goto(`http://127.0.0.1:8899/majra-platform/series/fd-s1-e${ep}/`, { waitUntil: "networkidle0" });
  const rows = await p.evaluate(() => {
    const out = [];
    for (const pEl of document.querySelectorAll("p")) {
      const node = pEl.lastChild;
      if (!node || node.nodeType !== 3) continue;
      const t = node.textContent;
      if (!t.includes("←") || !t.includes("\u2066")) continue;
      const starts = [];
      for (let i = 0; i < t.length; i++) if (t[i] === "\u2066") starts.push(i);
      const xs = starts.map((i) => {
        const r = document.createRange();
        r.setStart(node, i);
        r.setEnd(node, Math.min(i + 6, t.length));
        return Math.round(r.getBoundingClientRect().left);
      });
      out.push({ text: t, xs });
    }
    return out;
  });
  for (const r of rows) {
    checked++;
    const ok = r.xs.length >= 2 && r.xs[0] > r.xs[1];
    if (!ok) { bad++; console.log(`e${ep} FAIL`, JSON.stringify(r)); }
    else console.log(`e${ep} ok  أول مقطع على اليمين (${r.xs.join(" / ")})`);
  }
}
console.log(`فحص ${checked} سطر · فشل ${bad}`);
await b.close();
process.exit(bad ? 1 : 0);
