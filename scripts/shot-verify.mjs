import puppeteer from "puppeteer-core";
const S="https://fareedperfumes-eg.github.io/majra-platform";
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
const out={};
for(const [n,p] of [["ports8-p5","/read/ports-8/p/5/"],["floods1-p12","/read/floods-1/p/12/"],["library-ports","/library/ports/"]]){
  const pg=await b.newPage(); await pg.setViewport({width:390,height:900,deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const bad=[]; pg.on("response",r=>{if(r.status()>=400)bad.push(r.status()+" "+r.url().slice(-40));});
  await pg.goto(S+p+"?cb="+Date.now(),{waitUntil:"networkidle2",timeout:45000});
  await new Promise(r=>setTimeout(r,1200));
  const m=await pg.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth}));
  await pg.screenshot({path:`/downloads/majra-audit/live-${n}.png`});
  out[n]={overflow:m.sw-m.cw,bad};
  await pg.close();
}
await b.close(); console.log(JSON.stringify(out));
