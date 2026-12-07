import puppeteer from "puppeteer-core";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
for (const [n,w,h] of [["pp-e3-1440",1440,900],["pp-e3-390",390,844]]) {
  const p = await br.newPage(); await p.setViewport({width:w,height:h});
  const bad=[]; p.on("response",r=>{if(r.status()>=400)bad.push(r.status()+" "+r.url())});
  await p.goto("https://fareedperfumes-eg.github.io/majra-platform/series/pp-s1-e3/",{waitUntil:"networkidle2"});
  await new Promise(r=>setTimeout(r,1200));
  await p.screenshot({path:`/downloads/majra-series2/${n}.png`});
  console.log(n, JSON.stringify({h1: await p.evaluate(()=>document.querySelector("h1")?.textContent?.trim().slice(0,60)), bad}));
  await p.close();
}
await br.close();
