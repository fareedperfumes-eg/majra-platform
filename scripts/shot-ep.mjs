import puppeteer from "puppeteer-core";
const SITE="https://fareedperfumes-eg.github.io/majra-platform";
const OUT="/downloads/majra-batch";
const br=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
const shots=[["series-wt-s1-e1-1440","/series/wt-s1-e1/",1440,2200],["series-wt-s1-e1-390","/series/wt-s1-e1/",390,2400]];
const rep={};
for(const [n,p,w,h] of shots){
  const pg=await br.newPage(); await pg.setViewport({width:w,height:h,deviceScaleFactor:1});
  const bad=[]; pg.on("response",r=>{if(r.status()>=400)bad.push(r.status()+" "+r.url())});
  await pg.goto(SITE+p,{waitUntil:"networkidle2"}); await new Promise(r=>setTimeout(r,1200));
  await pg.screenshot({path:`${OUT}/${n}.png`,fullPage:false});
  const txt=await pg.evaluate(()=>document.body.innerText);
  rep[n]={bad,hasUnits:txt.includes("الوحدات اللي الحلقة بتخدمها"),hasNums:/\d/.test(txt),chars:txt.length};
  await pg.close();
}
await br.close(); console.log(JSON.stringify(rep,null,1));
