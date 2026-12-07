import puppeteer from "puppeteer-core";
const U=process.env.PU;
const b=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-dev-shm-usage"]});
const p=await b.newPage();
await p.setViewport({width:390,height:844,deviceScaleFactor:1});
await p.goto(U,{waitUntil:"networkidle2",timeout:60000});
await new Promise(r=>setTimeout(r,2500));
const f=p.frames().find(x=>x!==p.mainFrame());
const info=await f.evaluate(()=>{
  const h=document.querySelector('h1');
  const cs=h?getComputedStyle(h):null;
  const r=h?h.getBoundingClientRect():null;
  return {text:h?h.innerText:null,color:cs?cs.color:null,fs:cs?cs.fontSize:null,box:r?{t:r.top,l:r.left,w:r.width,h:r.height}:null};
});
console.log(JSON.stringify(info));
await b.close();
