import puppeteer from "puppeteer-core";
const br=await puppeteer.launch({executablePath:"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox"]});
const p=await br.newPage(); await p.setViewport({width:1440,height:1200});
await p.goto("https://fareedperfumes-eg.github.io/majra-platform/series/wt-s1-e1/",{waitUntil:"networkidle2"});
const r=await p.evaluate(()=>{
  const secs=[...document.querySelectorAll("main section")];
  return secs.slice(0,4).map(s=>({txt:s.innerText.slice(0,80).replace(/\n/g," | "),h:s.getBoundingClientRect().height,imgs:[...s.querySelectorAll("img")].map(i=>({src:i.getAttribute("src"),w:i.naturalWidth}))}));
});
console.log(JSON.stringify(r,null,1)); await br.close();
