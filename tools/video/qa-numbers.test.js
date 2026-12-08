// qa-numbers.test.js — اختبار المفكك نفسه. كل حالة هنا اتكسرت مرة في حلقة حقيقية.
// usage: node qa-numbers.test.js   (وبيتشغّل أوتوماتيك جوه qa.js)
const {wordsToNumbers,voNumbers,near,digitsIn}=require('./numbers.js');

const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const T=[];

// --- أرقام منطوقة ---
T.push(['«مية وتمانين» = 180', wordsToNumbers('مية وتمانين'), [180]]);
T.push(['«تسعمية» = 900', wordsToNumbers('تسعمية'), [900]]);
T.push(['«تسعة وخمسين مليون وتسعمية وتمانين ألف» = 59980000',
        wordsToNumbers('تسعة وخمسين مليون وتسعمية وتمانين ألف'), [59980000]]);
T.push(['«مية» لوحدها = مية الشرب مش 100', wordsToNumbers('شربت مية'), []]);
T.push(['«تلتماية وتسعين» = 390 بس (مفيش 90 زيادة)', wordsToNumbers('تلتماية وتسعين'), [390]]);
T.push(['«مية وتسعين» = 190 بس (مفيش 90 زيادة)', wordsToNumbers('مية وتسعين'), [190]]);
T.push(['«الف وستمبة وخمسين» = 1650', wordsToNumbers('الف وستمبة وخمسين'), [1650]]);
T.push(['«مية وخمسة وتلاتين ألف» = 135000', wordsToNumbers('مية وخمسة وتلاتين ألف'), [135000]]);
T.push(['«اتنين وربع» = 2.25', wordsToNumbers('اتنين وربع'), [2.25]]);
T.push(['«واحد فاصلة ستة وخمسين» = 1.56', wordsToNumbers('واحد فاصلة ستة وخمسين'), [1.56]]);
T.push(['«دولارين واتنين وتلاتين سنت» = 2.32', wordsToNumbers('دولارين واتنين وتلاتين سنت'), [2.32]]);
T.push(['«خمسة وعشرين سنت» = 0.25', wordsToNumbers('خمسة وعشرين سنت'), [0.25]]);
T.push(['«سنتيمتر» مش سنتات: «ستة وتسعين سنتيمتر» = 96',
        wordsToNumbers('ستة وتسعين سنتيمتر'), [96]]);

// --- مشهد كامل: اللي بيتقال ---
const sp=vo=>[...voNumbers(vo).spoken];
T.push(['«متر ونص» = 1.5 مش 0.5', sp('عمق متر ونص تقريبًا').includes(1.5), true]);
T.push(['«متر ونص» مفيش 0.5 لوحده', sp('عمق متر ونص تقريبًا').includes(0.5), false]);
T.push(['«متر وربع» = 1.25', sp('متر وربع').includes(1.25), true]);
T.push(['«خمسة ونص سنتيمتر» = 5.5', sp('خمسة ونص سنتيمتر').includes(5.5), true]);
T.push(['«متر وواحد وتلاتين سنتيمتر» = 1.31', sp('متر وواحد وتلاتين سنتيمتر').includes(1.31), true]);
T.push(['«اتنين متر وتلاتين سنتيمتر» = 2.3', sp('اتنين متر وتلاتين سنتيمتر').includes(2.3), true]);
T.push(['«بين واحد واتنين» = 1 و2 مش 3', sp('بين واحد واتنين').filter(x=>x===3).length, 0]);
T.push(['«بين واحد واتنين» فيها 1 و2', [1,2].every(v=>sp('بين واحد واتنين').includes(v)), true]);
T.push(['«نص الطريق» مش 0.5', sp('نص الطريق').includes(0.5), false]);
T.push(['«تلتماية وتسعين» في مشهد = 390 بس', sp('طلع تلتماية وتسعين').filter(x=>x===90).length, 0]);

// --- تكافؤ الوحدات على الشاشة ---
T.push(['96 سم على الشاشة = 0.96 متر منطوق', near(96,[0.96]), true]);
T.push(['0.96 متر على الشاشة = 96 منطوق', near(0.96,[96]), true]);
T.push(['33 مم على الشاشة = 0.033 منطوق', near(33,[0.033]), true]);
T.push(['45 سم على الشاشة = 0.45 منطوق', near(45,[0.45]), true]);
T.push(['رقم مش موجود مش بيتطابق', near(42,[0.45,96]), false]);

function runNumberTests(){
  return T.filter(([,got,want])=>!eq(got,want)).map(([name,got,want])=>`${name} → طلع ${JSON.stringify(got)} والمتوقع ${JSON.stringify(want)}`);
}
module.exports={runNumberTests,cases:T};

if(require.main===module){
  const bad=runNumberTests();
  T.forEach(([name,got,want])=>{
    const okk=eq(got,want);
    console.log(`  ${okk?'✓':'✗'} ${name}${okk?'':` → ${JSON.stringify(got)} ≠ ${JSON.stringify(want)}`}`);
  });
  console.log(`  ${bad.length?'FAIL':'PASS'} — ${bad.length} حالة من ${T.length}`);
  process.exit(bad.length?1:0);
}
