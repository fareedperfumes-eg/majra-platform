import puppeteer from "puppeteer-core";
const U=process.env.PU;
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true,hasTouch:true});
await p.goto(U,{waitUntil:"networkidle2",timeout:60000});
await new Promise(r=>setTimeout(r,3000));
const frames=p.frames().filter(f=>f!==p.mainFrame());
for(const f of frames){
  const info=await f.evaluate(()=>({len:document.body.innerText.length,h:document.documentElement.scrollHeight,sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,heads:[...document.querySelectorAll('h1,h2,h3')].map(h=>h.innerText).slice(0,20)})).catch(e=>({err:String(e).slice(0,80)}));
  console.log(JSON.stringify(info).slice(0,900));
}
const el=await p.$('iframe');
if(el){ const box=await el.boundingBox(); console.log("iframe box",JSON.stringify(box)); await el.screenshot({path:"/downloads/majra-audit/file390.png"}); }
await b.close();
