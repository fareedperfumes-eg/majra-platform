import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";
const B="https://fareedperfumes-eg.github.io/majra-platform";
const OUT="/downloads/majra-final3"; mkdirSync(OUT,{recursive:true});
const fails=[];
const br=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage","--force-color-profile=srgb"]});
const p=await br.newPage();
await p.setViewport({width:1440,height:900,deviceScaleFactor:2});
p.on("response",r=>{if(r.status()>=400)fails.push(r.status()+" "+r.url());});
p.on("requestfailed",r=>fails.push("FAILED "+r.url()));
const go=async(u)=>{await p.goto(u,{waitUntil:"networkidle0"});await p.evaluate(()=>document.fonts.ready);await new Promise(r=>setTimeout(r,500));};
await go(B+"/");
const f=await p.evaluate(()=>{const h=document.querySelector("h1");return {family:getComputedStyle(h).fontFamily,loaded:document.fonts.check("700 24px Cairo"),icon:document.querySelector('link[rel="icon"]')?.getAttribute("href")};});
console.log("font/icon:",JSON.stringify(f));
await p.screenshot({path:OUT+"/01-home-1440.png"});
await p.screenshot({path:OUT+"/02-header-1440.png",clip:{x:0,y:0,width:1440,height:180}});
await go(B+"/tracks/"); await p.screenshot({path:OUT+"/03-tracks.png"});
await go(B+"/curriculum/"); await p.screenshot({path:OUT+"/04-curriculum.png"});
await go(B+"/library/"); await p.screenshot({path:OUT+"/05-library.png"});
await go(B+"/calculators/");
for (const [s,v] of [["#manning-b","4"],["#manning-z","2"],["#manning-y","1.5"],["#manning-n","0.022"],["#manning-S","0.0012"]]) {
  await p.$eval(s,(el,val)=>{const set=Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype,"value").set;set.call(el,val);el.dispatchEvent(new Event("input",{bubbles:true}));},v);
}
await new Promise(r=>setTimeout(r,600));
await p.screenshot({path:OUT+"/06-calculators.png"});
await go(B+"/lesson/manning-equation/"); await p.screenshot({path:OUT+"/07-lesson.png"});
await go(B+"/about/"); await p.screenshot({path:OUT+"/11-about.png"});
await go(B+"/tracks/"); await p.screenshot({path:OUT+"/12-tracks-dam.png"});
await go(B+"/glossary/"); await p.screenshot({path:OUT+"/14-glossary.png"});
const m=await br.newPage(); await m.setViewport({width:390,height:844,deviceScaleFactor:2,isMobile:true});
await m.goto(B+"/",{waitUntil:"networkidle0"}); await m.evaluate(()=>document.fonts.ready); await new Promise(r=>setTimeout(r,500));
await m.screenshot({path:OUT+"/08-mobile-390.png"});
await m.screenshot({path:OUT+"/09-mobile-header-390.png",clip:{x:0,y:0,width:390,height:120}});
await m.goto(B+"/about/",{waitUntil:"networkidle0"}); await new Promise(r=>setTimeout(r,600)); await m.screenshot({path:OUT+"/13-mobile-about.png"});
// الأيقونة عند 32 بكسل
const i=await br.newPage(); await i.setViewport({width:200,height:120,deviceScaleFactor:4});
await i.setContent(`<body style="margin:0;background:#F1F6F8;display:flex;gap:16px;align-items:center;padding:12px">
<img src="${B}/icon-192.png" width="32" height="32"><img src="${B}/icon-192.png" width="16" height="16"><img src="${B}/icon.svg" width="64" height="64"></body>`);
await new Promise(r=>setTimeout(r,800));
await i.screenshot({path:OUT+"/10-icon-32-16-64.png",clip:{x:0,y:0,width:200,height:120}});
await br.close();
console.log("FAILURES:",fails.length); fails.forEach(x=>console.log("  ",x));
