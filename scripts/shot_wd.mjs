import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({executablePath:"/usr/bin/google-chrome",args:["--no-sandbox","--disable-dev-shm-usage"]});
const p = await b.newPage();
await p.setViewport({width:1280,height:1000,deviceScaleFactor:2});
await p.goto("http://127.0.0.1:8899/majra-platform/series/wd-s1-e1/",{waitUntil:"networkidle0"});
await new Promise(r=>setTimeout(r,1500));
await p.screenshot({path:"/downloads/wd-ep1.png"});
await new Promise(r=>setTimeout(r,1200));
await b.close(); console.log("ok");
