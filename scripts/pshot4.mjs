import puppeteer from "puppeteer-core";
const U=process.env.PU;
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
const p=await b.newPage();
await p.setViewport({width:390,height:900,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.goto(U,{waitUntil:"networkidle2",timeout:60000});
await new Promise(r=>setTimeout(r,3000));
for(const y of [2600,5400,7400]){
  await p.evaluate((yy)=>window.scrollTo(0,yy),y);
  await new Promise(r=>setTimeout(r,900));
  await p.screenshot({path:`/downloads/majra-audit/v${y}.png`});
}
console.log("done");
await b.close();
