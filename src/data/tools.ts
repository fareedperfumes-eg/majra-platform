/** أدوات النسخة القديمة: ١٥ صفحة بتشتغل بمحركها القديم، منقولة كما هي. */
export type LegacyTool = { slug: string; title: string; blurb: string; file: string; newPath?: string };

export const tools: LegacyTool[] = [
  {
    "slug": "dashboard",
    "title": "لوحة الطالب",
    "blurb": "ما أنجزته ونقاط ضعفك وما التالي، محسوبًا من سجلك على الجهاز.",
    "file": "dashboard.html"
  },
  {
    "slug": "account",
    "title": "الحساب وشهادة الإنجاز",
    "blurb": "حساب طالب وملفك وشهادة إنجاز من نتيجتك.",
    "file": "account.html",
    "newPath": "/account/"
  },
  {
    "slug": "achievements",
    "title": "الإنجازات والمستويات",
    "blurb": "النقاط والمستويات والشارات وتقويم السلسلة.",
    "file": "achievements.html"
  },
  {
    "slug": "analytics",
    "title": "لوحة التحليلات",
    "blurb": "الدروس المكتملة والوقت لكل تخصص ونتائج المحاولات وأضعف الفصول.",
    "file": "analytics.html"
  },
  {
    "slug": "board",
    "title": "لوحة التقييمات",
    "blurb": "المستويات المجتازة وأفضل نتيجة والضعف مجمّعًا بالمفهوم.",
    "file": "board.html"
  },
  {
    "slug": "studio",
    "title": "استوديو المحتوى",
    "blurb": "كتابة فصل: درس ومثال محلول واختبار وحالة قرار، بمعاينة وتصدير ملف.",
    "file": "studio.html"
  },
  {
    "slug": "tutor",
    "title": "اسأل المهندس (محلي)",
    "blurb": "سؤال يجيب عنه محتوى المنصة نفسه بالمقطع والمعادلة والمثال المحلول.",
    "file": "tutor.html"
  },
  {
    "slug": "ask",
    "title": "سؤال وجواب المتعلمين",
    "blurb": "أسئلة وأجوبة بين المتعلمين، قراءة فقط.",
    "file": "ask.html"
  },
  {
    "slug": "player",
    "title": "مشغّل الدروس",
    "blurb": "درس واحد في المرة، بملاحظات وعلامات مرجعية ومتابعة.",
    "file": "player.html"
  },
  {
    "slug": "flashcards",
    "title": "البطاقات التعليمية",
    "blurb": "بطاقات من بنك الأسئلة والدروس، بتكرار متباعد SM-2.",
    "file": "flashcards.html"
  },
  {
    "slug": "bank",
    "title": "بنك الأسئلة",
    "blurb": "أسئلة حسب الموضوع والمستوى.",
    "file": "bank.html"
  },
  {
    "slug": "exams",
    "title": "الامتحانات",
    "blurb": "اختبارات قصيرة وامتحانات تجريبية بمحرك التصحيح القديم.",
    "file": "exams.html"
  },
  {
    "slug": "search",
    "title": "البحث",
    "blurb": "بحث واحد على الدروس وبنك الأسئلة والمكتبة والمشروعات والمسارات، عربي وإنجليزي.",
    "file": "search.html"
  },
  {
    "slug": "admin",
    "title": "الإدارة",
    "blurb": "إدارة محلية للدروس والأسئلة والطلاب.",
    "file": "admin.html"
  },
  {
    "slug": "admin-requests",
    "title": "طلبات فتح التخصصات",
    "blurb": "طلبات فتح التخصصات للمشرف: موافقة أو رفض، وقايمة المستخدمين.",
    "file": "admin-requests.html"
  }
];

export const toolBySlug = (slug: string) => tools.find((t) => t.slug === slug);

/** صفحات قديمة أخرى تعمل وحدها بلا معرّف في الرابط. */
export const extraLegacy: { label: string; file: string }[] = [
  {
    "label": "ابدأ رحلتك",
    "file": "start.html"
  },
  {
    "label": "المسارات",
    "file": "tracks.html"
  },
  {
    "label": "المنهج",
    "file": "curriculum.html"
  },
  {
    "label": "الكورسات",
    "file": "courses.html"
  },
  {
    "label": "المحاضرات",
    "file": "lectures.html"
  },
  {
    "label": "المشروعات",
    "file": "projects.html"
  },
  {
    "label": "المكتبة الهندسية",
    "file": "library.html"
  },
  {
    "label": "الرف",
    "file": "shelf.html"
  },
  {
    "label": "المراجع",
    "file": "references.html"
  },
  {
    "label": "المختبر",
    "file": "lab.html"
  },
  {
    "label": "السلسلة",
    "file": "series.html"
  },
  {
    "label": "موضوع نموذجي",
    "file": "topic.html"
  },
  {
    "label": "بوابة التخصص",
    "file": "track-gate.html"
  },
  {
    "label": "اختبار الأس",
    "file": "synthetic.html"
  }
];