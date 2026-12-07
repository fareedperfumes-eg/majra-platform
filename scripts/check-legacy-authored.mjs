import puppeteer from "puppeteer-core";
const S = "https://fareedperfumes-eg.github.io/majra-platform";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const out = {};
const go = async (url, name, shot) => {
  const p = await br.newPage(); await p.setViewport({ width: 1280, height: 1000 });
  const bad = []; p.on("response", r => { if (r.status() >= 400) bad.push(r.status() + " " + r.url()); });
  await p.goto(url, { waitUntil: "networkidle2" }); await new Promise(r => setTimeout(r, 1500));
  const t = await p.evaluate(() => document.body.innerText.replace(/\s+/g, " ").trim());
  out[name] = { len: t.length, head: t.slice(0, 260), bad };
  if (shot) await p.screenshot({ path: shot, fullPage: false });
  await p.close();
};
await go(`${S}/legacy/topic.html?topic=auth-01-01`, "topic", "/downloads/majra-batch/legacy-topic-1280.png");
await go(`${S}/legacy/tracks.html`, "tracks", "/downloads/majra-batch/legacy-tracks-1280.png");
await go(`${S}/legacy/track.html?track=water-science`, "track", "/downloads/majra-batch/legacy-track-ws-1280.png");
await go(`${S}/legacy/index.html`, "home", null);
await br.close();
console.log(JSON.stringify(out, null, 1));
