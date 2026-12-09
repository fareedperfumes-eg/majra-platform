// qa-text.js <ep> — بوابة نصية على اللي اترسم فعلًا (مش على النص المكتوب في الـhtml).
// (١) رقمين بينهم «/» وعليهم مسافات = FAIL (بيرسموا معكوسين: «15 / 20» بتطلع «20 / 15»).
// (٢) «<» أو «>» أو «≤» أو «≥» في أي نص = FAIL (بتتقرا مقلوبة). الشرط مش محصور في نص عربي
//     لأن العيب اللي اتلقى كان «d60/d10 < 10» — لاتيني بالكامل وبرضه بيتقلب.
// (٣) سطر فيه لاتيني/رموز ومش ملفوف في عزل LRI..PDI (\u2066…\u2069) = WARN.
// الاستدعاء: node tools/video/qa-text.js <ep>   ·  خروج 1 لو فيه FAIL.
const puppeteer=require('puppeteer-core');
(async()=>{
 const ep=process.argv[2]; const V=__dirname;
 const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']});
 const p=await b.newPage(); await p.setViewport({width:1920,height:1080});
 await p.goto('file://'+`${V}/videos/${ep}.html`,{waitUntil:'networkidle0'});
 await p.evaluate(async()=>{await document.fonts.ready;});
 const res=await p.evaluate(()=>{
   const AR=/[\u0600-\u06FF]/;
   const WRAP=/^\u2066[\s\S]*\u2069$/;
   const CMP=/[<>\u2264\u2265]/;
   const P=CanvasRenderingContext2D.prototype;
   const o={fillText:P.fillText};
   let txts=[];
   P.fillText=function(t,x,y,maxW){
     txts.push({t:String(t),x:Math.round(x),y:Math.round(y)});
     return o.fillText.apply(this,arguments);};
   const rep=[];
   for(let si=0;si<SCENES.length;si++){
     txts=[];
     window.renderFrame(si,(SCENES[si].dur||6)*0.95);
     for(const k of txts){
       const plain=k.t.replace(/[\u2066\u2069]/g,'');
       const slash=/\d\s*\/\s*\d/.exec(plain);
       if(slash && /\s/.test(slash[0]))
         rep.push({s:si+1,kind:'slash',t:plain.slice(0,50)});
       if(CMP.test(plain))
         rep.push({s:si+1,kind:'cmp',t:plain.slice(0,50)});
       if(/[A-Za-z]|[=+\u2212\u00D7\u00F7]/.test(plain) && !WRAP.test(k.t))
         rep.push({s:si+1,kind:'warn',t:plain.slice(0,50)});
     }
   }
   return rep;
 });
 await b.close();
 const fail=res.filter(r=>r.kind!=='warn');
 const warn=res.filter(r=>r.kind==='warn');
 console.log(JSON.stringify(fail));
 if(warn.length) console.error(`  ! تحذير: ${warn.length} نص فيه لاتيني/رموز مش ملفوف في عزل — مش فشل`);
 process.exit(fail.length?1:0);
})().catch(e=>{console.error('ERR',e.message);process.exit(2);});
