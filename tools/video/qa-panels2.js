// qa-panels2.js — قياس امتلاء اللوحة: حبر + مدى + شبكة إشغال + أكبر فراغ.
// usage: node qa-panels2.js <ep> [<ep>...]
const puppeteer=require('puppeteer-core'), fs=require('fs'), path=require('path');
const V=__dirname;
const eps=process.argv.slice(2).filter(a=>!a.startsWith('--'));
const DEF=[80,232,1760,604];
function rectsOf(H){
  const blocks=H.split(/\{caption:/).slice(1);
  return blocks.map(function(b){
    const out=[]; const rx=/card\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/g; let m;
    while((m=rx.exec(b))) out.push([+m[1],+m[2],+m[3],+m[4]]);
    return out.length?out:[DEF];
  });
}
(async()=>{
  const br=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']});
  const p=await br.newPage(); await p.setViewport({width:1920,height:1080});
  const out={};
  for(const ep of eps){
    const htmlPath=path.join(V,'videos',ep+'.html');
    if(!fs.existsSync(htmlPath)){ out[ep]={error:'no html'}; continue; }
    const panels=rectsOf(fs.readFileSync(htmlPath,'utf8'));
    await p.goto('file://'+htmlPath,{waitUntil:'networkidle0'});
    const res=await p.evaluate(async function(panels){
      await document.fonts.ready;
      const cv=document.querySelector('canvas'), ctx=cv.getContext('2d');
      const W=cv.width,Hh=cv.height;
      const scenes=[];
      for(let i=0;i<SCENES.length;i++){
        window.renderFrame(i,(SCENES[i].dur||10)*0.5);
        const img=ctx.getImageData(0,0,W,Hh).data;
        const rects=(panels[i]&&panels[i].length)?panels[i]:[[80,232,1760,604]];
        const cards=[];
        for(const r of rects){
          const x0=Math.max(0,Math.round(r[0]))-20, y0=Math.max(0,Math.round(r[1]))-20;
          const x1=Math.min(W,Math.round(r[0]+r[2]))-20, y1=Math.min(Hh,Math.round(r[1]+r[3]))-20;
          const counts={};
          for(let y=y0;y<y1;y+=4) for(let x=x0;x<x1;x+=4){
            const o=(y*W+x)*4; const k=img[o]+','+img[o+1]+','+img[o+2];
            counts[k]=(counts[k]||0)+1;
          }
          let bg=null,bn=-1; for(const k in counts) if(counts[k]>bn){bn=counts[k];bg=k;}
          const bc=bg.split(',').map(Number);
          // pass at stride 2 → mask
          const gw=Math.floor((x1-x0)/2), gh=Math.floor((y1-y0)/2);
          const mask=new Uint8Array(gw*gh);
          let n=0,ink=0;
          for(let gy=0;gy<gh;gy++) for(let gx=0;gx<gw;gx++){
            const x=x0+gx*2, y=y0+gy*2, o=(y*W+x)*4; n++;
            if(Math.abs(img[o]-bc[0])+Math.abs(img[o+1]-bc[1])+Math.abs(img[o+2]-bc[2])>90){ ink++; mask[gy*gw+gx]=1; }
          }
          // bbox
          let minx=1e9,maxx=-1,miny=1e9,maxy=-1;
          for(let gy=0;gy<gh;gy++) for(let gx=0;gx<gw;gx++) if(mask[gy*gw+gx]){
            if(gx<minx)minx=gx; if(gx>maxx)maxx=gx; if(gy<miny)miny=gy; if(gy>maxy)maxy=gy;
          }
          const bbox=(maxx<0)?0:((maxx-minx+1)*(maxy-miny+1))/(gw*gh);
          // occupancy 16x8
          const CX=16, CY=8, occ=new Array(CX*CY).fill(0), cnt=new Array(CX*CY).fill(0);
          for(let gy=0;gy<gh;gy++) for(let gx=0;gx<gw;gx++){
            const c=Math.min(CY-1,Math.floor(gy*CY/gh))*CX+Math.min(CX-1,Math.floor(gx*CX/gw));
            cnt[c]++; if(mask[gy*gw+gx]) occ[c]++;
          }
          let used=0; for(let c=0;c<CX*CY;c++) if(cnt[c] && occ[c]/cnt[c]>=0.01) used++;
          // largest empty horizontal band (rows with zero ink)
          let band=0,run=0; for(let gy=0;gy<gh;gy++){ let z=0; for(let gx=0;gx<gw;gx++) if(mask[gy*gw+gx]){z=1;break;} if(z){ if(run>band)band=run; run=0; } else run++; } if(run>band)band=run;
          cards.push({ink:+(n?100*ink/n:0).toFixed(2), bbox:+(100*bbox).toFixed(1),
                      occ:+(100*used/(CX*CY)).toFixed(1), hband:+(100*band/gh).toFixed(1)});
        }
        scenes.push({scene:i+1,cards:cards});
      }
      return scenes;
    },panels);
    out[ep]=res;
  }
  await br.close();
  console.log(JSON.stringify(out));
})();
