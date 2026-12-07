import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";
const B="https://fareedperfumes-eg.github.io/majra-platform", OUT="/downloads/majra-search"; mkdirSync(OUT,{recursive:true});
const br=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
const p=await br.newPage(); const fails=[]; p.on("response",r=>{if(r.status()>=400)fails.push(r.status()+" "+r.url())});
await p.setViewport({width:1440,height:1000,deviceScaleFactor:2});
await p.goto(B+"/tracks/",{waitUntil:"networkidle0"}); await new Promise(r=>setTimeout(r,800));
const info=await p.evaluate(()=>{const cards=[...document.querySelectorAll("article")];const first=cards[0];
 const inp=first?.querySelector("input[id^='gate-']");
 return {cards:cards.length, locked:document.querySelectorAll("div[class*='bg-surface-2/60']").length, hasInput:!!inp};});
// submit a request on the first track
await p.type("article input[id^='gate-']","محتاج المسار لشغل الموقع");
await p.evaluate(()=>{[...document.querySelectorAll("button")].find(b=>b.textContent.includes("اطلب فتح التخصص"))?.click();});
await new Promise(r=>setTimeout(r,500));
const after=await p.evaluate(()=>document.body.innerText.includes("طلبك معلّق"));
await p.evaluate(()=>window.scrollTo(0,520));
await new Promise(r=>setTimeout(r,300));
await p.screenshot({path:OUT+"/tracks-gate-1440.png",clip:{x:0,y:0,width:1440,height:900}});
await br.close(); console.log(JSON.stringify({...info,pendingAfterSubmit:after,fails:fails.length}));
