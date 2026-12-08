// qa.js — فحوص الشاشة لكل فيديو قبل الرندر. مش فحص بالعين.
// usage: node qa.js gw-s1-e5 [--html videos/gw-s1-e5.html] [--json]
const fs=require('fs'), path=require('path');
const args=process.argv.slice(2);
const ep=args[0];
const opt=(n,d)=>{const i=args.indexOf(n);return i>0?args[i+1]:d;};
const ROOT=path.resolve(__dirname,'..','..');
const series=ep.split('-').slice(0,2).join('-');
const epFile=path.join(ROOT,'content/series',series,ep.split('-').pop()+'.json');
const htmlPath=opt('--html',path.join(ROOT,'tools/video/videos',ep+'.html'));
const J=JSON.parse(fs.readFileSync(epFile,'utf8'));
const H=fs.existsSync(htmlPath)?fs.readFileSync(htmlPath,'utf8'):null;

const out=[]; const fail=m=>out.push({level:'FAIL',m}); const warn=m=>out.push({level:'WARN',m}); const ok=m=>out.push({level:'OK',m});

// ---------- helpers ----------
const toLatin=s=>s.replace(/[\u0660-\u0669]/g,d=>String(d.charCodeAt(0)-0x0660)).replace(/\u066B/g,'.').replace(/\u066A/g,'%');
// «مية» في العامية = مية الشرب، مش ١٠٠ — بتتحسب بس في التركيب «مية وتمانين»
const NUMWORDS={'صفر':0,'نص':0.5,'ربع':0.25,'مية':100,'ميتين':200,'تلاتمية':300,'اربعمية':400,'خمسمية':500,'ستمبة':600,'ستمية':600,'سبعمية':700,'تمنمية':800,'تمنمائة':800,'تسعمية':900,'الف':1000,'ألف':1000,'الفين':2000,'مليونين':2000000,'مليارين':2000000000,'تمنين':80,
 'عشرين':20,'تلاتين':30,'اربعين':40,'خمسين':50,'ستين':60,'سبعين':70,'تمانين':80,'تسعين':90,
 'عشرة':10,'حداشر':11,'احداشر':11,'اتناشر':12,'اثناشر':12,'تمنتاشر':18,'تمانتاشر':18,'تلاتاشر':13,'اربعتاشر':14,'تلاتاشر':13,'اربعتاشر':14,'خمستاشر':15,'ستاشر':16,'سبعتاشر':17,'تمانتاشر':18,'تسعتاشر':19,
 'اتنين':2,'تلاتة':3,'اربعة':4,'خمسة':5,'ستة':6,'سبعة':7,'تمانية':8,'تسعة':9,'واحد':1};
const MIDDLE_QA=new Set(['الصيف','الشتا','الشتاء','الشهر','السنة','السنه','الليل','النهار','الطريق','الترعة','الحقل','اليوم','الموسم','النوبة','الرحلة','الفصل','الاسبوع']);
function wordsToNumbers(text){
  // الأسعار: عملة + كسر + سنت/قرش · «دولارين واتنين وتلاتين سنت» = 2.32 · «خمسة وعشرين سنت» = 0.25
  const CURV={'دولارين':2,'دولار':1,'جنيهين':2,'جنيه':1,'يورو':1,'ريال':1};
  const val0=w=>{let x=String(w).replace(/[أإآ]/g,'ا'); for(let n=0;n<3;n++){ if(x in NUMWORDS) return NUMWORDS[x]; if(!/^[ولبفك]/.test(x)) break; x=x.slice(1);} return null;};
  const sumPh=ph=>{let v=0,hit=false; for(const w of ph.split(/\s+/)){ const x=val0(w); if(x!=null){v+=x;hit=true;} } return hit?v:null;};
  const pre=[];
  let T=String(text);
  T=T.replace(/(?:ب)?(دولارين|دولار|جنيهين|جنيه|يورو|ريال)\s+و?([\u0621-\u064A]+(?:\s+و[\u0621-\u064A]+)*)\s+(سنت|قرش)/g,(m,cur,mid)=>{
    const b=CURV[cur]; const v=sumPh(mid); if(b==null||v==null) return m;
    pre.push(+(b+v/100).toFixed(2)); return ' '; });
  T=T.replace(/(^|[^\u0621-\u064A])([\u0621-\u064A]+(?:\s+و[\u0621-\u064A]+)*)\s+(سنت|قرش)/g,(m,p1,mid)=>{
    const v=sumPh(mid); if(v==null||v>=100) return m;
    pre.push(+(v/100).toFixed(2)); return p1+' '; });
  T=T.replace(/(?:ب)?(دولارين|دولار|جنيهين|جنيه|يورو|ريال)\s+و([\u0621-\u064A]+(?:\s+و[\u0621-\u064A]+)*)/g,(m,cur,mid)=>{
    const b=CURV[cur]; const v=sumPh(mid); if(b==null||v==null||v>=100) return m;
    pre.push(+(b+v/100).toFixed(2)); return ' '; });
  // جمع المركّب ومضاعفاته: «ألف وستمبة وخمسين» = 1650 · «مية وخمسة وتلاتين ألف» = 135000
  const W=T.split(/[^\u0621-\u064A]+/).filter(Boolean).map(w=>w.replace(/[أإآ]/g,'ا'));
  const MUL={'الف':1000,'الفين':2000,'مليون':1e6,'مليونين':2e6,'مليار':1e9,'مليارين':2e9};
  const DIG={'صفر':0,'واحد':1,'اتنين':2,'تلاتة':3,'اربعة':4,'خمسة':5,'ستة':6,'سبعة':7,'تمانية':8,'تسعة':9};
  // السوابق الملتصقة (و · ل · ب · ف · ك) مش جزء من الرقم
  const val=val0;
  const MIDDLE=new Set(['الصيف','الشتا','الشتاء','الشهر','السنة','السنه','الليل','النهار','الطريق','الترعة','الحقل','اليوم','الموسم','النوبة','الرحلة','الفصل','الاسبوع']);
  const out=[...pre]; let i=0;
  while(i<W.length){
    let total=0,cur=0,j=i,parts=0,scaled=false;
    while(j<W.length){
      const bare=W[j].replace(/^[ولبفك]+/,'');
      // «نص الصيف» · «نص الطريق» = وسط، مش 0.5
      if((bare==='نص'||bare==='ربع') && j+1<W.length && MIDDLE.has(W[j+1].replace(/^و/,''))){ break; }
      const v=val(W[j]);
      if(v==null) break;
      cur+=v; parts++; j++;
      // كسر عشري منطوق: «واحد فاصلة ستة وخمسين» = 1.56
      if(j<W.length && W[j]==='فاصلة'){
        j++; let frac='';
        if(j<W.length && val(W[j])!=null){ let fv=val(W[j]); j++;
          while(j<W.length && /^و/.test(W[j]) && val(W[j])!=null){ fv+=val(W[j]); j++; }
          frac=String(fv);
          while(j<W.length && DIG[W[j].replace(/^و/,'')]!=null){ frac+=DIG[W[j].replace(/^و/,'')]; j++; } }
        if(frac) cur=parseFloat((Math.trunc(cur)+'.'+frac));
      }
      if(j<W.length && MUL[W[j]]){ total+=(cur||1)*MUL[W[j]]; cur=0; j++; parts++; scaled=true; }
      if(!(j<W.length && /^و/.test(W[j]))) break;
    }
    if(parts===0){ i++; continue; }
    total+=cur;
    // «مية» لوحدها في العامية = مية الشرب، مش ١٠٠
    if(parts===1 && !scaled && /^[ولبفك]*مية$/.test(W[i])){ i=j; continue; }
    out.push(total); i=j;
  }
  return out;
}
const TOL=0.02;               // تسامح نسبة: الكلام بيقرّب (182 مقابل «مية وتمنين» = 1.1%)
const SCALES=[1,1e3,1e6,1e9]; // تكافؤ المقاس: 5 مليون سنة على الشاشة = 5
const digitsIn=t=>toLatin(t).match(/\d[\d.,]*/g)?.map(x=>parseFloat(x.replace(/,/g,'')))||[];
const norm=n=>Number(n).toString();

// ---------- 1) كل مشهد في الملف له مشهد على الشاشة ----------
const scenes=(J.script&&J.script.scenes)||[];
if(!H){ fail(`مفيش ملف HTML: ${htmlPath}`); }
else{
  const blocks=H.split(/\{caption:/).slice(1);
  if(blocks.length!==scenes.length) fail(`عدد المشاهد: JSON ${scenes.length} · HTML ${blocks.length}`);
  else ok(`عدد المشاهد ${blocks.length} = ${scenes.length}`);

  // ---------- 2) الأرقام: اللي على الشاشة لازم يكون في الصوت ----------
  const TEXTS=[
    /(?:row|sub)\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*'([^']*)'/g,
    /txt\(ctx,\s*'([^']*)'/g,
    /box\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*'([^']*)'/g,
    /eqRow\(\s*[\d.]+\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'/g,
    /caption:'([^']*)'/g,
    /lbl\(\s*'([^']*)'/g,
    /bar\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[^,]+,\s*[^,]+,\s*[^,]+,\s*'([^']*)'/g
  ];
  function textsIn(block){
    const acc=[];
    TEXTS.forEach(rx=>{ rx.lastIndex=0; let mm; while((mm=rx.exec(block))){ for(let k=1;k<mm.length;k++) if(mm[k]) acc.push(mm[k]); } });
    return acc;
  }
  const EPI_SCREEN=new Set(); blocks.forEach(b=>textsIn(b).forEach(t=>digitsIn(t).forEach(n=>EPI_SCREEN.add(n))));
  const EPI_TEXT=blocks.map(b=>textsIn(b).join(' ')).join(' ').replace(/[أإآ]/g,'ا');
  const ARW={0:['صفر'],1:['واحد','واحدة'],2:['اتنين','اثنين'],3:['تلاتة','ثلاثة'],4:['اربعة','أربعة'],5:['خمسة'],6:['ستة'],7:['سبعة'],8:['تمانية','ثمانية'],9:['تسعة'],10:['عشرة']};
  const shownAsWord=n=>((ARW[n]||[]).map(w=>w.replace(/[أإآ]/g,'ا')).some(w=>EPI_TEXT.includes(w)));
  const METRES=[];
  blocks.forEach((b,i)=>{
    const onScreen=new Set(); textsIn(b).forEach(t=>digitsIn(t).forEach(n=>onScreen.add(n)));
    const vo=scenes[i]?scenes[i].vo:'';
    // عبارات عربية بتتحول لرقم واحد (كسور/مركّبات) — بتتشال من النص قبل عدّ كلمات الأرقام المفردة
    const FRAC=[['واحد فاصلة اتنين',1.2],['نصف ملليمتر',0.5],['نص متر',0.5],
                ['خمسة عشر في المية',0.15],['ستة من عشرة',0.6],['تمنية في المية',8],
                ['جزء من عشرين',0.05],['جزء من عشرة',0.1]];
    let vo2=vo; const mapped=[];
    // النطاقات: «بين واحد واتنين» = ١ و٢، مش مجموعهم ٣
    const nw=w=>{ if(!w) return null; const s0=String(w).replace(/[أإآ]/g,'ا');
      if(s0 in NUMWORDS) return NUMWORDS[s0];
      const s1=s0.replace(/^و/,'');
      return (s1 in NUMWORDS)?NUMWORDS[s1]:null; };
    const rangeRx=/بين\s+([\u0621-\u064A]+)\s+و([\u0621-\u064A]+)/g;
    let rm; while((rm=rangeRx.exec(vo))){
      const a=nw(rm[1]), b=nw(rm[2]);
      if(a!=null&&b!=null){ mapped.push(a,b); vo2=vo2.split(rm[0]).join(' '); }
    }
    FRAC.forEach(([ph,v])=>{ if(vo2.includes(ph)){ mapped.push(v); vo2=vo2.split(ph).join(' '); } });
    // تكافؤ بالقيمة: «خمسة وأربعين سنتيمتر» = 0.45 m · «متر وتلاتين سنتيمتر» = 1.30 m
    const phraseVal=str=>{ let v=0,hit=false;
      for(const w0 of str.split(/\s+/)){ const w=String(w0).replace(/^و/,'').replace(/[أإآ]/g,'ا');
        if(w in NUMWORDS){ v+=NUMWORDS[w]; hit=true; } }
      return hit?v:null; };
    const metres=[];
    let voM=vo;
    const pushM=v=>{ if(v!=null&&isFinite(v)) metres.push(+v.toFixed(3)); };
    voM=voM.replace(/([\u0621-\u064A]+)\s+متر\s+و([\u0621-\u064A]+)\s+سنتيمتر/g,(m,a,b)=>{const x=phraseVal(a),y=phraseVal(b);if(y!=null)pushM((x!=null?x:1)+y/100);return ' ';});
    voM=voM.replace(/متر\s+و([\u0621-\u064A]+)\s+سنتيمتر/g,(m,b)=>{const y=phraseVal(b);if(y!=null)pushM(1+y/100);return ' ';});
    voM=voM.replace(/([\u0621-\u064A]+(?:\s+[\u0621-\u064A]+)?)\s+سنتيمتر/g,(m,a)=>{const x=phraseVal(a);pushM(x!=null?x/100:null);return ' ';});
    voM=voM.replace(/متر\s+كامل/g,()=>{pushM(1);return ' ';});
    const spoken=new Set([...digitsIn(vo),...wordsToNumbers(vo2),...mapped]);
    const nearM=n=>metres.some(v=>SCALES.some(k=>Math.abs(n-v*k)<=TOL*Math.max(Math.abs(v*k),1e-9)));
    METRES[i]=metres;
    // «نص» كسر إلا لو بمعنى «وسط» (نص الصيف · نص الطريق)
    { const mm=/(^|\s)نص\s+([\u0621-\u064A]+)/.exec(vo); if(mm && !MIDDLE_QA.has(mm[2])) spoken.add(0.5); }
    if(!onScreen.size&&!spoken.size) return;
    // رقم مقرّب على الشاشة لرقم مقسوم في الصوت = نفس الحاجة (فرق ≤١٪)
    const near=(n,arr)=>arr.some(x=>SCALES.some(k=>Math.abs(n-x*k)<=TOL*Math.max(Math.abs(x*k),1e-9)));
    const missing=[...onScreen].filter(n=>!spoken.has(n)&&!near(n,[...spoken])&&!nearM(n));
    const extra=[...spoken].filter(n=>!onScreen.has(n)&&!near(n,[...onScreen]));
    // قاعدة الأرقام (قرار المالك): رقم على الشاشة مش منطوق = تحذير، رقم منطوق مش على الشاشة = فشل
    if(missing.length) warn(`مشهد ${i+1}: رقم على الشاشة مش منطوق → ${missing.map(norm).join(', ')}`);
    const extraNotShown=extra.filter(n=>!EPI_SCREEN.has(n)&&!near(n,[...EPI_SCREEN])&&!shownAsWord(n));
    const extraElsewhere=extra.filter(n=>!extraNotShown.includes(n));
    if(extraElsewhere.length) warn(`مشهد ${i+1}: رقم منطوق مش على شاشة المشهد (معروض في مشهد تاني) → ${extraElsewhere.map(norm).join(', ')}`);
    if(extraNotShown.length) fail(`مشهد ${i+1}: رقم منطوق مش على الشاشة في أي مشهد → ${extraNotShown.map(norm).join(', ')}`);
  });

  // ---------- 3) علامات = + − لازم تترسم بـeqRow مش نص حر ----------
  const free=[];
  const nodeRx=/(?:row|sub)\(\s*\d+\s*,\s*\d+\s*,\s*'([^']*)'|txt\(ctx,\s*'([^']*)'|lbl\(\s*'([^']*)'/g;
  let m;
  while((m=nodeRx.exec(H))){
    const t=m[1]||m[2]||m[3]||'';
    const L=toLatin(t);
    if(/^[=+\u2212-]\s*\d/.test(L) || /\d\s*[=+\u2212]\s*$/.test(L)) free.push(t);
  }
  if(free.length) fail(`نص حر فيه علامة ورقم (لازم eqRow): ${free.map(s=>`«${s}»`).join(' · ')}`);
  else ok('كل العلامات في المعادلات بترسم بـeqRow (إحداثيات محسوبة)');

  // ---------- 3-ب) الشارة في الركن لازم تطابق الحلقة ----------
  const expected=ep.split('-').pop();
  const metaEp=(H.match(/ep:\s*'([^']*)'/)||[])[1]||'';
  const metaLast=(metaEp.split('·').pop()||'').trim();
  const badgeLit=(H.match(/num\(ctx,\s*'([^']*)'\s*,\s*96\s*,\s*90/)||[])[1];
  if(metaLast && metaLast!==expected) fail(`META.ep بيقول «${metaLast}» والملف ${expected}`);
  if(badgeLit && badgeLit!==expected) fail(`الشارة مكتوبة «${badgeLit}» والحلقة ${expected}`);
  if(!badgeLit && !/num\(ctx,\s*META\.ep/.test(H)) fail('الشارة مش موجودة أو مش مربوطة بالحلقة');
  if((metaLast===expected)&&(!badgeLit||badgeLit===expected)) ok(`الشارة = ${expected}`);

  // ---------- 3-ج) الوحدات: المكتوب على الشاشة لازم يطابق اللي بيتقال ----------
  const UNITMAP=[
    [/mg\s*\/\s*l|مليجرام لكل لتر|مليجرام\/لتر/i,'mg/l'],
    [/m\s*\u00B3\s*\/\s*day|متر مكعب في اليوم/i,'m3/day'],
    [/m\s*\u00B3|متر مكعب/i,'m3'],
    [/m\s*\u00B2|متر مربع/i,'m2'],
    [/km\s*\u00B2|كيلومتر مربع/i,'km2'],
    [/mm\s*\/\s*year|ملليمتر في السنة|مم في السنة/i,'mm/year'],
    [/mm\s*\/\s*day|ملليمتر في اليوم|مم في اليوم/i,'mm/day'],
    [/\bmm\b|ملليمتر|\bمم\b/i,'mm'],
    [/\bkm\b|كيلومتر/i,'km'],
    [/\bcm\b|سنتيمتر/i,'cm'],
    [/\/\s*year|في السنة/i,'/year'],
    [/\/\s*day|في اليوم/i,'/day'],
    [/\bm\b|\bمتر\b/i,'m']
  ];
  const unitsIn=t=>{const out=new Set();UNITMAP.forEach(([rx,c])=>{if(rx.test(t))out.add(c);});return out;};
  blocks.forEach((b,i)=>{
    const on=new Set(); textsIn(b).forEach(t=>unitsIn(t).forEach(u=>on.add(u)));
    const vo=scenes[i]?scenes[i].vo:'';
    const sp=unitsIn(vo);
    if(!on.size||!sp.size) return;
    // m على الشاشة مع cm في الصوت: مسموح بس لو فيه رقم على الشاشة مساوي لقيمة بالسنتيمتر
    const mvals=METRES[i]||[];
    const scr=[]; textsIn(b).forEach(t=>digitsIn(t).forEach(n=>scr.push(n)));
    const cmPairs=mvals.filter(v=>scr.some(n=>Math.abs(n-v)<=0.01*Math.max(Math.abs(v),1e-9))).length;
    const mcmOK=cmPairs>0;
    const onlyScreen=[...on].filter(u=>!sp.has(u)&&!(u==='m'&&[...sp].some(x=>x.startsWith('m')&&x!=='m'))&&!(mcmOK&&u==='m'));
    const onlyVoice=[...sp].filter(u=>!on.has(u)&&!(u==='m'&&[...on].some(x=>x.startsWith('m')&&x!=='m'))&&!(mcmOK&&u==='cm'));
    if(onlyScreen.length) fail(`مشهد ${i+1}: وحدة على الشاشة مش في الصوت → ${onlyScreen.join(', ')}`);
    if(onlyVoice.length) warn(`مشهد ${i+1}: وحدة في الصوت مش على الشاشة → ${onlyVoice.join(', ')}`);
  });
  if(!out.some(o=>o.level==='FAIL'&&o.m.includes('وحدة'))) ok('الوحدات على الشاشة مطابقة للصوت (بخريطة مرادفات)');

  // ---------- 4) الوحدات ----------
  const bare=[];
  const all=H.match(/'([^']*)'/g)||[];
  all.forEach(q=>{
    const t=q.slice(1,-1);
    if(!/[\u0621-\u064A]/.test(t)) return;
    if(/(^|[\s(])م($|[\s).،])/.test(t)) bare.push(t);
  });
  if(bare.length) fail(`«م» لوحدها بتتقري ρ — اكتب «متر»: ${bare.slice(0,4).map(s=>`«${s}»`).join(' · ')}`);
  else ok('مفيش «م» لوحدها');

  // ---------- 5) الشرائط: أكتر من شريط في مشهد = محتاج مقياس واحد ----------
  blocks.forEach((b,i)=>{
    const bars=(b.match(/\bbar\(/g)||[]).length;
    const fr=[...b.matchAll(/bar\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([^,]+),/g)].map(x=>x[1].trim());
    if(bars>1 && new Set(fr).size>1) warn(`مشهد ${i+1}: ${bars} شرائط بنسب مختلفة (${fr.join(' · ')}) — اتأكد إنهم على مقياس واحد`);
  });
}

// ---------- report ----------
const fails=out.filter(o=>o.level==='FAIL');
if(args.includes('--json')) console.log(JSON.stringify({ep,fails:fails.length,checks:out},null,1));
else{
  console.log(`QA ${ep}`);
  out.forEach(o=>console.log(`  ${o.level==='OK'?'✓':o.level==='WARN'?'!':'✗'} ${o.m}`));
  console.log(`  ${fails.length?'FAIL':'PASS'} — ${fails.length} مشكلة`);
}
process.exit(fails.length?1:0);
