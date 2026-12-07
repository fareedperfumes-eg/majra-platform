import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";
const B="https://fareedperfumes-eg.github.io/majra-platform", OUT="/downloads/majra-lectures"; mkdirSync(OUT,{recursive:true});
const br=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
const fails=[];
const mk=async(w,h)=>{const p=await br.newPage();p.on("response",r=>{if(r.status()>=400)fails.push(r.status()+" "+r.url())});await p.setViewport({width:w,height:h,deviceScaleFactor:2});return p;};
// lectures: visit a topic first so resume appears, then open lectures
const t=await mk(1440,1000);
await t.goto(B+"/topic/cl-seepage/",{waitUntil:"networkidle0"});
await new Promise(r=>setTimeout(r,400));
const p=await mk(1440,1000);
await p.goto(B+"/lectures/",{waitUntil:"networkidle0"}); await new Promise(r=>setTimeout(r,700));
const li=await p.evaluate(()=>({rows:document.querySelectorAll("ul.divide-y li").length, chips:document.querySelectorAll("button.chip").length, resume:document.body.innerText.includes("أكمل من حيث توقفت"), resumeTitle:document.body.innerText.includes("فواقد التسرب")}));
await p.screenshot({path:OUT+"/lectures-1440.png",clip:{x:0,y:0,width:1440,height:1000}});
// filter click
await p.evaluate(()=>{[...document.querySelectorAll("button.chip")].find(b=>b.textContent.includes("التحلية"))?.click();});
await new Promise(r=>setTimeout(r,400));
const filtered=await p.evaluate(()=>document.querySelectorAll("ul.divide-y li").length);
// projects
const q=await mk(1440,1000);
await q.goto(B+"/projects/",{waitUntil:"networkidle0"}); await new Promise(r=>setTimeout(r,500));
const pr=await q.evaluate(()=>({rows:document.querySelectorAll("ul.divide-y li").length, firstHref:document.querySelector("ul.divide-y li a")?.getAttribute("href")}));
await q.screenshot({path:OUT+"/projects-1440.png",clip:{x:0,y:0,width:1440,height:1000}});
// anchor lands
await q.goto(B+"/topic/cl-seepage/#level-3",{waitUntil:"networkidle0"}); await new Promise(r=>setTimeout(r,600));
const anchor=await q.evaluate(()=>{const el=document.getElementById("level-3");return {exists:!!el, y:el?Math.round(el.getBoundingClientRect().top):null};});
await q.screenshot({path:OUT+"/topic-level3-anchor.png",clip:{x:0,y:0,width:1440,height:700}});
await br.close(); console.log(JSON.stringify({li,filtered,pr,anchor,fails:fails.length,failList:fails.slice(0,6)}));
