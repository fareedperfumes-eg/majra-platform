const puppeteer=require('puppeteer-core'), fs=require('fs'), path=require('path');
const V=__dirname;
const ep=process.argv[2];
const html=path.join(V,'videos',ep+'.html');
const THIN=5, RICH=20;
(async()=>{
  const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']});
  const p=await b.newPage(); await p.setViewport({width:1920,height:1080});
  await p.goto('file://'+html,{waitUntil:'networkidle0'});
  const res=await p.evaluate(async()=>{
    await document.fonts.ready;
    const cv=document.querySelector('canvas');
    const ctx=cv.getContext('2d');
    const W=cv.width,H=cv.height, LEFT=975;
    const out=[];
    for(let i=0;i<SCENES.length;i++){
      const d=SCENES[i].dur||10;
      window.renderFrame(i,d*0.5);
      const img=ctx.getImageData(0,0,W,H).data;
      const counts={};
      for(let y=240;y<820;y+=4) for(let x=0;x<W;x+=4){
        const o=(y*W+x)*4;
        const k=img[o]+','+img[o+1]+','+img[o+2];
        counts[k]=(counts[k]||0)+1;
      }
      let bg=null,bgn=-1;
      for(const k in counts) if(counts[k]>bgn){bgn=counts[k];bg=k;}
      const bgc=bg.split(',').map(Number);
      const ink=function(x0,x1){
        let n=0,inkn=0;
        for(let y=240;y<820;y+=2) for(let x=x0;x<x1;x+=2){
          const o=(y*W+x)*4; n++;
          if(Math.abs(img[o]-bgc[0])+Math.abs(img[o+1]-bgc[1])+Math.abs(img[o+2]-bgc[2])>90) inkn++;
        }
        return n?100*inkn/n:0;
      };
      out.push({scene:i+1,left:+ink(90,LEFT-20).toFixed(1),right:+ink(LEFT+20,1830).toFixed(1)});
    }
    return out;
  });
  await b.close();
  const bad=res.filter(function(s){return (s.left<THIN&&s.right>RICH)||(s.right<THIN&&s.left>RICH);});
  for(const s of bad) console.log('  ✗ مشهد '+s.scene+': لوحة فاضية (يسار '+s.left+'% · يمين '+s.right+'%)');
  console.log(bad.length?('FAIL — '+bad.length+' مشهد'):'PASS — مفيش لوحة فاضية');
  if(process.env.QA_EMPTY_JSON) fs.writeFileSync(process.env.QA_EMPTY_JSON,JSON.stringify(res));
})();
