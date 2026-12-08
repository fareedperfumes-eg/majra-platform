# -*- coding: utf-8 -*-
# v2: الجريان والفرشة والردم من 177/192/252 + الغطاء وعرض الخندق والفصل ومقاومة الدفع من 151. المحتوى مثبت هنا بالكامل.
import json

EP = json.loads(r'''{
 "id": "ex-s1-e9",
 "n": 9,
 "title": {
  "ar": "تركيب خطوط الأنابيب: الجريان والغطاء ومقاومة الدفع",
  "en": "Pipeline installation: flow, cover and thrust restraint"
 },
 "idea": {
  "ar": "الماسورة بتتحكم بحاجتين: قدرتها على تمرير التصريف، واللي بيتعمل حواليها في الخندق. والقدرة بتتحسب من الطول والقطر والخشونة، والحماية من الغطاء وعرض الخندق والفرشة والردم ومقاومة الدفع.",
  "en": ""
 },
 "minutes": 14,
 "units": [
  {
   "code": "20-09",
   "title": "تركيب خطوط الأنابيب",
   "part": true
  }
 ],
 "material": [
  {
   "n": 177,
   "title": "NRCS NEH Part 634 Ch.4 «Pipe Flow» — فبراير 2022 — ص 634-4.1 إلى 634-4.5",
   "topic": ""
  },
  {
   "n": 192,
   "title": "USACE TM 5-818-4 «Backfill for Subsurface Structures» — 1983 — الباب 2 — ص 2-4 إلى 2-6",
   "topic": ""
  },
  {
   "n": 252,
   "title": "UFGS 31 00 00 «Earthwork» — USACE، أغسطس 2023 — ص 28 إلى 35",
   "topic": ""
  },
  {
   "n": 151,
   "title": "UFC 3-230-01 «Water Storage and Distribution» — 2018، تغيير 3 في 2021 — §5-7 ص 24 إلى 25 · §5-8 ص 26",
   "topic": ""
  }
 ],
 "topic": "",
 "poster": "",
 "video": "",
 "audio": "",
 "status": "available",
 "transcript": [
  {
   "t": "h",
   "ar": "مصطلحات الحلقة",
   "en": "Episode terms"
  },
  {
   "t": "ul",
   "items": [
    {
     "ar": "الجريان في أنبوب ممتلئ (full pipe flow): جريان في مقطع مقفول مليان مية، والسطح الحر مش موجود.",
     "en": "full pipe flow"
    },
    {
     "ar": "الميل الطاقي (energy slope): نسبة فقد الطاقة إلى طول الأنبوب.",
     "en": "energy slope"
    },
    {
     "ar": "معامل خشونة Manning (Manning's roughness coefficient): رقم بيوصف مقاومة سطح الماسورة للجريان.",
     "en": "Manning's roughness coefficient"
    },
    {
     "ar": "الفرشة (bedding): طبقة ركام منتظم تحت الماسورة بتنقل الحمل للتربة بالتساوي.",
     "en": "bedding"
    },
    {
     "ar": "قماش الفلتر (filter fabric): طبقة بتفصل الركام عن التربة الناعمة وتمنع انتقال الحبيبات.",
     "en": "filter fabric"
    },
    {
     "ar": "اختبار هيدروستاتيكي (hydrostatic test): اختبار بضغط مية أعلى من ضغط التشغيل للتأكد من إحكام الخط.",
     "en": "hydrostatic test"
    },
    {
     "ar": "مقاومة الدفع (thrust restraint): منع الماسورة من إنها تتزحلق أو تنفصل عند تغيير اتجاه الجريان.",
     "en": "thrust restraint"
    },
    {
     "ar": "كتلة الدفع (thrust block): خرسانة بتتحط ورا الكوع أو المحبس لتمتص قوة الدفع في التربة.",
     "en": "thrust block"
    }
   ]
  },
  {
   "t": "h",
   "ar": "الجريان وحساب الفقد",
   "en": "Flow and friction loss"
  },
  {
   "t": "p",
   "ar": "أنبوب ممتلئ سرعته بتتحسب من الميل الطاقي وقطر الماسورة وخشونة السطح. والثابت 1.486 في النظام الإنجليزي و1.0 في الدولي، ومساحة المقطع πD²/4 ونصف القطر الهيدروليكي D/4.",
   "en": ""
  },
  {
   "t": "p",
   "ar": "مثال الدليل: أنبوب 3.0 in طوله 100 ft بيفقد 10 ft ومعامل خشونته 0.015، تصريفه 0.24 cfs وسرعته 4.84 ft/sec. وخط 24 in طوله 1500 ft بيصرف 10 cfs بيفقد 3.9 ft. الفقد بيكبر مع الطول.",
   "en": ""
  },
  {
   "t": "h",
   "ar": "الخندق والفرشة",
   "en": "Trench and bedding"
  },
  {
   "t": "p",
   "ar": "قاع الخندق بيتنضف من أي حجر أكبر من 75 mm، وركام الفرشة أقصاه 25 mm لكل 300 mm من قطر الماسورة. وقماش الفلتر: حجر أكبر من 50 mm بيتشال، والتراكب 1 m على الأقل.",
   "en": ""
  },
  {
   "t": "h",
   "ar": "الردم حول الماسورة",
   "en": "Backfill around the pipe"
  },
  {
   "t": "p",
   "ar": "أقل عمق ردم مدموك تحت المنشأ 18 inches. والردم المتماسك اللي رطوبته أقل من المثلى بـ3 أو 4 percentage points بيهبط هبوط كبير. ومية الأرض بتتنزل من 2 إلى 3 feet في التربة الحبيبية ومن 5 إلى 10 feet في الناعمة.",
   "en": ""
  },
  {
   "t": "h",
   "ar": "قبل اختبار الضغط",
   "en": "Before the pressure test"
  },
  {
   "t": "p",
   "ar": "الردم بيوصل 600 mm فوق الماسورة والوصلات مكشوفة وقت الاختبار. وفتحات قماش الفلتر ما تقلش عن 4 percent من مقاس فتحة منخل No.100، يعني 0.0059 inch.",
   "en": ""
  },
  {
   "t": "h",
   "ar": "اللي الحلقة دي ما بتحلوش",
   "en": "What this episode does not solve"
  },
  {
   "t": "h",
   "ar": "الغطاء والخندق والفصل",
   "en": "Cover, trench width and separation"
  },
  {
   "t": "p",
   "ar": "أقل غطاء فوق الماسورة هو الأشدى من عدة شروط، وأقل قيمة منشورة فيه 2.5 feet يعني 750 mm. وعرض الخندق 18 inches يعني 450 mm أو قطر الماسورة الخارجي زايد 12 inches يعني 300 mm، والأكبر بينهم.",
   "en": ""
  },
  {
   "t": "p",
   "ar": "ومقاومة الدفع بتبدأ بكتل الدفع في التربة الطبيعية قبل الوصلات المقيدة، وطول الفصل L = D × tan(45° + φ/2)، وبمعامل أمان 1.5 على الأقل.",
   "en": ""
  },
  {
   "t": "p",
   "ar": "والفصل عن مصادر التلوث: 10 feet يعني 3.0 m أفقي عن مجاري الجاذبية، ولو الأرض مش سامحة فصل رأسي 18 inches وخندق منفصل. وفي الحالة غير العادية ضغط ساكن تصميمي 150 psi على الأقل واختبار في الموقع قبل الردم.",
   "en": ""
  },
  {
   "t": "callout",
   "kind": "gap",
   "title": "اللي الحلقة دي ما بتحلوش",
   "ar": "الوصلات واللحام وضغط الاختبار ومدة التثبيت بلا مصدر حر في المكتبة: المواصفة بتحيل لـAWWA C600 وNFPA 24 في اختبار الضغط، والاتنين محفوظي الحقوق. الحلقة بتغطي الغطاء وعرض الخندق والفصل ومقاومة الدفع، مش تفاصيل الوصلات ولا ضغط الاختبار.",
   "en": ""
  }
 ],
 "numbers": [
  {
   "v": "⁦1.486⁩",
   "what": "ثابت Cu في النظام الإنجليزي في معادلة Manning للأنابيب",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — §634.0402 «Manning's Equation for Pipelines» — ص 634-4.2 (PDF 7)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦1.0⁩",
   "what": "ثابت Cu في النظام الدولي في نفس المعادلة",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — §634.0402 «Manning's Equation for Pipelines» — ص 634-4.2 (PDF 7)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦3.0 in⁩",
   "what": "قطر الأنبوب في المثال 4-1 (يساوي 0.25 ft)",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — §634.0402 — البند H — المثال 4-1 — ص 634-4.3 (PDF 8)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦100 ft⁩",
   "what": "طول الأنبوب في المثال 4-1",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — §634.0402 — البند H — المثال 4-1 — ص 634-4.3 (PDF 8)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦10 ft⁩",
   "what": "فقد الطاقة اللي بيتشتت في الطول ده في المثال 4-1",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — §634.0402 — البند H — المثال 4-1 — ص 634-4.3 (PDF 8)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦0.015⁩",
   "what": "معامل خشونة Manning المستخدم في المثال 4-1",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — §634.0402 — البند H — المثال 4-1 — ص 634-4.3 (PDF 8)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦0.24 cfs⁩",
   "what": "التصريف الناتج في المثال 4-1",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — §634.0402 — البند H — المثال 4-1 — ص 634-4.3 (PDF 8)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦4.84 ft/sec⁩",
   "what": "السرعة الناتجة لنفس الأنبوب في المثال 4-2",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — §634.0402 — البند I — المثال 4-2 — ص 634-4.4 (PDF 9)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦0.012⁩",
   "what": "معامل خشونة Manning التصميمي لأنبوب حديد مطيل غير مبطن",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — الشكل 4-3 «Values of Manning's resistance coefficient for pipe» — ص 634-4.5 (PDF 10)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦من 0.009 إلى 0.011⁩",
   "what": "مدى معامل الخشونة لأنابيب PVC",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — الشكل 4-3 «Values of Manning's resistance coefficient for pipe» — ص 634-4.5 (PDF 10)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦0.010⁩",
   "what": "أقل معامل خشونة مسجل للخرسانة والسطح الأسمنتي الناعم",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — الشكل 4-3 «Values of Manning's resistance coefficient for pipe» — ص 634-4.5 (PDF 10)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦24 in⁩",
   "what": "قطر الأنبوب في المثال 4-4",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — §634.0402 — البند K — المثال 4-4 — ص 634-4.5 (PDF 10)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦1500 ft⁩",
   "what": "طول الأنبوب في المثال 4-4",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — §634.0402 — البند K — المثال 4-4 — ص 634-4.5 (PDF 10)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦10 cfs⁩",
   "what": "التصريف في المثال 4-4",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — §634.0402 — البند K — المثال 4-4 — ص 634-4.5 (PDF 10)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦3.9 ft⁩",
   "what": "فقد الاحتكاك الناتج في المثال 4-4",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — §634.0402 — البند K — المثال 4-4 — ص 634-4.5 (PDF 10)",
   "source_id": "SRC/NRCS-NEH-634-CH4",
   "code": 177,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦75 mm⁩",
   "what": "أكبر قطر حجر مسموح بوجوده في قاع الخندق قبل الفرشة",
   "src": "UFGS 31 00 00 «Earthwork» (USACE، إصدار أغسطس 2023) — §3.4.2.1 «Bottom Preparation» — ص 28 (PDF 28)",
   "source_id": "SRC/UFGS-31-00-00",
   "code": 252,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦50 mm⁩",
   "what": "أكبر قطر حجر بيتشال من السطح قبل فرش قماش الفلتر",
   "src": "UFGS 31 00 00 «Earthwork» (USACE، إصدار أغسطس 2023) — §3.5.7 «Subgrade Filter Fabric» — ص 33 (PDF 33)",
   "source_id": "SRC/UFGS-31-00-00",
   "code": 252,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦1 m⁩",
   "what": "أقل تراكب مطلوب لقماش الفلتر في كل الاتجاهات وعند الوصلات",
   "src": "UFGS 31 00 00 «Earthwork» (USACE، إصدار أغسطس 2023) — §3.5.7 «Subgrade Filter Fabric» — ص 33 (PDF 33)",
   "source_id": "SRC/UFGS-31-00-00",
   "code": 252,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦25 mm⁩",
   "what": "أقصى مقاس ركام للفرشة لكل 300 mm من قطر الماسورة",
   "src": "UFGS 31 00 00 «Earthwork» (USACE، إصدار أغسطس 2023) — §3.6.1.3 «Bedding and Initial Backfill» — ص 35 (PDF 35)",
   "source_id": "SRC/UFGS-31-00-00",
   "code": 252,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦300 mm⁩",
   "what": "وحدة قطر الماسورة اللي بيتنسب لها مقاس ركام الفرشة",
   "src": "UFGS 31 00 00 «Earthwork» (USACE، إصدار أغسطس 2023) — §3.6.1.3 «Bedding and Initial Backfill» — ص 35 (PDF 35)",
   "source_id": "SRC/UFGS-31-00-00",
   "code": 252,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦600 mm⁩",
   "what": "أقل ارتفاع ردم فوق الماسورة قبل اختبار الضغط",
   "src": "UFGS 31 00 00 «Earthwork» (USACE، إصدار أغسطس 2023) — §3.6.1 «Trench Backfill» — ص 35 (PDF 35)",
   "source_id": "SRC/UFGS-31-00-00",
   "code": 252,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦18 inches⁩",
   "what": "أقل عمق ردم مدموك مطلوب تحت المنشأ",
   "src": "USACE TM 5-818-4 «Backfill for Subsurface Structures» (يونيو 1983) — §2-2 «Effect of excavation and structural configuration on backfill operations» — ص 2-4 (PDF 8)",
   "source_id": "SRC/USACE-TM-5-818-4",
   "code": 192,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦من 3 إلى 4 percentage points⁩",
   "what": "فرق الرطوبة تحت المثلى في الردم المتماسك اللي بيسبب هبوط كبير",
   "src": "USACE TM 5-818-4 «Backfill for Subsurface Structures» (يونيو 1983) — §2-3a(1) «Critical zones» — ص 2-4 (PDF 8)",
   "source_id": "SRC/USACE-TM-5-818-4",
   "code": 192,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦من 2 إلى 3 feet⁩",
   "what": "مقدار تخفيض منسوب المياه الجوفية تحت أقل منسوب ردم في التربة الحبيبية",
   "src": "USACE TM 5-818-4 «Backfill for Subsurface Structures» (يونيو 1983) — §2-3b «Groundwater» — ص 2-5 (PDF 9)",
   "source_id": "SRC/USACE-TM-5-818-4",
   "code": 192,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦من 5 إلى 10 feet⁩",
   "what": "نفس التخفيض في التربة الناعمة",
   "src": "USACE TM 5-818-4 «Backfill for Subsurface Structures» (يونيو 1983) — §2-3b «Groundwater» — ص 2-5 (PDF 9)",
   "source_id": "SRC/USACE-TM-5-818-4",
   "code": 192,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦4 percent⁩",
   "what": "أقل نسبة فتحات مسموحة لقماش الفلتر (EOS)",
   "src": "USACE TM 5-818-4 «Backfill for Subsurface Structures» (يونيو 1983) — §2-3c(2) «Filter cloths» — ص 2-6 (PDF 10)",
   "source_id": "SRC/USACE-TM-5-818-4",
   "code": 192,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦No.100⁩",
   "what": "المنخل المرجعي لمقاس فتحة قماش الفلتر",
   "src": "USACE TM 5-818-4 «Backfill for Subsurface Structures» (يونيو 1983) — §2-3c(2) «Filter cloths» — ص 2-6 (PDF 10)",
   "source_id": "SRC/USACE-TM-5-818-4",
   "code": 192,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦0.0059 inch⁩",
   "what": "مقاس فتحة منخل No.100",
   "src": "USACE TM 5-818-4 «Backfill for Subsurface Structures» (يونيو 1983) — §2-3c(2) «Filter cloths» — ص 2-6 (PDF 10)",
   "source_id": "SRC/USACE-TM-5-818-4",
   "code": 192,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦6 inches⁩",
   "what": "أقرب مسافة تشتغل بيها معدات الدمك الثقيلة من الحائط",
   "src": "USACE TM 5-818-4 «Backfill for Subsurface Structures» (يونيو 1983) — §2-3d(1) — ص 2-6 (PDF 10)",
   "source_id": "SRC/USACE-TM-5-818-4",
   "code": 192,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦4 feet⁩",
   "what": "سماكة ركام حبيبي غير مدموك فوق قاعدة الحائط لتقليل الضغط الجانبي",
   "src": "USACE TM 5-818-4 «Backfill for Subsurface Structures» (يونيو 1983) — §2-3d(4) — ص 2-6 (PDF 10)",
   "source_id": "SRC/USACE-TM-5-818-4",
   "code": 192,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦2.5 feet⁩",
   "what": "أقل غطاء فوق ماسورة المياه، وهو الأشدى من عدة شروط منشورة",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-7.1 «Minimum Cover» — ص 24 (PDF 34)",
   "source_id": "SRC/UFC-3-230-01",
   "code": 151,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦750 mm⁩",
   "what": "نفس الحد الأدنى للغطاء بالمليمتر",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-7.1 «Minimum Cover» — ص 24 (PDF 34)",
   "source_id": "SRC/UFC-3-230-01",
   "code": 151,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦18 inches⁩",
   "what": "أقل عرض خندق، أو قطر الماسورة الخارجي",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-7.2 «Minimum Trench Width» — ص 24 (PDF 34)",
   "source_id": "SRC/UFC-3-230-01",
   "code": 151,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦450 mm⁩",
   "what": "نفس الحد الأدنى لعرض الخندق بالمليمتر",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-7.2 «Minimum Trench Width» — ص 24 (PDF 34)",
   "source_id": "SRC/UFC-3-230-01",
   "code": 151,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦12 inches⁩",
   "what": "الزيادة على قطر الماسورة الخارجي في تحديد عرض الخندق",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-7.2 «Minimum Trench Width» — ص 24 (PDF 34)",
   "source_id": "SRC/UFC-3-230-01",
   "code": 151,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦300 mm⁩",
   "what": "نفس الزيادة بالمليمتر",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-7.2 «Minimum Trench Width» — ص 24 (PDF 34)",
   "source_id": "SRC/UFC-3-230-01",
   "code": 151,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦45°⁩",
   "what": "الزاوية في معادلة طول الفصل لمقاومة الدفع: L = D × tan(45° + φ/2)",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-7.3.1 «Separation for Thrust Blocking» — ص 25 (PDF 35)",
   "source_id": "SRC/UFC-3-230-01",
   "code": 151,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦1.5⁩",
   "what": "أقل معامل أمان في حساب مقاومة الدفع",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-7.4 «Thrust Restraint» — ص 25 (PDF 35)",
   "source_id": "SRC/UFC-3-230-01",
   "code": 151,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦10 feet⁩",
   "what": "أقل فصل أفقي بين خط المياه ومجاري الجاذبية والصرف",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-8.1.1 «Normal Condition» — ص 26 (PDF 36)",
   "source_id": "SRC/UFC-3-230-01",
   "code": 151,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦3.0 m⁩",
   "what": "نفس الفصل الأفقي بالمتر",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-8.1.1 «Normal Condition» — ص 26 (PDF 36)",
   "source_id": "SRC/UFC-3-230-01",
   "code": 151,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦150 psi⁩",
   "what": "أقل ضغط ساكن تصميمي لماسورة الصرف في الحالة غير العادية، وتتاختبر في الموقع قبل الردم",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-8.1.2 «Unusual Condition» — ص 26 (PDF 36)",
   "source_id": "SRC/UFC-3-230-01",
   "code": 151,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦AWWA C600⁩",
   "what": "السلسلة اللي بتحيل عليها المواصفة لاختبار ضغط كل نوع ماسورة",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-7.5 «Testing» — ص 25 (PDF 35)",
   "source_id": "SRC/UFC-3-230-01",
   "code": 151,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦NFPA 24⁩",
   "what": "المعيار اللي بتحيل عليه لاختبار ضغط خطوط الحريق",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-7.5 «Testing» — ص 25 (PDF 35)",
   "source_id": "SRC/UFC-3-230-01",
   "code": 151,
   "code_source": "manifest_id"
  }
 ],
 "rules": [
  {
   "rule": "السرعة في أنبوب ممتلئ بتتحسب من الميل الطاقي وقطر الماسورة وخشونة السطح، والثابت 1.486 في النظام الإنجليزي و1.0 في النظام الدولي.",
   "src": "NRCS «National Engineering Handbook» Part 634 «Hydraulics» — الفصل 4 «Pipe Flow» (ط1، فبراير 2022) — §634.0402 «Manning's Equation for Pipelines» — ص 634-4.2 (PDF 7)"
  },
  {
   "rule": "فرشة الماسورة أقصى مقاس ركامها 25 mm لكل 300 mm من قطر الماسورة، وقاع الخندق بيتنضف من أي حجر أكبر من 75 mm قبل الفرشة.",
   "src": "UFGS 31 00 00 «Earthwork» (USACE، إصدار أغسطس 2023) — §3.6.1.3 «Bedding and Initial Backfill» — ص 35 (PDF 35)"
  },
  {
   "rule": "الردم المدموك تحت المنشأ ما يقلش عن 18 inches، والردم المتماسك اللي رطوبته أقل من المثلى بـ3 إلى 4 percentage points بيهبط هبوط كبير.",
   "src": "USACE TM 5-818-4 «Backfill for Subsurface Structures» (يونيو 1983) — §2-2 و§2-3a(1) «Critical zones» — ص 2-4 (PDF 8)"
  },
  {
   "rule": "منسوب المياه الجوفية بيتنزل من 2 إلى 3 feet تحت أقل منسوب ردم في التربة الحبيبية، ومن 5 إلى 10 feet في التربة الناعمة.",
   "src": "USACE TM 5-818-4 «Backfill for Subsurface Structures» (يونيو 1983) — §2-3b «Groundwater» — ص 2-5 (PDF 9)"
  },
  {
   "rule": "أقل غطاء فوق ماسورة المياه هو الأشدى من: حد معيار AWWA، و2.5 feet يعني 750 mm، وأكبر من عمق الصقيع، وكافي لحمل الأحمال.",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-7.1 «Minimum Cover» — ص 24 (PDF 34)"
  },
  {
   "rule": "أقل عرض خندق 18 inches يعني 450 mm، أو قطر الماسورة الخارجي زايد 12 inches يعني 300 mm، والأكبر بينهم هو المعتمد.",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-7.2 «Minimum Trench Width» — ص 24 (PDF 34)"
  },
  {
   "rule": "مقاومة الدفع بتبدأ بكتل الدفع في التربة الطبيعية قبل الوصلات المقيدة، وطول الفصل L = D × tan(45° + φ/2)، وبمعامل أمان 1.5 على الأقل.",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-7.3.1 و§5-7.4 «Thrust Restraint» — ص 25 (PDF 35)"
  },
  {
   "rule": "أقل فصل أفقي بين خط المياه ومجاري الجاذبية 10 feet يعني 3.0 m، وفي الحالة غير العادية ماسورة الصرف بتتصمم لضغط ساكن 150 psi على الأقل وتتاختبر قبل الردم.",
   "src": "UFC 3-230-01 «Water Storage and Distribution» (2018، تغيير 3 في 2021) — §5-8.1.1 و§5-8.1.2 — ص 26 (PDF 36)"
  }
 ],
 "script": {
  "scenes": [
   {
    "n": 1,
    "dur": 56,
    "vo": "تركيب خط الأنابيب مش لحام وخلاص. الماسورة بتتحكم بحاجتين قبل أي حاجة: القدرة على تمرير التصريف، واللي بيتعمل حواليها في الخندق. الحلقة بتاخد الاتنين من دليل الهيدروليكا ومن مواصفة الحفر والردم.",
    "screen": "خط أنابيب في خندق مفتوح، ومقطع جانبي."
   },
   {
    "n": 2,
    "dur": 56,
    "vo": "في أنبوب ممتلئ، السطح الحر مش موجود، والضغط ممكن يكون أعلى أو أقل من الضغط الجوي. ومعادلة الطاقة بتربط المناسيب والضغوط بفقد الطاقة بين نقطتين، والأنبوب بقطر ثابت سرعته ثابتة، فالطاقة بتفقد في الاحتكاك بس.",
    "screen": "مخطط الطاقة وخط الطاقة الهيدروليكي على أنبوب."
   },
   {
    "n": 3,
    "dur": 56,
    "vo": "السرعة بتتحسب من الميل الطاقي وقطر الماسورة وخشونة السطح بمعادلة Manning. والثابت اللي بيدخل المعادلة بيختلف بالوحدات: 1.486 في النظام الإنجليزي و1.0 في النظام الدولي. الغلط في الثابت بيغيّر الناتج كله.",
    "screen": "معادلة Manning على الشاشة، والثابت معلَّم بلونين."
   },
   {
    "n": 4,
    "dur": 56,
    "vo": "مثال من الدليل: أنبوب قطره 3.0 in وطوله 100 ft بيفقد 10 ft من الطاقة، ومعامل خشونته 0.015. التصريف اللي بيعديه 0.24 cfs. الرقم صغير، بس الفكرة إن الفقد بيتحسب من الطول والقطر والخشونة، مش من الإحساس.",
    "screen": "أنبوب قصير، والأرقام على المقطع."
   },
   {
    "n": 5,
    "dur": 56,
    "vo": "ونفس الأنبوب سرعته 4.84 ft/sec. ولما الطول يكبر الفقد يكبر معاه: خط قطره 24 in وطوله 1500 ft بيصرف 10 cfs بيفقد 3.9 ft من الطاقة. يعني نفس القطر بيفقد أكتر كل ما الطول يزيد، والتصميم بيتظبط على الطول الكلي.",
    "screen": "خط طويل، والفقد متوزع عليه."
   },
   {
    "n": 6,
    "dur": 56,
    "vo": "وخشونة السطح بتتقرا من الجدول مش من الخيال. الحديد المطيل غير المبطن معامله التصميمي 0.012، والـPVC من 0.009 إلى 0.011، والخرسانة تبدأ من 0.010. اختيار المعامل قرار تصميم، وله مرجع منشور.",
    "screen": "جدول خشونة مختصر، والصفوف معلَّمة."
   },
   {
    "n": 7,
    "dur": 56,
    "vo": "في الخندق: قاع الحفر بيتنضف من أي حجر أكبر من 75 mm قبل الفرشة، عشان الماسورة ما ترتكزش على نقطة. والفرشة نفسها أقصى مقاس ركامها 25 mm لكل 300 mm من قطر الماسورة، والردم الأولي بيتدمك.",
    "screen": "قاع خندق نضيف، وفرشة ركام تحت الماسورة."
   },
   {
    "n": 8,
    "dur": 56,
    "vo": "وقماش الفلتر ليه قواعد: أي حجر أكبر من 50 mm بيتشال قبل الفرش، والتراكب ما يقلش عن 1 m في كل الاتجاهات وعند الوصلات. وفتحاته ما تقلش عن 4 percent من مقاس فتحة منخل No.100، يعني 0.0059 inch.",
    "screen": "لفة قماش فلتر، والتراكب معلم عليه."
   },
   {
    "n": 9,
    "dur": 56,
    "vo": "والردم حول الماسورة وتحتها مش أي ردم. أقل عمق ردم مدموك تحت المنشأ 18 inches. والردم المتماسك لو رطوبته أقل من المثلى بـ3 أو 4 percentage points بيهبط هبوط كبير بعد التشغيل، والهبوط ده مش بيتصلح بالدمك بعدين.",
    "screen": "طبقة ردم تحت بلاطة، وسهم هبوط."
   },
   {
    "n": 10,
    "dur": 56,
    "vo": "ومية الأرض لازم تتنزل قبل الردم: من 2 إلى 3 feet تحت أقل منسوب ردم في التربة الحبيبية، ومن 5 إلى 10 feet في التربة الناعمة. والمعدات الثقيلة بتقرب لـ6 inches من الحائط، وفوق قاعدته 4 feet ركام غير مدموك بيشتغل كوسادة.",
    "screen": "منسوب مية الأرض، ومعدة دمك جنب حائط."
   },
   {
    "n": 11,
    "dur": 56,
    "vo": "وقبل اختبار الضغط الماسورة مش بتدفن بالكامل: الردم بيوصل 600 mm فوقها على الأقل، والوصلات بتفضل مكشوفة عشان تتشاف لو فيه تسريب. الاختبار نفسه هو اللي بيقرر، مش العين.",
    "screen": "ماسورة مدفونة جزئيًا، والوصلة مكشوفة."
   },
   {
    "n": 12,
    "dur": 56,
    "vo": "ومواصفة التركيب بتبدأ من الغطاء وعرض الخندق. الغطاء الأدنى هو الأشدى من عدة شروط، وأقل قيمة منشورة فيه 2.5 feet يعني 750 mm. وعرض الخندق 18 inches يعني 450 mm، أو قطر الماسورة الخارجي زايد 12 inches يعني 300 mm، والأكبر بينهم هو اللي بيتنفذ.",
    "screen": "مقطع خندق: الغطاء فوق الماسورة، وعرض الخندق معلَّم بالسهام."
   },
   {
    "n": 13,
    "dur": 56,
    "vo": "والدفع هو اللي بيكسر الخطوط عند كل تغيير في الاتجاه. المواصفة بتبدأ بكتل الدفع في التربة الطبيعية قبل ما تفكر في الوصلات المقيدة، وطول الفصل بيتحسب بمعادلة: العمق في ظل الزاوية 45 درجة زايد نص زاوية الاحتكاك. والحساب كله بمعامل أمان 1.5 على الأقل.",
    "screen": "كوع في الخط، وكتلة دفع خرسانية وراه، والمعادلة على الشاشة."
   },
   {
    "n": 14,
    "dur": 56,
    "vo": "والفصل عن مصادر التلوث شرط تاني. أقل فصل أفقي بين خط المياه ومجاري الجاذبية 10 feet يعني 3.0 m، ولو الأرض مش سامحة يبقى فصل رأسي 18 inches فوق قمة المجرى وخندق منفصل. وفي الحالة غير العادية ماسورة الصرف بتتصمم لضغط ساكن 150 psi على الأقل وتتاختبر في الموقع قبل الردم.",
    "screen": "ماسورتين متوازيتين، والفصل الأفقي والرأسي معلَّمين."
   },
   {
    "n": 15,
    "dur": 56,
    "vo": "والحلقة دي ما بتحلوش: الوصلات واللحام وضغط الاختبار ومدة التثبيت بلا مصدر حر. المواصفة بتحيل لـAWWA C600 وNFPA 24 في اختبار الضغط، والاتنين محفوظي الحقوق، فمفيش ضغط اختبار ولا مدة تثبيت نستشهد بيهم من عندنا. الخلاصة: غطاء وعرض خندق وفصل، ومقاومة دفع محسوبة، وفجوة معلنة في الاختبار.",
    "screen": "أربع بطاقات: غطاء · خندق · دفع · فجوة الاختبار."
   }
  ]
 },
 "quiz": [
  {
   "q": "خط أنابيب طويل بنفس القطر والتصريف. إيه اللي بيحصل لفقد الطاقة؟",
   "options": [
    "بيفضل زي ما هو",
    "بيزيد مع الطول",
    "بيقل مع الطول",
    "بيبقى صفر"
   ],
   "a": 1,
   "why": "الفقد بيتنسب للطول، فالخط الأطول بيفقد أكتر بنفس القطر والتصريف."
  },
  {
   "q": "قاع خندق فيه حجر كبير تحت مكان الماسورة. الإجراء الصح؟",
   "options": [
    "يوصل زي ما هو",
    "يتشال قبل الفرشة",
    "يتغطى بالردم على طول",
    "يتكسر ويتبني عليه"
   ],
   "a": 1,
   "why": "الحجر بيخلق نقطة ارتكاز، فالماسورة بتتشرخ عندها. بيتشال قبل الفرشة."
  },
  {
   "q": "ردم متماسك رطوبته أقل من المثلى بفرق بسيط. النتيجة المتوقعة؟",
   "options": [
    "هبوط كبير بعد التشغيل",
    "زيادة في الكثافة",
    "مفيش فرق",
    "تحسن في النفاذية"
   ],
   "a": 0,
   "why": "الردم المتماسك اللي رطوبته أقل من المثلى بيهبط هبوط كبير، والهبوط مش بيتصلح بالدمك بعدين."
  },
  {
   "q": "قبل اختبار ضغط خط مدفون، إيه اللي لازم يفضل مكشوف؟",
   "options": [
    "الردم كله",
    "الوصلات",
    "الفرشة",
    "قماش الفلتر"
   ],
   "a": 1,
   "why": "الوصلات بتفضل مكشوفة عشان التسريب يبان، والردم بيوصل ارتفاع محدد فوق الماسورة."
  },
  {
   "q": "أقل غطاء فوق ماسورة مياه في تربة مش بتتجمد؟",
   "options": [
    "نص متر",
    "2.5 feet",
    "10 feet",
    "مفيش حد أدنى"
   ],
   "a": 1,
   "why": "الغطاء الأدنى هو الأشدى من عدة شروط، وأقل قيمة منشورة فيه 2.5 feet يعني 750 mm."
  },
  {
   "q": "كوع في خط مياه في تربة طبيعية. أول حل لمقاومة الدفع؟",
   "options": [
    "كتلة دفع في التربة الطبيعية",
    "زيادة الغطاء",
    "لحام الوصلات",
    "تقليل التصريف"
   ],
   "a": 0,
   "why": "المواصفة بتبدأ بكتل الدفع في التربة الطبيعية قبل ما تفكر في الوصلات المقيدة."
  },
  {
   "q": "خط مياه جديد جنب مجرى صرف صحي بالجاذبية. الحل الأول في المواصفة؟",
   "options": [
    "فصل أفقي 10 feet",
    "ردم أعمق",
    "تقليل قطر الماسورة",
    "تغيير نوع الماسورة"
   ],
   "a": 0,
   "why": "أقل فصل أفقي 10 feet يعني 3.0 m، ولو الأرض مش سامحة يبقى فصل رأسي وخندق منفصل."
  }
 ]
}''')

json.dump(EP, open('content/series/ex-s1/e9.json','w',encoding='utf-8'), ensure_ascii=False, indent=1)
print('e9 v2 | مشاهد', len(EP['script']['scenes']), '| أرقام', len(EP['numbers']), '| ثواني', sum(s['dur'] for s in EP['script']['scenes']), '| دقائق', EP['minutes'])
