import puppeteer from "puppeteer-core";
const B="https://fareedperfumes-eg.github.io/majra-platform";
const br=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
const out={};
for (const [w,h,name] of [[1440,1000,"cards-1440"],[768,900,"cards-768"],[390,844,"cards-390"]]) {
  const p=await br.newPage();
  await p.setViewport({width:w,height:h,deviceScaleFactor:2});
  await p.goto(B+"/cards/",{waitUntil:"domcontentloaded"});
  await new Promise(r=>setTimeout(r,2200));
  out[name]=await p.evaluate(()=>{
    const nav=document.querySelector("aside, nav[aria-label='أقسام المنصة']");
    const main=document.querySelector("main");
    return {scrollW:document.documentElement.scrollWidth, innerW:window.innerWidth,
      sidebar: nav? Math.round(nav.getBoundingClientRect().width):0,
      mainW: main? Math.round(main.getBoundingClientRect().width):0,
      overflow: document.documentElement.scrollWidth > window.innerWidth+1};
  });
  await p.screenshot({path:`/downloads/majra-final4/${name}.png`});
}
await br.close(); console.log(JSON.stringify(out,null,1));
