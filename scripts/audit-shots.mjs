import puppeteer from "puppeteer-core";
const S="https://fareedperfumes-eg.github.io/majra-platform";
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
for(const [n,p] of [["lesson-mobile","/lesson/manning-equation/"],["reader-mobile","/read/floods-1/p/12/"],["series-mobile","/series/"]]){
  const pg=await b.newPage(); await pg.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await pg.goto(S+p+"?cb="+Date.now(),{waitUntil:"networkidle2",timeout:45000});
  await new Promise(r=>setTimeout(r,1200));
  await pg.screenshot({path:`/downloads/majra-audit/${n}.png`,fullPage:false});
  await pg.close();
}
await b.close(); console.log("ok");
