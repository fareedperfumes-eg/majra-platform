import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({executablePath:"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage"]});
const p = await b.newPage();
await p.setViewport({width:1280,height:1000,deviceScaleFactor:2});
await p.goto("http://127.0.0.1:8899/majra-platform/series/gw-s1-e1/",{waitUntil:"networkidle0"});
await new Promise(r=>setTimeout(r,1500));
await p.screenshot({path:"/downloads/gw-ep1.png"});
const p2 = await b.newPage();
await p2.setViewport({width:1280,height:1000,deviceScaleFactor:2});
await p2.goto("http://127.0.0.1:8899/majra-platform/series/",{waitUntil:"networkidle0"});
await new Promise(r=>setTimeout(r,1200));
await p2.evaluate(()=>{
  const els=[...document.querySelectorAll("*")].filter(e=>e.children.length===0 && e.textContent.includes("المياه الجوفية من الصفر"));
  if(els[0]) els[0].scrollIntoView({block:"center"});
});
await new Promise(r=>setTimeout(r,800));
await p2.screenshot({path:"/downloads/gw-series.png"});
await b.close(); console.log("shots ok");
