// qa-panels.js — حبر جوّه كل لوحة (card) في كل مشهد.
// usage: node qa-panels.js <ep> [--json out.json]
const puppeteer=require('puppeteer-core'), fs=require('fs'), path=require('path');
const V=__dirname;
const ep=process.argv[2];
const htmlPath=path.join(V,'videos',ep+'.html');
const H=fs.readFileSync(htmlPath,'utf8');
const blocks=H.split(/\{caption:/).slice(1);
const panels=blocks.map(function(b){
  const out=[]; const rx=/card\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/g; let m;
  while((m=rx.exec(b))) out.push([+m[1],+m[2],+m[3],+m[4]]);
  return out;
});
(async()=>{
  const br=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']});
  const p=await br.newPage(); await p.setViewport({width:1920,height:1080});
  await p.goto('file://'+htmlPath,{waitUntil:'networkidle0'});
  const res=await p.evaluate(async function(panels){
    await document.fonts.ready;
    const cv=document.querySelector('canvas'), ctx=cv.getContext('2d');
    const W=cv.width,Hh=cv.height;
    const out=[];
    for(let i=0;i<SCENES.length;i++){
      const d=SCENES[i].dur||10;
      window.renderFrame(i,d*0.5);
      const img=ctx.getImageData(0,0,W,Hh).data;
      const rects=(panels[i]&&panels[i].length)?panels[i]:[[80,232,1760,604]];
      const list=[];
      for(const r of rects){
        const x0=Math.max(0,Math.round(r[0]))+6, y0=Math.max(0,Math.round(r[1]))+6;
        const x1=Math.min(W,Math.round(r[0]+r[2]))-6, y1=Math.min(Hh,Math.round(r[1]+r[3]))-6;
        const counts={};
        for(let y=y0;y<y1;y+=4) for(let x=x0;x<x1;x+=4){
          const o=(y*W+x)*4; const k=img[o]+','+img[o+1]+','+img[o+2];
          counts[k]=(counts[k]||0)+1;
        }
        let bg=null,bn=-1; for(const k in counts) if(counts[k]>bn){bn=counts[k];bg=k;}
        const bc=bg.split(',').map(Number);
        let n=0,ink=0;
        for(let y=y0;y<y1;y+=2) for(let x=x0;x<x1;x+=2){
          const o=(y*W+x)*4; n++;
          if(Math.abs(img[o]-bc[0])+Math.abs(img[o+1]-bc[1])+Math.abs(img[o+2]-bc[2])>90) ink++;
        }
        list.push({rect:r,ink:+(n?100*ink/n:0).toFixed(2)});
      }
      out.push({scene:i+1,panels:list});
    }
    return out;
  },panels);
  await br.close();
  console.log(JSON.stringify(res));
})();
