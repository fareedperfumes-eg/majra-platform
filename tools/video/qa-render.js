// qa-render.js <ep> — الفحص الثامن: بيقيس اللي اترسم فعلًا (مش النص المكتوب).
// بيعترض fillText في كل مشهد ويتأكد: (أ) كل مقطع لاتيني جوه عزل واحد LRI..PDI كامل،
// (ب) في صفوف المعادلة الترتيب من اليمين: تسمية ثم علامة ثم رقم (x نازل)،
// (ج) مفيش عزل متداخل أو مفتوح من غير قفل، (د) النص كله جوه الإطار،
// (هـ) كل مشهد فيه عنصر واحد على الأقل في العمود الشمال (x < فاصل tpl_head.py).
const puppeteer=require('puppeteer-core');const fs=require('fs');
(async()=>{const ep=process.argv[2]; const V=__dirname;
const tlPath=`${V}/timelines/${ep}_timeline.json`;
// فاصل العمودين: الرقم بيتقرا من القالب نفسه (tpl_head.py) مش رقم ثابت هنا.
let LEFT_X=975, leftSrc='fallback';
try{const tpl=fs.readFileSync(V+'/gen/tpl_head.py','utf8');
  const mm=/moveTo\((\d+),300\)/.exec(tpl);
  if(mm){LEFT_X=Number(mm[1]); leftSrc='tpl_head.py';}
}catch(e){}

const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage(); await p.setViewport({width:1920,height:1080});
await p.goto('file://'+`${V}/videos/${ep}.html`,{waitUntil:'networkidle0'});
// لو مفيش تايم‌لاين محفوظ، المدد بتتاخد من SCENES نفسها اللي في الصفحة.
const tl=fs.existsSync(tlPath)?JSON.parse(fs.readFileSync(tlPath,'utf8'))
  :{scenes:await p.evaluate(()=>SCENES.map(s=>({dur:s.dur})))};
await p.evaluate(async(tl)=>{await document.fonts.ready; tl.scenes.forEach((s,i)=>{SCENES[i].dur=s.dur;});},tl);
let bad=0; const say=(m)=>{bad++;console.log('  ✗ '+m);};
for(let si=0;si<tl.scenes.length;si++){
  const res=await p.evaluate((si,lt)=>{
    const out=[]; const shapes=[]; const c=document.querySelector('canvas').getContext('2d');
    const orig=c.fillText.bind(c);
    const oR=c.fillRect.bind(c), oSR=c.strokeRect.bind(c), oA=c.arc.bind(c);
    const oB=c.beginPath.bind(c), oM=c.moveTo.bind(c), oL=c.lineTo.bind(c), oS=c.stroke.bind(c), oF=c.fill.bind(c);
    let cur=null;
    const addBox=(x0,y0,x1,y1)=>shapes.push({x0:Math.min(x0,x1),y0:Math.min(y0,y1),x1:Math.max(x0,x1),y1:Math.max(y0,y1)});
    c.fillText=function(t,x,y){out.push({t,x:Math.round(x),y:Math.round(y),w:Math.round(c.measureText(t).width),al:c.textAlign});return orig(t,x,y);};
    c.fillRect=function(x,y,w,h){addBox(x,y,x+w,y+h);return oR.apply(c,arguments);};
    c.strokeRect=function(x,y,w,h){addBox(x,y,x+w,y+h);return oSR.apply(c,arguments);};
    c.beginPath=function(){cur=null;return oB.apply(c,arguments);};
    c.moveTo=function(x,y){cur=cur||{x0:x,y0:y,x1:x,y1:y};cur.x0=Math.min(cur.x0,x);cur.x1=Math.max(cur.x1,x);cur.y0=Math.min(cur.y0,y);cur.y1=Math.max(cur.y1,y);return oM.apply(c,arguments);};
    c.lineTo=function(x,y){cur=cur||{x0:x,y0:y,x1:x,y1:y};cur.x0=Math.min(cur.x0,x);cur.x1=Math.max(cur.x1,x);cur.y0=Math.min(cur.y0,y);cur.y1=Math.max(cur.y1,y);return oL.apply(c,arguments);};
    c.arc=function(cx,cy,r){cur=cur||{x0:cx-r,y0:cy-r,x1:cx+r,y1:cy+r};cur.x0=Math.min(cur.x0,cx-r);cur.x1=Math.max(cur.x1,cx+r);cur.y0=Math.min(cur.y0,cy-r);cur.y1=Math.max(cur.y1,cy+r);return oA.apply(c,arguments);};
    const grow=(x,y)=>{cur=cur||{x0:x,y0:y,x1:x,y1:y};cur.x0=Math.min(cur.x0,x);cur.x1=Math.max(cur.x1,x);cur.y0=Math.min(cur.y0,y);cur.y1=Math.max(cur.y1,y);};
    const oAT=c.arcTo.bind(c), oQ=c.quadraticCurveTo.bind(c), oBe=c.bezierCurveTo.bind(c), oRec=c.rect?c.rect.bind(c):null, oEl=c.ellipse?c.ellipse.bind(c):null;
    c.arcTo=function(x1,y1,x2,y2){grow(x1,y1);grow(x2,y2);return oAT.apply(c,arguments);};
    c.quadraticCurveTo=function(cx,cy,x,y){grow(cx,cy);grow(x,y);return oQ.apply(c,arguments);};
    c.bezierCurveTo=function(a,b,cc,d,x,y){grow(a,b);grow(cc,d);grow(x,y);return oBe.apply(c,arguments);};
    if(oRec)c.rect=function(x,y,w,h){grow(x,y);grow(x+w,y+h);return oRec.apply(c,arguments);};
    if(oEl)c.ellipse=function(cx,cy,rx,ry){grow(cx-rx,cy-ry);grow(cx+rx,cy+ry);return oEl.apply(c,arguments);};
    c.stroke=function(){if(cur)shapes.push({x0:cur.x0,y0:cur.y0,x1:cur.x1,y1:cur.y1});return oS.apply(c,arguments);};
    c.fill=function(){if(cur)shapes.push({x0:cur.x0,y0:cur.y0,x1:cur.x1,y1:cur.y1});return oF.apply(c,arguments);};
    window.renderFrame(si,lt);
    c.fillText=orig; c.fillRect=oR; c.strokeRect=oSR; c.arc=oA; c.beginPath=oB; c.moveTo=oM; c.lineTo=oL; c.stroke=oS; c.fill=oF; c.arcTo=oAT; c.quadraticCurveTo=oQ; c.bezierCurveTo=oBe; if(oRec)c.rect=oRec; if(oEl)c.ellipse=oEl;
    return {calls:out,shapes};},si,tl.scenes[si].dur*0.95);
  const calls=res.calls, shapes=res.shapes;
  for(const k of calls){
    if(!/[A-Za-z0-9]/.test(k.t)) continue;
    const plain=k.t.replace(/[\u2066\u2069]/g,'');
    if(/[\u0600-\u06FF]/.test(plain)){
      const runs=[...k.t.matchAll(/\u2066([^\u2066\u2069]*)\u2069/g)].map(m=>m[1]);
      const open=(k.t.match(/\u2066/g)||[]).length, close=(k.t.match(/\u2069/g)||[]).length;
      if(open!==close) say(`مشهد ${si+1}: عزل مش متوازن في «${plain}»`);
      const stripped=k.t.replace(/\u2066[^\u2066\u2069]*\u2069/g,'');
      if(/[A-Za-z0-9\u00B2\u00B3]/.test(stripped)) say(`مشهد ${si+1}: مقطع لاتيني برّه العزل في «${plain}»`);
      for(const r of runs){ if(/[²³]/.test(r) && !/[A-Za-z]/.test(r.replace(/[²³]/g,''))) say(`مشهد ${si+1}: أس من غير وحدة في «${r}»`); }
    }
  }
  // (د) النص كله جوه الإطار: سطر المصدر المقطوع من الشمال مش بيبان في أي فحص تاني.
  for(const k of calls){
    const w=k.w, x=k.x;
    const left = k.al==='right' ? x-w : k.al==='center' ? x-w/2 : x;
    const right= k.al==='right' ? x   : k.al==='center' ? x+w/2 : x+w;
    if(left < 0 || right > 1920 || k.y < 0 || k.y > 1080){
      const plain=k.t.replace(/[\u2066\u2069]/g,'').slice(0,40);
      const isSrc=/المصدر/.test(plain) || k.y>1000;
      say(`مشهد ${si+1}: ${isSrc?'سطر المصدر':'نص'} بره الإطار (x=${x} · عرض=${w} · شمال=${Math.round(left)} · يمين=${Math.round(right)}) «${plain}»`);
    }
  }
  // (هـ) العمود الشمال: القالب بيقول مشهد بعمودين، فأي مشهد مالوش ولا عنصر x<975
  // هو عمود شمال فاضي — وده مش تحذير، ده FAIL.
  // عناصر العمود الشمال = نص محتوى في نطاق المحتوى. شارة الحلقة («e5»@96,90) وسطر
  // المصدر في الشريط السفلي مش عمود شمال، ولو اتحسبوا الفحص بيعدّي على مشهد فاضي.
  const boxL=k=>k.al==='right'?k.x-k.w:k.al==='center'?k.x-k.w/2:k.x;
  const isContent=k=>boxL(k)<LEFT_X && k.y>=230 && k.y<=940 && !/^e\d+$/i.test(k.t.replace(/[\u2066\u2069]/g,'').trim());
  const left=calls.filter(isContent);
  const leftShapes=shapes.filter(s=>s.x1<=LEFT_X+2 && s.y1>=230 && s.y1<=940 && (s.x1-s.x0)>4 && (s.y1-s.y0)>4);
  if(process.env.QA_LEFT_REPORT) console.log(`  · مشهد ${si+1}: ${left.length} نص شمال · ${leftShapes.length} شكل شمال / ${calls.length} نص إجمالي` + (left.length?` — ${left.slice(0,3).map(k=>`«${k.t.replace(/[\u2066\u2069]/g,'').slice(0,18)}»@${k.x},${k.y}`).join(' · ')}`:''));
  if(!left.length){
    if(leftShapes.length) say(`مشهد ${si+1}: العمود الشمال فيه ${leftShapes.length} شكل من غير ولا كلمة — أشكال من غير تسمية`);
    else say(`مشهد ${si+1}: العمود الشمال فاضي تمامًا (مفيش نص ولا شكل) — القالب بيقول عمودين`);
  }
  // ترتيب صفوف المعادلة: علامة = لاتينية لوحدها؛ لازم تيجي بين التسمية (يمين) والرقم (شمال)
  calls.forEach(sg=>{
    if(!/^[=+\u2212\u00D7\u00F7]$/.test(sg.t.replace(/[\u2066\u2069]/g,''))) return;
    const row=calls.filter(c=>c!==sg&&c.y===sg.y);
    const lab=row.find(c=>/[\u0600-\u06FF]/.test(c.t)), nm=row.find(c=>!/[\u0600-\u06FF]/.test(c.t)&&/[0-9]/.test(c.t));
    if(lab&&nm&&!(lab.x>sg.x&&sg.x>nm.x)) say(`مشهد ${si+1}: ترتيب صف المعادلة غلط (تسمية x=${lab.x} · علامة x=${sg.x} · رقم x=${nm.x}) — لازم تسمية ثم علامة ثم رقم من اليمين`);
  });
}
await b.close();
console.log(bad?`  ✗ الفحص ٨ — ${bad} مشكلة`:'  ✓ الفحص ٨ (اللي اترسم): العزل كامل وترتيب المعادلات صح');
process.exit(bad?1:0);})();
