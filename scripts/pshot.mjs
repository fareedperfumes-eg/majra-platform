import puppeteer from "puppeteer-core";
const U = process.env.PU;
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
for(const [n,w] of [["p390",390],["p1280",1280],["p320",320]]){
  const p=await b.newPage(); await p.setViewport({width:w,height:900,deviceScaleFactor:1});
  const errs=[]; p.on("pageerror",e=>errs.push(String(e).slice(0,120)));
  await p.goto(U,{waitUntil:"networkidle2",timeout:60000});
  await new Promise(r=>setTimeout(r,2500));
  const m=await p.evaluate(()=>{const de=document.documentElement;return{sw:de.scrollWidth,cw:de.clientWidth,text:document.body.innerText.length}});
  await p.screenshot({path:`/downloads/majra-audit/${n}.png`,fullPage:true});
  console.log(n, JSON.stringify(m), "errs",errs.length);
  await p.close();
}
await b.close();
