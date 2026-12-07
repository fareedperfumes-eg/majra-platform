import puppeteer from "puppeteer-core";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await br.newPage();
const errs = [], bad = [];
p.on("pageerror", e => errs.push("PAGEERROR " + e.message));
p.on("console", m => { if (m.type() === "error") errs.push("CONSOLE " + m.text()); });
p.on("requestfailed", r => errs.push("REQFAIL " + r.url()));
p.on("response", r => { if (r.status() >= 400) bad.push(r.status() + " " + r.url()); });
await p.goto("https://fareedperfumes-eg.github.io/majra-platform/legacy/topic.html?topic=auth-01-01", { waitUntil: "networkidle2" });
await new Promise(r => setTimeout(r, 1200));
const info = await p.evaluate(() => ({
  topics: (window.TOPICS || []).length,
  hasAuth: (window.TOPICS || []).filter(t => String(t.id).startsWith("auth-")).length,
  tracks: (window.TRACKS || []).length,
  registered: !!window.__AUTHORED_REGISTERED,
  text: document.body.innerText.replace(/\s+/g, " ").slice(0, 200),
}));
console.log(JSON.stringify({ info, errs: errs.slice(0, 6), bad: bad.slice(0, 6) }, null, 1));
await br.close();
