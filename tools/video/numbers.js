// numbers.js — مفكك الأرقام المنطوقة في السكربت. مستقل عن qa.js عشان الاختبارات تشتغل عليه.
// usage: const {voNumbers}=require('./numbers.js')

const toLatin=s=>s.replace(/[\u0660-\u0669]/g,d=>String(d.charCodeAt(0)-0x0660)).replace(/\u066B/g,'.').replace(/\u066A/g,'%');
// «مية» في العامية = مية الشرب، مش ١٠٠ — بتتحسب بس في التركيب «مية وتمانين»
const NUMWORDS={'صفر':0,'ثلاثة':3,'ثمانية':8,'أربعة':4,'نص':0.5,'ربع':0.25,'مية':100,'ميتين':200,'تلاتمية':300,'تلتماية':300,'تلاتمائة':300,'اربعمية':400,'خمسمية':500,'ستمبة':600,'ستمية':600,'ستماية':600,'تمانماية':800,'سبعماية':700,'تسعماية':900,'اربعماية':400,'خمسماية':500,'تلاتماية':300,'ميتماية':200,'تمنمية':800,'تمنمائة':800,'تسعمية':900,'الف':1000,'ألف':1000,'الفين':2000,'مليونين':2000000,'مليارين':2000000000,'تمنين':80,
 'عشرين':20,'تلاتين':30,'اربعين':40,'خمسين':50,'ستين':60,'سبعين':70,'تمانين':80,'تسعين':90,
 'ست':6,'سبع':7,'تمان':8,'تسع':9,'تلات':3,'اربع':4,'خمس':5,'واحدة':1,'عشرة':10,'حداشر':11,'احداشر':11,'اتناشر':12,'اثناشر':12,'تمنتاشر':18,'تمانتاشر':18,'تلاتاشر':13,'اربعتاشر':14,'خمستاشر':15,'ستاشر':16,'سبعتاشر':17,'تسعتاشر':19,
 'اتنين':2,'تلاتة':3,'اربعة':4,'خمسة':5,'ستة':6,'سبعة':7,'تمانية':8,'تسعة':9,'واحد':1};
const MIDDLE_QA=new Set(['الصيف','الشتا','الشتاء','الشهر','السنة','السنه','الليل','النهار','الطريق','الترعة','الحقل','اليوم','الموسم','النوبة','الرحلة','الفصل','الاسبوع']);
const TOL=0.02;               // تسامح نسبة: الكلام بيقرّب (182 مقابل «مية وتمنين» = 1.1%)
const SCALES=[1,100,1e3,1e6,1e9,0.01,0.001]; // تكافؤ المقاس: 96 سنتيمتر على الشاشة = 0.96 متر · 5 مليون سنة = 5
const digitsIn=t=>toLatin(t).match(/\d[\d.,]*/g)?.map(x=>parseFloat(x.replace(/,/g,'')))||[];
const norm=n=>Number(n).toString();

function wordsToNumbers(text){
  // الأسعار: عملة + كسر + سنت/قرش · «دولارين واتنين وتلاتين سنت» = 2.32 · «خمسة وعشرين سنت» = 0.25
  // «سنت» لازم تكون كلمة كاملة: «سنتيمتر» مش سنتات
  const CURV={'دولارين':2,'دولار':1,'جنيهين':2,'جنيه':1,'يورو':1,'ريال':1};
  const val0=w=>{let x=String(w).replace(/[أإآ]/g,'ا'); for(let n=0;n<3;n++){ if(x in NUMWORDS) return NUMWORDS[x]; if(!/^[ولبفك]/.test(x)) break; x=x.slice(1);} return null;};
  const sumPh=ph=>{let v=0,hit=false; for(const w of ph.split(/\s+/)){ const x=val0(w); if(x!=null){v+=x;hit=true;} } return hit?v:null;};
  const pre=[];
  let T=String(text).replace(/[،؛]/g,' قطع ');   // كلمة عربية: «CUT» كانت بتتشال في التنظيف
  // النقطة/النقطتين/الشرطة المائلة حدود كمان — إلا لو بين رقمين (0.4 · 11:30)
  T=T.replace(/(?<![\d\u0660-\u0669])[.:\/](?![\d\u0660-\u0669])/g,' قطع ');   // حد جملة: بيفصل رقم عن رقم، وبيمنع تكملة الكسر
  // «بوصة ونص» = 1.5 · «سنتين ونص» = 2.5 (الوحدة قبل «ونص» بتدي الواحد الضمني)
  const NOSF='(?:ونص|ونصف)(?!\\s+(?:ال)?(?:صيف|شتا|شتاء|طريق|حقل|يوم|موسم|نوبة|فصل|اسبوع|شهر|سنة|سنه|ليل|نهار)(?![\\u0621-\\u064A]))';
  T=T.replace(new RegExp('(^|[\\s،])(بوصة|قدم|متر|سنة|سنه|ساعة|ميل|ياردة|رطل|مل|سنتيمتر|شهر|قيراط)\\s+'+NOSF,'g'),(m,p1,u)=>p1+'واحد ونص '+u);
  T=T.replace(new RegExp('(^|[\\s،])(بوصتين|سنتين|ساعتين|قدمين|مترين)\\s+'+NOSF,'g'),(m,p1,u)=>p1+'اتنين ونص '+u);
  // الأجزاء من الألف: «سبعتاشر ونص من الألف» = 0.0175 · «بعشرين من الألف» = 0.020
  T=T.replace(/([\u0621-\u064A]+(?:\s+و[\u0621-\u064A]+)*)\s+من\s+(?:ال)?[اأ]لف(?![\u0621-\u064A])/g,(m,ph)=>{
    const v=sumPh(ph); if(v==null) return m;
    pre.push(+(v/1000).toFixed(6)); return ' '; });
  // «حاجة واحدة» · «أي واحدة» تعبير مش رقم («بثانية واحدة» = 1 تفضل زي ما هي)
  T=T.replace(/(حاجة|أي|اي)\s+واحدة(?!\s*(?:وعشرين|وتلاتين|واربعين|وخمسين|وستين|وسبعين|وتمانين|وتسعين))/g,'$1');
  // «تلات مية» = 300 · «تمان مية ألف» = 800000: العدد قبل «مية» بيتحول لكلمة المية المركبة
  T=T.replace(/(^|[\s،:]|و)(اتنين|تلات|اربعة|اربع|خمس|ست|سبع|تمان|تمانية|تسع|تسعة|واحد)\s+مية(?![\u0621-\u064A])/g,(m,p1,w)=>{
    const H={'اتنين':'ميتين','تلات':'تلاتمية','اربعة':'اربعمية','اربع':'اربعمية','خمس':'خمسمية','ست':'ستمية','سبع':'سبعمية','تمان':'تمنمية','تمانية':'تمنمية','تسع':'تسعمية','تسعة':'تسعمية','واحد':'مية'};
    return p1+(H[w]||w); });
  // كسور الأثمان والأرباع: «تلاتة أثمان» = 0.375 · «واحد وتلاتة أثمان» = 1.375 · «واحد وثمن» = 1.125
  T=T.replace(/([\u0621-\u064A]+)\s+و?([\u0621-\u064A]+)\s+(أثمان|اتمان|أرباع|ارباع)(?![\u0621-\u064A])/g,(m,a,b,den)=>{
    const A=sumPh(a),B=sumPh(b); if(A==null||B==null) return m;
    const d=/أرباع|ارباع/.test(den)?4:8; pre.push(+(A+B/d).toFixed(3)); return ' '; });
  T=T.replace(/([\u0621-\u064A]+)\s+(أثمان|اتمان|أرباع|ارباع)(?![\u0621-\u064A])/g,(m,a,den)=>{
    const A=sumPh(a); if(A==null) return m;
    const d=/أرباع|ارباع/.test(den)?4:8; pre.push(+(A/d).toFixed(3)); return ' '; });
  T=T.replace(/([\u0621-\u064A]+)\s+و?ثمن(?![\u0621-\u064A])/g,(m,a)=>{
    const A=sumPh(a); if(A==null) return m; pre.push(+(A+0.125).toFixed(3)); return ' '; });
  // العملة بعدد قبلها: «اتنين دولار وتلاتة وستين سنت» = 2.63 · «بتلاتة دولار وأربعتاشر سنت» = 3.14
  T=T.replace(/([\u0621-\u064A]+(?:\s+و[\u0621-\u064A]+)*)\s+(?:ب)?(دولار|جنيه|يورو|ريال)\s+و?([\u0621-\u064A]+(?:\s+و[\u0621-\u064A]+)*)\s+(سنت|قرش)(?![\u0621-\u064A])/g,(m,ph,cur,mid)=>{
    const b=sumPh(ph); const v=sumPh(mid);
    if(b==null||v==null||v>=100) return m;
    pre.push(+(b+v/100).toFixed(2)); return ' '; });
  T=T.replace(/(?:ب)?(دولارين|دولار|جنيهين|جنيه|يورو|ريال)\s+و?([\u0621-\u064A]+(?:\s+و[\u0621-\u064A]+)*)\s+(سنت|قرش)(?![\u0621-\u064A])/g,(m,cur,mid)=>{
    const b=CURV[cur]; const v=sumPh(mid); if(b==null||v==null) return m;
    pre.push(+(b+v/100).toFixed(2)); return ' '; });
  T=T.replace(/(^|[^\u0621-\u064A])([\u0621-\u064A]+(?:\s+و[\u0621-\u064A]+)*)\s+(سنت|قرش)(?![\u0621-\u064A])/g,(m,p1,mid)=>{
    const v=sumPh(mid); if(v==null||v>=100) return m;
    pre.push(+(v/100).toFixed(2)); return p1+' '; });
  T=T.replace(/(?:ب)?(دولارين|دولار|جنيهين|جنيه|يورو|ريال)\s+و([\u0621-\u064A]+(?:\s+و[\u0621-\u064A]+)*)/g,(m,cur,mid)=>{
    const b=CURV[cur]; const v=sumPh(mid); if(b==null||v==null||v>=100) return m;
    pre.push(+(b+v/100).toFixed(2)); return ' '; });
  // جمع المركّب ومضاعفاته: «ألف وستمبة وخمسين» = 1650 · «مية وخمسة وتلاتين ألف» = 135000
  // X وحدة وY = عشري: مية تلاتة وخمسين متر وستين = 153.6
  const UNITS='متر|مترا|قدم|بوصة|سنة|سنه|كيلومتر|كيلو|سنتيمتر|ملليمتر|مم|سم|لتر|كجم|طن|ميل|ياردة';
  T=T.replace(new RegExp('([\u0621-\u064A]+(?:\\s+و[\u0621-\u064A]+)*)\\s+('+UNITS+')\\s+و([\u0621-\u064A]+)','g'),(m,a,u,b)=>{ const chk=wordsToNumbers(a); return chk.length? a+' فاصلة '+b+' '+u : m; });
  T=T.replace(new RegExp('(^|[^\u0621-\u064A])(?:'+UNITS+')\\s+و([\u0621-\u064A]+)','g'),(m,p1,b)=>{ if(b==='احد') return m; return p1+' واحد فاصلة '+b+' متر'; });
  T=T.replace(/وفاصلة/g,' فاصلة ');
  T=T.replace(new RegExp('([\u0621-\u064A]+(?:\\s+(?:و)?[\u0621-\u064A]+)*?)\\s+من\\s+(عشرة|مية|مائة|ألف|الف)(?![\u0621-\u064A])','g'),(m,ph,d)=>{
    const div=(/عشرة/.test(d))?10:(/مية|مائة/.test(d))?100:1000;
    let nums=wordsToNumbers(ph), rest='';
    if(nums.length>1 && /فاصلة/.test(ph)){
      const ws=ph.split(/\s+/);
      nums=wordsToNumbers(ws[ws.length-1]);
      rest=ws.slice(0,-1).join(' ')+' ';   // الأرقام اللي قبل «من» تفضل في النص
    }
    let v=null;
    if(nums.length===1) v=nums[0]/div;
    else if(nums.length===2 && nums[1]<10) v=nums[0]+nums[1]/10;
    if(v==null) return m;
    pre.push(+v.toFixed(6)); return rest;
  });
  const W=T.split(/[^\u0621-\u064A]+/).filter(Boolean).map(w=>w.replace(/[أإآ]/g,'ا'));
  const MUL={'الف':1000,'الاف':1000,'تلاف':1000,'الفين':2000,'مليون':1e6,'مليونين':2e6,'مليار':1e9,'مليارين':2e9};
  const DIG={'صفر':0,'واحد':1,'اتنين':2,'تلاتة':3,'ثلاثة':3,'اربعة':4,'خمسة':5,'ستة':6,'سبعة':7,'تمانية':8,'ثمانية':8,'تسعة':9};
  const val=val0;
  const MIDDLE=MIDDLE_QA;
  // «فاصلة» في أول الرقم من غير عدد قبلها = صفر فاصلة: «في فاصلة صفر خمسة وتلاتة» = 0.053
  for(let k=W.length-1;k>=0;k--){
    if(W[k]==='فاصلة' && !W.slice(0,k).some(w=>val(w)!=null) && !(k>0 && val(W[k-1])===0)) W.splice(k,0,'صفر');
  }
  const out=[...pre]; let i=0;
  while(i<W.length){
    let total=0,cur=0,j=i,parts=0,scaled=false,yearFold=false;
    while(j<W.length){
      const bare=W[j].replace(/^[ولبفك]+/,'');
      // «نص الصيف» · «نص الطريق» = وسط، مش 0.5
      if((bare==='نص'||bare==='ربع') && j+1<W.length && MIDDLE.has(W[j+1].replace(/^و/,''))){ break; }
      const v=val(W[j]);
      if(v==null) break;
      if(parts>0){
        // «و» بتجمع في رقم واحد بس لو المقادير نازلة (مية وتمانين = 180)
        // أو مركّب (خمسة وعشرين = 25). غير كده دي قايمة أرقام: خمسين وأربعين = [50,40]
        const tier=x=>x>=1000?4:x>=100?3:x>=10?2:1;
        const tv=tier(v), tp=(cur===0&&total>0)?tier(total):tier(cur);
        if(v<1){ cur+=v; }                                  // كسر بيلزق: اتنين وربع = 2.25
        else if(tp===1 && tv===2 && cur<=9){ cur=v+cur; }   // مركّب: خمسة وعشرين = 25
        else if(tv<tp){
          // «خمسة وتلاتين وسبعة وعشرين» = 35 و27: آحاد بعده عشرات يبدأ رقم جديد مش جمع
          const nx=(j+1<W.length)?val(W[j+1]):null;
          // نهاية نطاق السنة: «وخمسين» بعد 1949 = 1950، مش جمع (1999)
          if(yearFold && total+cur>=1000 && total+cur<=2100 && v<100 && /^و/.test(W[j])) break;
          if(cur>=10 && cur%10>=1 && cur%10<=9 && nx!=null && nx>=20 && nx<=90 && nx%10===0){
            // نطاق سنة: «ألف وتسعمية وتسعة وأربعين» = 1949 مش 1909 + 40
            if(total+cur>=1000 && total+cur<=2100){ yearFold=true; }
            else break;
          }
          cur+=v; }                                          // نازل: مية وتمانين = 180
        else break;                                         // قايمة: خمسين وأربعين
        parts++; j++;
      } else { cur+=v; parts++; j++; }
      // «خمسة عشر» = 15 · «سبعة عشر» = 17 (المركّب من 11 لـ19)
      if(cur>=3 && cur<=9 && j<W.length && (W[j]==='عشر'||W[j]==='عشرة')){ cur+=10; j++; }
      // كسر عشري منطوق: «واحد فاصلة ستة وخمسين» = 1.56
      if(j<W.length && W[j]==='فاصلة'){
        // بعد «فاصلة» الرن كله جزء عشري واحد: أرقام مفردة («تسعة أربعة تلاتة» = 943)
        // أو عدد كامل («مية وخمسة وعشرين» = 425). بنعيد تفكيك الرن كأرقام ونلزقهم.
        let k=j+1, fracTxt='', frac='';
        while(k<W.length){
          const w=W[k];
          if(val(w)==null && w!=='عشر' && w!=='عشرة') break;
          const wv=val(w);
          const isTens=wv!=null && wv>=20 && wv<=90 && wv%10===0;
          const isConj=/^و/.test(w) && val(w.slice(1))!=null;   // «واحد» مش واو عطف
          if(isConj && frac.length<2 && !isTens) break;
          if(/^ل/.test(w) && val(w.slice(1))!=null) break;      // «لخمسة» حدّ جديد، مش جزء عشري
          fracTxt = fracTxt ? fracTxt+' '+w : w; k++;
          frac = wordsToNumbers(fracTxt).map(n=>String(n)).join('');
        }
        if(frac) cur=parseFloat((Math.trunc(cur)+'.'+frac));
        j=k;
      }
      if(j<W.length && MUL[W[j]] && (cur===0 || cur<1000)){ total+=(cur||1)*MUL[W[j]]; cur=0; j++; parts++; scaled=true; }
      if(!(j<W.length && /^و/.test(W[j]))){
        // «مية تلاتة وخمسين» = 153 · «ميتين تلاتة» = 203 (مية بعدها آحاد من غير «و»)
        const nxt=val(W[j]);
        const hv=(cur===0?total:cur);
        const hundredsish=hv>=100 && hv<1000 && hv%100===0;
        if(!(nxt!=null && nxt>0 && nxt<100 && hundredsish)) break;
      }
    }
    if(parts===0){ i++; continue; }
    total+=cur;
    // «مية» لوحدها في العامية = مية الشرب، مش ١٠٠
    if(parts===1 && !scaled && /^[ولبف]*مية$/.test(W[i])){ i=j; continue; }
    out.push(total); i=j;
    // نهاية نطاق السنة: «وخمسين» بعد 1949 = 1950 (نفس القرن)
    if(yearFold && total>=1000 && total<=2100){
      const nn=val(W[j]||'');
      if(nn!=null && nn>0 && nn<100 && /^و/.test(W[j]||'')){ out.push(Math.floor(total/100)*100+nn); i=++j; }
    }
  }
  return out;
}

// أرقام مشهد واحد: اللي بيتقال + القيم بالمتر (للمقارنة مع شاشة بالوحدات التانية)
function voNumbers(vo){
  const FRAC=[['واحد فاصلة اتنين',1.2],['نصف ملليمتر',0.5],['نص متر',0.5],
              ['خمسة عشر في المية',0.15],['ستة من عشرة',0.6],['تمنية في المية',8],
              ['جزء من عشرين',0.05],['جزء من عشرة',0.1]];
  const nw=w=>{ if(!w) return null; const s0=String(w).replace(/[أإآ]/g,'ا');
    if(s0 in NUMWORDS) return NUMWORDS[s0];
    const s1=s0.replace(/^و/,'');
    return (s1 in NUMWORDS)?NUMWORDS[s1]:null; };
  const phraseVal=str=>{ let v=0,hit=false;
    for(const w0 of String(str).split(/\s+/)){ let w=String(w0).replace(/[أإآ]/g,'ا');
      if(!(w in NUMWORDS)) w=w.replace(/^و/,'');
      if(w in NUMWORDS){ v+=NUMWORDS[w]; hit=true; } }
    return hit?v:null; };
  const metres=[];
  const pushM=v=>{ if(v!=null&&isFinite(v)) metres.push(+v.toFixed(3)); };
  const mapped=[];
  let T=String(vo);
  // المركّب: «متر وواحد وتلاتين سنتيمتر» = 1.31 · «اتنين متر وتلاتين سنتيمتر» = 2.30
  T=T.replace(/([\u0621-\u064A]+)\s+متر\s+و([\u0621-\u064A]+(?:\s+و[\u0621-\u064A]+)*)\s+سنتيمتر/g,(m,a,b)=>{
    const x=phraseVal(a),y=phraseVal(b); if(y==null) return m;
    const v=+((x!=null?x:1)+y/100).toFixed(3); pushM(v); mapped.push(v); return ' ';});
  T=T.replace(/متر\s+و([\u0621-\u064A]+(?:\s+و[\u0621-\u064A]+)*)\s+سنتيمتر/g,(m,b)=>{
    const y=phraseVal(b); if(y==null) return m;
    const v=+(1+y/100).toFixed(3); pushM(v); mapped.push(v); return ' ';});
  // الكسر بيلزق في الوحدة اللي قبله: «متر ونص» = 1.5 · «متر وربع» = 1.25
  T=T.replace(/ربع\s+واحد/g,()=>{mapped.push(0.25);return ' ';});
  T=T.replace(/متر\s+ونص/g,()=>{pushM(1.5);mapped.push(1.5);return ' ';});
  T=T.replace(/متر\s+وربع/g,()=>{pushM(1.25);mapped.push(1.25);return ' ';});
  T=T.replace(/متر\s+كامل/g,()=>{pushM(1);mapped.push(1);return ' ';});
  // القيم بالمتر للوحدات الأصغر: «96 سنتيمتر» = 0.96 · «75 مم» = 0.075
  // (النص ما بيتشالش — الرقم المنطوق بيفضل زي ما هو، والقيمة بالمتر بتتسجل لوحدها)
  const valOf=ph=>{ const v=phraseVal(ph); if(v!=null) return v; const d=digitsIn(ph); return d.length?d[0]:null; };
  const TL=toLatin(T);
  for(const mm2 of TL.matchAll(/([\u0621-\u064A0-9.]+(?:\s+و[\u0621-\u064A]+)*)\s+سنتيمتر/g)){
    const x=valOf(mm2[1]); if(x!=null) pushM(x/100);
  }
  for(const mm2 of TL.matchAll(/([\u0621-\u064A0-9.]+(?:\s+و[\u0621-\u064A]+)*)\s+(?:ملليمتر|مليمتر)(?![\u0621-\u064A])/g)){
    const x=valOf(mm2[1]); if(x!=null) pushM(x/1000);
  }
  // «مم» لوحدها كلمة (مش جوه «ممكن»)
  for(const mm2 of TL.matchAll(/([\u0621-\u064A0-9.]+)\s+مم(?![\s]*[\u0621-\u064A])/g)){
    const x=valOf(mm2[1]); if(x!=null) pushM(x/1000);
  }
  // الاختصار «سم» (بأرقام عربي أو لاتيني)
  for(const mm2 of TL.matchAll(/([\u0621-\u064A0-9.]+)\s+سم(?![\s]*[\u0621-\u064A])/g)){
    const x=valOf(mm2[1]); if(x!=null) pushM(x/100);
  }
  let vo2=T;
  // النطاقات: «بين واحد واتنين» = ١ و٢، مش مجموعهم ٣
  const rangeRx=/بين\s+([\u0621-\u064A]+)\s+و([\u0621-\u064A]+)/g;
  let rm; while((rm=rangeRx.exec(T))){
    const a=nw(rm[1]), b=nw(rm[2]);
    if(a!=null&&b!=null){ mapped.push(a,b); vo2=vo2.split(rm[0]).join(' '); }
  }
  FRAC.forEach(([ph,v])=>{ if(vo2.includes(ph)){ mapped.push(v); vo2=vo2.split(ph).join(' '); } });
  const spoken=new Set([...digitsIn(vo),...wordsToNumbers(vo2),...mapped]);
  // «نص» كسر إلا لو بمعنى «وسط» (نص الصيف · نص الطريق)
  { const mm=/(^|\s)نص\s+([\u0621-\u064A]+)/.exec(vo); if(mm && !MIDDLE_QA.has(mm[2])) spoken.add(0.5); }
  return {spoken, metres};
}

const UNITMAP=[
  [/mg\s*\/\s*l|مليجرام لكل لتر|مليجرام\/لتر/i,'mg/l'],
  [/m\s*\u00B3\s*\/\s*day|متر مكعب في اليوم/i,'m3/day'],
  [/m\s*\u00B3|متر مكعب/i,'m3'],
  [/m\s*\u00B2|متر مربع/i,'m2'],
  [/km\s*\u00B2|كيلومتر مربع/i,'km2'],
  [/mm\s*\/\s*year|ملليمتر في السنة|مم في السنة/i,'mm/year'],
  [/mm\s*\/\s*day|ملليمتر في اليوم|مم في اليوم/i,'mm/day'],
  [/\bmm\b|ملليمتر|(?<![\u0621-\u064A])مم(?!([\u0621-\u064A]))/i,'mm'],
  [/\bkm\b|كيلومتر/i,'km'],
  [/\bcm\b|سنتيمتر/i,'cm'],
  [/m\s*\/\s*(yr|year)/i,'/year'],
  [/\/\s*year|في السنة/i,'/year'],
  [/\/\s*day|في اليوم/i,'/day'],
  [/\bm\b|(?<![\u0621-\u064A])متر(?!([\u0621-\u064A]|\s*(مكعب|مربع)))/i,'m']
];
const unitsIn=t=>{const out=new Set();UNITMAP.forEach(([rx,c])=>{if(rx.test(t))out.add(c);});return out;};
// المقاييس المسموحة: 100 و1000 بس لما وحدة الصوت ووحدة الشاشة مختلفين فعلًا
// \b مش بيفصل بين حروف عربية، فبنشيل الوحدات الأطول الأول
function unitKinds(t){
  const s0=String(t);
  const cm=/سنتيمتر|\bcm\b/i.test(s0);
  const mm=/ملليمتر|مليمتر|\bmm\b|(^|\s)مم(\s|$)/i.test(s0);
  const rest=s0.replace(/سنتيمتر|ملليمتر|مليمتر/g,' ');
  const m=/متر|\bm\b/i.test(rest);
  return {cm:cm,mm:mm,m:m};
}
function scalesFor(voText,scrText){
  const A=unitKinds(voText), B=unitKinds(scrText);
  const out=[1,1e6,1e9];
  if((A.cm&&B.m)||(A.m&&B.cm)) out.push(100,0.01);
  if((A.mm&&B.m)||(A.m&&B.mm)) out.push(1000,0.001);
  if((A.cm&&B.mm)||(A.mm&&B.cm)) out.push(10,0.1);
  return out;
}

// رقم مقرّب على الشاشة لرقم بوحدة تانية = نفس الحاجة (96 سم = 0.96 متر)
const near=(n,arr,scales)=>arr.some(x=>(scales||[1,1e6,1e9]).some(k=>Math.abs(n-x*k)<=TOL*Math.max(Math.abs(x*k),1e-9)));

// قراءات محتملة للنص: الصيغة الغامضة «X وY من عشرة» ليها قراءتين
function readings(text){
  const out=[];
  const re=new RegExp('([\u0621-\u064A]+(?:\\s+(?:و)?[\u0621-\u064A]+)*?)\\s+من\\s+(عشرة|مية|مائة|ألف|الف)(?![\u0621-\u064A])');
  const m=String(text).match(re);
  if(m){
    const div=(/عشرة/.test(m[2]))?10:(/مية|مائة/.test(m[2]))?100:1000;
    const nums=wordsToNumbers(m[1]);
    if(nums.length===2 && nums[1]<10 && div===10){
      out.push([nums[0]+nums[1]/10]);
      out.push([nums[0], nums[1]/10]);
    }
  }
  if(!out.length) out.push(wordsToNumbers(text));
  return out;
}

module.exports={readings,toLatin,digitsIn,norm,near,unitsIn,scalesFor,UNITMAP,NUMWORDS,MIDDLE_QA,SCALES,TOL,wordsToNumbers,voNumbers};
