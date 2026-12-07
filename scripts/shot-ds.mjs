import puppeteer from "puppeteer-core";
const SITE="https://fareedperfumes-eg.github.io/majra-platform";
const OUT="/downloads/majra-batch";
const br=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
const shots=[["series-index-1440","/series/",1440,1800],["series-ds-s1-e1-1440","/series/ds-s1-e1/",1440,2000],["search-1440","/search/",1440,1100]];
const rep={};
for(const [n,p,w,h] of shots){
  const pg=await br.newPage(); await pg.setViewport({width:w,height:h,deviceScaleFactor:1});
  const bad=[]; pg.on("response",r=>{if(r.status()>=400)bad.push(r.status()+" "+r.url())});
  await pg.goto(SITE+p,{waitUntil:"networkidle2"}); await new Promise(r=>setTimeout(r,1200));
  await pg.screenshot({path:`${OUT}/${n}.png`});
  const t=await pg.evaluate(()=>document.body.innerText);
  rep[n]={bad:bad.slice(0,4),head:t.slice(0,260).replace(/\n+/g," | ")};
  await pg.close();
}
await br.close(); console.log(JSON.stringify(rep,null,1));
