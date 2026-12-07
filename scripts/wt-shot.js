const puppeteer = require("puppeteer-core");
(async () => {
  const b = await puppeteer.launch({executablePath:"/usr/bin/google-chrome",args:["--no-sandbox","--hide-scrollbars"]});
  for (const [name,url,w,h] of [
    ["wt-series-index","/majra-platform/series/",1440,1200],
    ["wt-ep1","/majra-platform/series/wt-s1-e1/",1440,1400],
    ["wt-ep1-mobile","/majra-platform/series/wt-s1-e1/",390,900],
  ]) {
    const p = await b.newPage();
    await p.setViewport({width:w,height:h});
    const errs=[]; p.on("pageerror",e=>errs.push(e.message.slice(0,80)));
    await p.goto("http://127.0.0.1:8899"+url,{waitUntil:"networkidle2",timeout:40000});
    await new Promise(r=>setTimeout(r,700));
    const t = await p.evaluate(()=>({h1:document.querySelector("h1")?.innerText.slice(0,60), chars:document.body.innerText.trim().length}));
    console.log(name, JSON.stringify(t), errs.length?errs:"no-errors");
    await p.screenshot({path:"/downloads/"+name+".png"});
    await p.close();
  }
  await b.close();
})();
