/* مولَّد: تسجيل الفصول المكتوبة على المنصة في النسخة القديمة.
   إضافة فقط: بيضيف مسار وموضوعاته، ومش بيلمس أي مسار أو موضوع موجود.
   المولِّد: scripts/gen_legacy_authored.py */
(function () {
  window.TRACKS = window.TRACKS || [];
  window.TOPICS = window.TOPICS || [];
  if (window.__AUTHORED_REGISTERED) return;
  window.__AUTHORED_REGISTERED = true;
  var ids = ["auth-01-01", "auth-01-04", "auth-01-09", "auth-01-12", "auth-01-14", "auth-01-18", "auth-02-07", "auth-02-08", "auth-02-13", "auth-02-14", "auth-02-15", "auth-02-17", "auth-02-18"];
  var entries = [
 {
  "id": "auth-01-01",
  "title": {
   "ar": "ماهية الموائع وتصنيفها",
   "en": "What a fluid is, and how we classify it"
  },
  "summary": {
   "ar": "المائع مادة بتتشكل بمعدل مستمر تحت إجهاد القص، مش بمقدار ويتوقف. الفصل ده بيبني التصنيف من الكثافة والوزن النوعي واللزوجة، ويوريك إزاي الوحدات بتقلب النتيجة قبل أي معادلة.",
   "en": ""
  },
  "minutes": 26
 },
 {
  "id": "auth-01-04",
  "title": {
   "ar": "الموائع النيوتونية وغير النيوتونية",
   "en": "Newtonian and non-Newtonian fluids"
  },
  "summary": {
   "ar": "المائع النيوتوني علاقة الإجهاد بمعدل القص فيه خط مستقيم بيمر من نقطة الصفر، وغير النيوتوني بيتحنى. والفصل ده بيوريك إزاي تحسب الإجهاد واللزوجة الظاهرية وتقرر أي نموذج تستخدم.",
   "en": ""
  },
  "minutes": 25
 },
 {
  "id": "auth-01-09",
  "title": {
   "ar": "وصف حركة المائع",
   "en": "Describing fluid motion"
  },
  "summary": {
   "ar": "وصف الحركة بيبدأ من مجال السرعة، مش من جزيء واحد. ومن المجال بنطلع التسارع والانضغاط وخطوط السريان، والفصل ده بيبني الأدوات دي بأمثلة محسوبة.",
   "en": ""
  },
  "minutes": 27
 },
 {
  "id": "auth-01-12",
  "title": {
   "ar": "معادلة الزخم وتطبيقاتها",
   "en": "The momentum equation and where it is used"
  },
  "summary": {
   "ar": "معادلة الزخم بتحسب القوة من تغير كمية الحركة، وهي الطريقة الوحيدة لحساب القوى على الكواع والبوابات والتقابلات، لأن معادلة الطاقة مش بتقول اتجاه القوة.",
   "en": ""
  },
  "minutes": 28
 },
 {
  "id": "auth-01-14",
  "title": {
   "ar": "التحليل البعدي والتشابه",
   "en": "Dimensional analysis and similarity"
  },
  "summary": {
   "ar": "التحليل البعدي بيختصر المتغيرات لمجموعات بلا وحدة، والتشابه بيسمح تختبر نموذج صغير وتنقل النتيجة للكبير. والفصل ده بيوريك إزاي تبني المجموعات وإزاي تحسب معامل التحويل.",
   "en": ""
  },
  "minutes": 28
 },
 {
  "id": "auth-01-18",
  "title": {
   "ar": "التطبيقات الهندسية والقياسات المعملية",
   "en": "Engineering applications and laboratory measurements"
  },
  "summary": {
   "ar": "القياس مش رقم واحد، هو رقم وحده خطأ. الفصل ده بيوريك إزاي تحسب التصرف من قياسين، وإزاي تنقل الخطأ من القياس للنتيجة، وإزاي تعرض النتيجة بشكل يقدر حد يبني عليه.",
   "en": ""
  },
  "minutes": 26
 },
 {
  "id": "auth-02-07",
  "title": {
   "ar": "الأنابيب المتصلة على التوالي والتوازي",
   "en": "Pipes in series and in parallel"
  },
  "summary": {
   "ar": "في التوالي التصرف واحد والفواقد بتتجمع، وفي التوازي الفقد واحد والتصرفات بتتجمع. والفصل ده بيبني القاعدتين ويحسب تصرف كل ماسورة في شبكة توازي.",
   "en": ""
  },
  "minutes": 27
 },
 {
  "id": "auth-02-08",
  "title": {
   "ar": "الأنابيب المكافئة",
   "en": "Equivalent pipes"
  },
  "summary": {
   "ar": "الماسورة المكافئة ماسورة بقطر مختلف بتدّي نفس الفقد لنفس التصرف. والفصل ده بيبني معامل التحويل من علاقة الفقد، ويوريك إمتى التحويل ده بيبقى صالح.",
   "en": ""
  },
  "minutes": 24
 },
 {
  "id": "auth-02-13",
  "title": {
   "ar": "الصمامات والتحكم في التدفق",
   "en": "Valves and flow control"
  },
  "summary": {
   "ar": "الصمام بيعمل فقد موضعي بيتحسب بمعامل واحد، والتحكم في التصرف معناه تحويل جزء من الطاقة لحرارة عند الصمام. والفصل ده بيحسب الفقد والقدرة المهدورة ويقرر إمتى التحكم بالخنق مكلف.",
   "en": ""
  },
  "minutes": 26
 },
 {
  "id": "auth-02-14",
  "title": {
   "ar": "المطرقة المائية",
   "en": "Water hammer"
  },
  "summary": {
   "ar": "لما يتقفل صمام بسرعة، المية اللي ماشية بتقف فجأة، وبيتولد ضغط عابر بيساوي الكثافة في سرعة الموجة في تغير السرعة. والفصل ده بيحسب الرقم ده ويقرر إمتى بيبقى خطر.",
   "en": ""
  },
  "minutes": 27
 },
 {
  "id": "auth-02-15",
  "title": {
   "ar": "الحماية من الاندفاعات والضغط العابر",
   "en": "Protection against surges and transient pressure"
  },
  "summary": {
   "ar": "الحماية من الاندفاع بتبدأ من حساب زمن حرج، وبتنتهي باختيار وسيلة تحمي الخط: إغلاق أبطأ، أو هواء، أو خزان تهدئة. والفصل ده بيحسب الزمن الحرج ويقرر الوسيلة.",
   "en": ""
  },
  "minutes": 25
 },
 {
  "id": "auth-02-17",
  "title": {
   "ar": "التصميم الهيدروليكي والتنفيذ والاختبارات",
   "en": "Hydraulic design, construction and testing"
  },
  "summary": {
   "ar": "التصميم بيترجم لورق، والورق بيترجم لخط، والخط بيتختبر قبل التسليم. والفصل ده بيربط الضغط التصميمي بالتنفيذ وبالاختبار، ويقول إيه اللي محتاج كود.",
   "en": ""
  },
  "minutes": 26
 },
 {
  "id": "auth-02-18",
  "title": {
   "ar": "التسرب والصيانة والتشغيل",
   "en": "Leakage, maintenance and operation"
  },
  "summary": {
   "ar": "التسرب بيتقاس بنسبة الفاقد من الداخل للشبكة، والرقم ده هو اللي بيحدد أولوية الصيانة. والفصل ده بيحسب نسبة الفاقد ويقرر إزاي تترتب الأولويات.",
   "en": ""
  },
  "minutes": 24
 }
];
  if (!window.TRACKS.some(function (t) { return t.id === "authored"; })) {
    window.TRACKS.push({
      id: "authored",
      icon: "book",
      title: { ar: "فصول مكتوبة على المنصة", en: "Chapters written on the platform" },
      short: { ar: "تأليف من عندنا — بلا مصدر مكتبي", en: "Authored here, no library source" },
      desc: { ar: "فصول اتكتبت على المنصة نفسها، ومفيش لها فصل مقابل في المكتبة. كل رقم فيها إما معطى معلن أو ناتج من معادلة مطبوعة على نفس الصفحة.", en: "Chapters written on the platform itself, with no library counterpart. Every number is a declared given or comes from an equation printed on the page." },
      levels: [{ id: "authored-v1", title: { ar: "الفصول المكتوبة", en: "Authored chapters" }, topics: ids }]
    });
  }
  entries.forEach(function (e) {
    if (window.TOPICS.some(function (t) { return t.id === e.id; })) return;
    window.TOPICS.push({ id: e.id, track: "authored", level: 1, status: "built", authored: true, min: e.minutes, title: e.title, summary: e.summary });
  });
})();
