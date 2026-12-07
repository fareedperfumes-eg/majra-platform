import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({executablePath:"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage"]});
const p = await b.newPage();
await p.setViewport({width:1280,height:1000,deviceScaleFactor:2});
await p.goto("http://127.0.0.1:8899/majra-platform/series/",{waitUntil:"networkidle0"});
await new Promise(r=>setTimeout(r,1200));
await p.evaluate(()=>{
  const els=[...document.querySelectorAll("*")].filter(e=>e.children.length===0 && e.textContent.includes("هندسة تحلية المياه"));
  if(els[0]) els[0].scrollIntoView({block:"center"});
});
await new Promise(r=>setTimeout(r,800));
await p.screenshot({path:"/downloads/ds-series.png"});
await b.close();
console.log("ok");
