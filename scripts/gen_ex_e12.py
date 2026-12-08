# -*- coding: utf-8 -*-
# v2: أرقام الرسم من 101 + دورة المراجعة والاعتماد من 153 و99. المحتوى مثبت هنا بالكامل عشان يفضل قابل لإعادة التوليد.
import json

EP = json.loads(r'''{
 "id": "ex-s1-e12",
 "n": 12,
 "title": {
  "ar": "Shop Drawings: أرقام الرسم ودورة المراجعة والاعتماد",
  "en": "Shop drawings: drawing numbers and the review and approval cycle"
 },
 "idea": {
  "ar": "الرسم التنفيذي بيتقبل أو يترفض على أرقام، وعلى دورة إرسال ومراجعة واعتماد لها مدد منشورة. الحلقة بتجمع الاتنين: الأرقام اللي لازم تكون على الرسم، والمسار اللي بيمشي فيه الرسم قبل ما يتحول لعمل في الموقع.",
  "en": ""
 },
 "minutes": 14,
 "units": [
  {
   "code": "20-12",
   "title": "Shop Drawings"
  }
 ],
 "material": [
  {
   "n": 101,
   "title": "USACE EM 1110-2-2104 — Strength Design for Reinforced-Concrete Hydraulic Structures — الفصل 2 «Details of Reinforcement»",
   "topic": ""
  },
  {
   "n": 153,
   "title": "USACE «Contractor's Guide to Contract Administration» — 2002 — §2 «Submittals» — ص 2-24 إلى 2-28",
   "topic": ""
  },
  {
   "n": 99,
   "title": "FHWA «Construction Program Management and Inspection Guide» — 2004 — Appendix B ص B-13 · Appendix D ص D-16 وD-20",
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
     "ar": "الرسم التنفيذي (shop drawing): رسم يعمله المقاول لتفصيل التصميم لحد ما يتنفذ.",
     "en": "Shop drawing"
    },
    {
     "ar": "الغطاء الخرساني (clear cover): المسافة بين سطح السيخ وسطح الخرسانة.",
     "en": "Clear cover"
    },
    {
     "ar": "الوصلة بالتراكب (lap splice): تراكب سيخين على طول محدد لنقل القوة.",
     "en": "Lap splice"
    },
    {
     "ar": "وصلة التلاحم (butt splice): وصلة ميكانيكية أو لحام بين سيخين في نفس الخط.",
     "en": "Butt splice"
    },
    {
     "ar": "الإرسال (submittal): أي مستند بيقدمه المقاول للمراجعة أو الاعتماد قبل تنفيذ بند منه.",
     "en": "submittal"
    },
    {
     "ar": "الاعتماد الحكومي (Government Approval): قرار رسمي على الإرسال، وبفتح طريق الدفع للنشاط المرتبط بيه.",
     "en": "Government Approval"
    }
   ]
  },
  {
   "t": "h",
   "ar": "أرقام لازم تكون على الرسم",
   "en": "Numbers the drawing must carry"
  },
  {
   "t": "p",
   "ar": "الرسم التنفيذي بيتقبل أو يترفض على أرقام، مش على شكل. المسافة والغطاء ونوع الوصلة وإزاحة الوصلة أربعة أرقام لواحد منهم ناقص الرسم يرجع.",
   "en": ""
  },
  {
   "t": "p",
   "ar": "والغطاء في المنشآت الهيدروليكية أكبر من الحد الأدنى في الكود، وده اللي بيخلي حساب المسافة القصوى محتاج سقف للغطاء المستخدم في الحساب.",
   "en": ""
  },
  {
   "t": "h",
   "ar": "الغطاء مش رقم واحد",
   "en": "Cover is not one number"
  },
  {
   "t": "p",
   "ar": "الغطاء بيتغير مع نوع السطح: سطح ملامس للأساس، وسطح معرض للتكهف، وسطح مصبوب بسماكة مختلفة. ونفس الغطاء بيدخل في حساب المسافة القصوى، فلو الغطاء غلط المسافة بتطلع غلط معاه.",
   "en": ""
  },
  {
   "t": "h",
   "ar": "اللي الحلقة دي ما بتحلوش",
   "en": "What this episode does not solve"
  },
  {
   "t": "h",
   "ar": "مسار المراجعة والاعتماد",
   "en": "Review and approval cycle"
  },
  {
   "t": "p",
   "ar": "الرسومات تصنيف مستقل جوه أوصاف الإرسالات: 19 وصف في البرنامج، و10 منها مستخدمة في عقود سلاح المهندسين. والرسم بيتسجل في سجل إرسالات ويتبعت بفورم الإرسال، مش بريد عادي.",
   "en": ""
  },
  {
   "t": "p",
   "ar": "فترة المراجعة الحكومية النموذجية 35 يوم تقويمي بدون وقت البريد، و90 يوم تقويمي لرسومات الحديد الإنشائي والمباني المعدنية سابقة التجهيز. والمدة دي بتدخل في حساب تاريخ الإرسال من الجدول الزمني.",
   "en": ""
  },
  {
   "t": "p",
   "ar": "وفيه مسارين: إرسال للعلم بس، وإرسال باعتماد حكومي. الاعتماد الحكومي هو اللي بيفتح الدفع، والرسومات لازم تكون موقعة من مهندس محترف مسجل.",
   "en": ""
  },
  {
   "t": "p",
   "ar": "ونموذج خطة ضبط الجودة بيطلب تسليم عينات واختبارات المواد وخطة الخلطة قبل بدء العمل بـ30 يوم على الأقل.",
   "en": ""
  },
  {
   "t": "h",
   "ar": "اللي الحلقة دي ما بتحلوش",
   "en": "What this episode does not solve"
  },
  {
   "t": "callout",
   "kind": "gap",
   "title": "اللي الحلقة دي ما بتحلوش",
   "ar": "تفريد الرسومات التنفيذية نفسه بلا مصدر حر في المكتبة: الحلقة بتغطي الأرقام اللي الرسم لازم يحملها ودورة المراجعة والاعتماد، مش مهارة الرسم ولا ترتيب الأسياخ في الموقع ولا فحص التراكب بعد الصب.",
   "en": ""
  }
 ],
 "numbers": [
  {
   "v": "⁦12 in.⁩",
   "what": "أقصى مسافة مركز لمركز بين الأسياخ الأساسية والثانوية، ويساوي 30 cm",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-6 (PDF 5)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦30 cm⁩",
   "what": "نفس الحد بالسنتيمتر",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-6 (PDF 5)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦2.5 inches⁩",
   "what": "سقف الغطاء المستخدم في حساب المسافة القصوى: الأقل بينه وبين الغطاء الفعلي",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-6 (PDF 5)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦2/3 fy⁩",
   "what": "نسبة إجهاد الخدمة المسموح بها في حساب المسافة القصوى لحالة الأحمال غير العادية",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-6 (PDF 5)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦4 in.⁩",
   "what": "أدنى غطاء خرساني للأسطح غير المصبوبة الملامسة للأساس، ويساوي 10 cm",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-7 (PDF 5)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦6 in.⁩",
   "what": "أدنى غطاء للأسطح المعرضة للتكهف أو التآكل، ويساوي 15 cm",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-7 (PDF 5)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦24 in.⁩",
   "what": "حد السماكة الأعلى في حالة الغطاء 3 in.: سطح سماكته أكبر من 12 in وأقل من 24 in",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-7 (PDF 5)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦15 cm⁩",
   "what": "الغطاء 6 in. بالسنتيمتر",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-7 (PDF 5)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦3 in.⁩",
   "what": "أدنى غطاء لسطح مصبوب سماكته أكبر من 12 in وأقل من 24 in، ويساوي 7.5 cm",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-7 (PDF 5)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦1.5 times⁩",
   "what": "أدنى غطاء لا يقل عن مرة ونصف أكبر مقاس ركام",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-7 (PDF 5)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦2.5 times⁩",
   "what": "أدنى غطاء لا يقل عن مرتين ونصف أكبر قطر سيخ",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-7 (PDF 5)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦No. 11⁩",
   "what": "حد المقاس اللي فوقه ممنوع الوصل بالتراكب",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-8 (PDF 6)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦5 ft⁩",
   "what": "أدنى إزاحة طولية بين وصلات التلاحم الميكانيكي للأسياخ الأكبر من No. 11، ويساوي 1.5 m",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-8 (PDF 6)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦1.5 m⁩",
   "what": "نفس الإزاحة بالمتر",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-8 (PDF 6)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦0.003⁩",
   "what": "أدنى نسبة حديد لدرجة الحرارة والانكماش من المساحة الإجمالية للمقطع",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-9 (PDF 6)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦45 degrees⁩",
   "what": "زاوية الأسياخ المائلة عند أركان الفتحات في التفصيل النمطي",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-10 (PDF 16)",
   "source_id": "SRC/USACE-EM2104",
   "code": 101,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦19⁩",
   "what": "عدد أوصاف الإرسالات (Submittal Descriptions) في برنامج SpecsIntact",
   "src": "USACE «Contractor's Guide to Contract Administration» (2002) — §2 «Submittals» — البند E — ص 2-24 (PDF 24)",
   "source_id": "SRC/USACE-CONTRACT-ADMIN",
   "code": 153,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦10⁩",
   "what": "عدد أوصاف الإرسالات المستخدمة في عقود سلاح المهندسين، والبحرية بتستخدم تسعة",
   "src": "USACE «Contractor's Guide to Contract Administration» (2002) — §2 «Submittals» — البند E — ص 2-24 (PDF 24)",
   "source_id": "SRC/USACE-CONTRACT-ADMIN",
   "code": 153,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦35⁩",
   "what": "فترة المراجعة الحكومية النموذجية بالأيام التقويمية، بدون وقت البريد",
   "src": "USACE «Contractor's Guide to Contract Administration» (2002) — §2 «Submittals» — البند K — ص 2-28 (PDF 28)",
   "source_id": "SRC/USACE-CONTRACT-ADMIN",
   "code": 153,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦90⁩",
   "what": "فترة المراجعة بالأيام التقويمية لرسومات الحديد الإنشائي والمباني المعدنية سابقة التجهيز",
   "src": "USACE «Contractor's Guide to Contract Administration» (2002) — §2 «Submittals» — البند K — ص 2-28 (PDF 28)",
   "source_id": "SRC/USACE-CONTRACT-ADMIN",
   "code": 153,
   "code_source": "manifest_id"
  },
  {
   "v": "⁦30⁩",
   "what": "نموذج خطة ضبط الجودة: تسليم عينات واختبارات المواد وخطة الخلطة للمهندس قبل بدء العمل بـ30 يوم على الأقل",
   "src": "FHWA «Construction Program Management and Inspection Guide» (2004) — Appendix B «Quality Assurance Resources» — SAMPLE، البند 10 و11 — ص B-13 (PDF 52)",
   "source_id": "SRC/FHWA-CONSTRUCTION-GUIDE",
   "code": 99,
   "code_source": "manifest_id"
  }
 ],
 "rules": [
  {
   "rule": "أقصى مسافة مركز لمركز بين الأسياخ 12 in. (30 cm)، وفي حسابها يستخدم غطاء لا يزيد على 2.5 inches أو الغطاء الفعلي أيهما أقل.",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-6 (PDF 5)"
  },
  {
   "rule": "الغطاء الأدنى: 4 in. للأسطح غير المصبوبة الملامسة للأساس، و6 in. للأسطح المعرضة للتكهف أو التآكل، و3 in. للسطح المصبوب الأكبر من 12 in والأقل من 24 in.",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-7 (PDF 5)"
  },
  {
   "rule": "الغطاء في أي حالة لا يقل عن 1.5 مرة أكبر مقاس ركام ولا عن 2.5 مرة أكبر قطر سيخ.",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-7 (PDF 5)"
  },
  {
   "rule": "الأسياخ الأكبر من No. 11 ممنوع تراكبها، وإزاحة وصلات التلاحم لا تقل عن 5 ft (1.5 m) وبحد أقصى نصف الأسياخ في المقطع.",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-8 (PDF 6)"
  },
  {
   "rule": "حديد درجة الحرارة والانكماش لا يقل عن 0.003 من المساحة الإجمالية، نصفه في كل وش.",
   "src": "EM 1110-2-2104 «Strength Design for Reinforced-Concrete Hydraulic Structures» — الفصل 2 «Details of Reinforcement» — ص 2-9 (PDF 6)"
  },
  {
   "rule": "الرسومات تصنيف مستقل جوه أوصاف الإرسالات: 19 وصف في برنامج SpecsIntact، و10 منها مستخدمة في عقود سلاح المهندسين.",
   "src": "USACE «Contractor's Guide to Contract Administration» (2002) — §2 «Submittals» — البند E — ص 2-24 (PDF 24)"
  },
  {
   "rule": "فترة المراجعة الحكومية النموذجية 35 يوم تقويمي بدون وقت البريد، و90 يوم تقويمي لرسومات الحديد الإنشائي والمباني المعدنية سابقة التجهيز.",
   "src": "USACE «Contractor's Guide to Contract Administration» (2002) — §2 «Submittals» — البند K — ص 2-28 (PDF 28)"
  },
  {
   "rule": "الرسومات التنفيذية لازم تكون موقعة من مهندس محترف مسجل.",
   "src": "FHWA «Construction Program Management and Inspection Guide» (2004) — §Appendix D «Inspections-in-Depth» — ص D-16 (PDF 135) وD-20 (PDF 139)"
  },
  {
   "rule": "نموذج خطة ضبط الجودة بيطلب تسليم عينات واختبارات المواد وخطة الخلطة للمهندس قبل بدء العمل بـ30 يوم على الأقل.",
   "src": "FHWA «Construction Program Management and Inspection Guide» (2004) — Appendix B «Quality Assurance Resources» — SAMPLE، البند 10 و11 — ص B-13 (PDF 52)"
  }
 ],
 "script": {
  "scenes": [
   {
    "n": 1,
    "dur": 56,
    "vo": "المقاول بيبعت رسم تنفيذي (shop drawing) للمهندس. المهندس مش بيتفرج على شكل الرسم، بيدوّر على أرقام: مسافة الأسياخ، والغطاء، ونوع الوصلة، وإزاحة الوصلة. الرسم اللي مفيهوش الأرقام دي بيرجع، ولو عدّى بيبقى غلط في الموقع.",
    "screen": "رسم تنفيذي لحديد تسليح، وعليه تعليقات بالقلم."
   },
   {
    "n": 2,
    "dur": 56,
    "vo": "أول رقم هو المسافة. الدليل بيحدد أقصى مسافة مركز لمركز بين الأسياخ الأساسية والثانوية بـ12 in.، يعني 30 cm. الحد ده للتحكم في الشروخ، مش للتحمل بس.",
    "screen": "مقطع خرساني فيه أسياخ، وسهم بين سيخين مكتوب عليه 12 in."
   },
   {
    "n": 3,
    "dur": 56,
    "vo": "ولو المسافة بتتحسب بغطاء كبير، فيه سقف للغطاء المستخدم في الحساب: الأقل بين 2.5 inches والغطاء الفعلي. السبب إن الغطاء في المنشآت الهيدروليكية أكبر بكتير من الحد الأدنى في الكود، فلو استخدمت الغطاء الفعلي في المعادلة هتطلع مسافة أصغر من اللازم.",
    "screen": "سيخين، وخط الغطاء، ورقم 2.5 inches على السهم."
   },
   {
    "n": 4,
    "dur": 56,
    "vo": "وفي حالة الأحمال غير العادية، الكود بيسمح بإجهاد يساوي 2/3 fy في حساب المسافة القصوى. الفرق بين الحالتين هو اللي بيخلي نفس المقطع ياخد مسافتين مختلفتين على نفس الرسم.",
    "screen": "لوحتين جنب بعض، واحدة عليها «أحمال عادية» والتانية «أحمال غير عادية»."
   },
   {
    "n": 5,
    "dur": 56,
    "vo": "وتاني رقم هو الغطاء. الجدول بيدّي أربع حالات: 4 in. للأسطح غير المصبوبة الملامسة للأساس، و6 in. للأسطح المعرضة للتكهف أو التآكل، و3 in. لسطح سماكته أكبر من 12 in وأقل من 24 in، وما دون ذلك بيرجع للكود.",
    "screen": "جدول الغطاء على الشاشة، والصفوف بتتظلل واحدة واحدة."
   },
   {
    "n": 6,
    "dur": 56,
    "vo": "وفيه حد سفلي للغطاء في أي حالة: ما يقلش عن 1.5 times أكبر مقاس ركام، ولا عن 2.5 times أكبر قطر سيخ. يعني حتى لو الجدول ساكت، الرقم ده بيمنع الغطاء الصغير.",
    "screen": "حبة ركام كبيرة جنب سيخ، والغطاء بيقاس بينهم."
   },
   {
    "n": 7,
    "dur": 56,
    "vo": "وتالت رقم هو الوصلة. الأسياخ الأكبر من No. 11 ممنوع تتوصل بالتراكب، ولازم وصلة تلاحم. والأسياخ الأصغر ينفع تراكب، بس الوصلة بتتوزع على أطوال مختلفة.",
    "screen": "سيخين متوصلين، وعليهما علامة منع التراكب."
   },
   {
    "n": 8,
    "dur": 56,
    "vo": "ورابع رقم هو إزاحة الوصلات: في التلاحم الميكانيكي للأسياخ الأكبر من No. 11، الإزاحة الطولية ما تقلش عن 5 ft، يعني 1.5 m، وبشرط ألا يزيد عدد الأسياخ الموصولة في أي مقطع عن نصف الأسياخ.",
    "screen": "وصلات متدرجة على طول سيخ، والمسافة بينها 5 ft."
   },
   {
    "n": 9,
    "dur": 56,
    "vo": "وخامس رقم هو حديد درجة الحرارة والانكماش: أدنى نسبة 0.003 من المساحة الإجمالية للمقطع، نصفها في كل وش. الرقم ده بيتكتب على الرسم لأنه بيحدد عدد الأسياخ في الوش.",
    "screen": "مقطع، وحديد على الوشين، ونسبة مكتوبة."
   },
   {
    "n": 10,
    "dur": 56,
    "vo": "وسادس رقم في التفصيل النمطي: عند أركان الفتحات، الأسياخ المائلة بتتحط بزاوية 45 degrees، وبحد أدنى لا يقل عن حديد درجة الحرارة. الرقم ده اللي بيمنع فتحة من غير تسليح ركن.",
    "screen": "فتحة في حيطة، وأسياخ مائلة عند الأركان."
   },
   {
    "n": 11,
    "dur": 56,
    "vo": "قبل الأرقام، الرسم نفسه إرسال. المواصفات بتصنّف الإرسالات في 19 وصف، و10 منها بس مستخدمة في عقود سلاح المهندسين، والرسومات ليها تصنيف لوحده جوه التصنيف ده. يعني الرسم التنفيذي مش ورقة بتروح بالبريد، هو بند في سجل إرسالات له رقم ومراجع وتاريخ حاجة.",
    "screen": "سجل إرسالات على الشاشة، والصفوف بتتظلل، وعمود نوع الإرسال معلم."
   },
   {
    "n": 12,
    "dur": 56,
    "vo": "والمراجعة ليها مدة، مش مفتوحة. الفترة النموذجية 35 يوم تقويمي، بدون وقت البريد. ولو الرسم لحديد إنشائي أو مبنى معدني سابق التجهيز، العقد بيمددها لـ90 يوم تقويمي. المدة جزء من العقد، والبرنامج بيحسب تاريخ الحاجة للإرسال على أساسها وعلى أساس مدة التوريد.",
    "screen": "شريط زمني: نشاط في الجدول، وقبله فترة مراجعة معلَّمة."
   },
   {
    "n": 13,
    "dur": 56,
    "vo": "وفي مسارين للاعتماد: إرسال للعلم بس، وإرسال باعتماد حكومي. الفرق مش في المحتوى، الفرق في الفلوس: اللي باعتماد حكومي لازم ياخد قرار قبل ما تتحسب له دفعة. والرسومات لازم تكون موقعة من مهندس محترف مسجل، والتوقيع ده بيتفحص زي أي بند تاني.",
    "screen": "ختمين على ورقة: «للعلم» و«اعتماد حكومي»، وجنبهما توقيع."
   },
   {
    "n": 14,
    "dur": 56,
    "vo": "والتوقيت بيتحسب من الآخر. نموذج خطة ضبط الجودة بيطلب تسليم عينات واختبارات المواد وخطة الخلطة للمهندس قبل بدء العمل بـ30 يوم على الأقل. والإرسال بيتربط بأول نشاط فيه فلوس في الجدول، عشان مفيش بند يتنفذ قبل ما إرساله يتعتمد.",
    "screen": "تقويم: علامة «تسليم العينات» قبل علامة «بدء العمل»."
   },
   {
    "n": 15,
    "dur": 56,
    "vo": "والحلقة دي ما بتحلوش حاجة واحدة: تفريد الرسومات التنفيذية نفسه بلا مصدر حر في المكتبة. الحلقة بتغطي الأرقام اللي الرسم لازم يحملها ودورة المراجعة والاعتماد، مش مهارة الرسم ولا ترتيب الأسياخ في الموقع ولا فحص التراكب بعد الصب. الخلاصة: رقم على الرسم، وإرسال في سجل، ومدة مراجعة في العقد، وتوقيع مهندس مسجل.",
    "screen": "أربع بطاقات: رقم · سجل · مدة · توقيع."
   }
  ]
 },
 "quiz": [
  {
   "q": "رسم تنفيذي مكتوب عليه مسافة 12 in. بين الأسياخ. إيه الحكم؟",
   "options": [
    "على الحد الأقصى، ينفع",
    "أكبر من الحد، لازم يترفض",
    "أصغر من الحد، محتاج تعديل",
    "المسافة مالها حد"
   ],
   "a": 0,
   "why": "الدليل بيحدد أقصى مسافة 12 in.، فالرقم ده هو السقف المسموح."
  },
  {
   "q": "سطح خرساني معرض للتكهف. الغطاء الأدنى كام؟",
   "options": [
    "4 in.",
    "6 in.",
    "3 in.",
    "مفيش حد"
   ],
   "a": 1,
   "why": "جدول الغطاء بيحدد 6 in. (15 cm) للأسطح المعرضة للتكهف أو التآكل."
  },
  {
   "q": "سيخ مقاسه أكبر من No. 11 ومطلوب وصله. إيه المسموح؟",
   "options": [
    "تراكب بطول الكود",
    "تلاحم بإزاحة لا تقل عن 5 ft",
    "لحام نقطي بدون إزاحة",
    "يتشال ويتغير"
   ],
   "a": 1,
   "why": "الأكبر من No. 11 ممنوع تراكبه، والتلاحم بيتطلب إزاحة 5 ft على الأقل."
  },
  {
   "q": "مقطع مطلوب فيه حديد درجة حرارة. النسبة الدنيا كام؟",
   "options": [
    "0.003 من المساحة",
    "نسبة أكبر من المطلوبة بعشر مرات",
    "نصف المساحة",
    "مفيش نسبة"
   ],
   "a": 0,
   "why": "الدليل بيحدد 0.003 من المساحة الإجمالية، نصفها في كل وش."
  },
  {
   "q": "رسم تنفيذي لسقف حديد إنشائي. فترة المراجعة الحكومية المتوقعة؟",
   "options": [
    "زي أي إرسال تاني",
    "35 يوم تقويمي بدون وقت البريد",
    "90 يوم تقويمي بدون وقت البريد",
    "المدة بتتحدد في الموقع"
   ],
   "a": 2,
   "why": "رسومات الحديد الإنشائي والمباني المعدنية سابقة التجهيز بتاخد 90 يوم تقويمي، والفترة النموذجية لأي إرسال 35 يوم."
  },
  {
   "q": "الرسومات التنفيذية لازم تكون موقعة من مين؟",
   "options": [
    "المشرف في الموقع",
    "مهندس محترف مسجل",
    "المورد",
    "مفيش توقيع مطلوب"
   ],
   "a": 1,
   "why": "دليل التفتيش بيطلب إن الرسومات أو المخططات تكون موقعة من مهندس محترف مسجل."
  }
 ]
}''')

json.dump(EP, open('content/series/ex-s1/e12.json','w',encoding='utf-8'), ensure_ascii=False, indent=1)
print('e12 v2 | مشاهد', len(EP['script']['scenes']), '| أرقام', len(EP['numbers']), '| ثواني', sum(s['dur'] for s in EP['script']['scenes']), '| دقائق', EP['minutes'])
