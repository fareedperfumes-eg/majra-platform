import puppeteer from "puppeteer-core";
const br = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await br.newPage(); await p.setViewport({width:390,height:844});
const bad=[]; p.on("response",r=>{if(r.status()>=400)bad.push(r.status()+" "+r.url())});
await p.goto("https://fareedperfumes-eg.github.io/majra-platform/series/oc-s1-e4/",{waitUntil:"networkidle2"});
await new Promise(r=>setTimeout(r,1200));
await p.screenshot({path:"/downloads/majra-series2/oc-e4-390.png"});
console.log(JSON.stringify({h1: await p.evaluate(()=>document.querySelector("h1")?.textContent?.trim()), bad}));
await br.close();
