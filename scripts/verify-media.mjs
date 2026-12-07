import puppeteer from "puppeteer-core";
const B="https://fareedperfumes-eg.github.io/majra-platform";
const br=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
const fails=[];
const p=await br.newPage(); p.on("response",r=>{if(r.status()>=400)fails.push(r.status()+" "+r.url())});
await p.setViewport({width:1440,height:1000,deviceScaleFactor:2});
await p.goto(B+"/media/",{waitUntil:"domcontentloaded"}); await new Promise(r=>setTimeout(r,2500));
const info=await p.evaluate(()=>({videos:document.querySelectorAll("video").length, imgs:document.querySelectorAll("img").length,
  loaded:[...document.querySelectorAll("img")].filter(i=>i.naturalWidth>0).length,
  vids:[...document.querySelectorAll("video")].filter(v=>v.readyState>0).length,
  header:document.body.innerText.match(/([٠-٩]+)\s*فيديو/)?.[1]}));
await p.screenshot({path:"/downloads/majra-final4/media.png",clip:{x:0,y:0,width:1440,height:900}});
const c=await br.newPage();
await c.goto(B+"/cards/",{waitUntil:"domcontentloaded"}); await new Promise(r=>setTimeout(r,2500));
const cards=await c.evaluate(()=>({chips:[...document.querySelectorAll("button.chip")].map(b=>b.innerText.replace(/\n/g," ")),
  header:document.body.innerText.match(/([٠-٩]+)\s*بطاقة على/)?.[1]}));
await c.screenshot({path:"/downloads/majra-final4/cards-fixed.png",clip:{x:0,y:0,width:1440,height:760}});
await br.close();
console.log(JSON.stringify({info,cards,fails:fails.length,failList:fails.slice(0,5)},null,1));
