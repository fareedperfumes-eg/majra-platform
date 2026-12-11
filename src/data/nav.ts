export interface NavItem {
  id: string;
  label: string;
  /** كل بند ليه صفحة. مفيش بند بـnull: البند اللي مش مبني ليه صفحة بتقول كده. */
  href: string;
  /** 1 = جاهز في البناء ده، 2 = اتبنى في التوسعة ولسه محتاج محتوى. */
  phase: 1 | 2;
  /** ظاهر في الشريط العلوي؛ الباقي بيدخل قائمة «المزيد». */
  primary?: boolean;
}

/**
 * الأقسام ثلاثون: ٢٣ جاهزة في البناء ده (phase 1) و٧ في التوسعة (phase 2).
 * القاعدة الملزمة: كل بند ظاهر في القايمة بيفتح صفحة موجودة فعلًا (٢٠٠ على الرابط الحيّ).
 * الفحص الآلي: scripts/check-nav-live.mjs.
 */
export const sections: NavItem[] = [
  { primary: true, id: "home", label: "الرئيسية", href: "/", phase: 1 },
  { id: "start", label: "ابدأ رحلتك", href: "/lessons/manning-equation/", phase: 1 },
  { primary: true, id: "tracks", label: "المسارات التعليمية", href: "/lessons/", phase: 1 },
  { primary: true, id: "curriculum", label: "المنهج الأكاديمي", href: "/curriculum/", phase: 1 },
  { id: "courses", label: "الكورسات", href: "/courses/", phase: 2 },
  { id: "lectures", label: "المحاضرات", href: "/lectures/", phase: 1 },
  { primary: true, id: "lab", label: "المختبر التفاعلي", href: "/calculators/", phase: 1 },
  { id: "encyclopedia", label: "الموسوعة", href: "/encyclopedia/", phase: 1 },
  { id: "questions", label: "بنك الأسئلة", href: "/bank/", phase: 1 },
  { id: "exams", label: "الامتحانات", href: "/exam/", phase: 1 },
  { id: "review", label: "بطاقات المراجعة", href: "/review/", phase: 1 },
  { primary: true, id: "topics", label: "الموضوعات", href: "/topics/", phase: 1 },
  { id: "sims", label: "المحاكيات", href: "/sims/", phase: 1 },
  { id: "series", label: "السلاسل", href: "/series/", phase: 1 },
  { id: "lab3d", label: "ثلاثة أبعاد", href: "/lab3d/", phase: 1 },
  { id: "tools", label: "الأدوات", href: "/tools/", phase: 1 },
  { primary: true, id: "glossary", label: "المسرد", href: "/glossary/", phase: 1 },
  { primary: true, id: "library", label: "المكتبة الهندسية", href: "/library/", phase: 1 },
  { id: "media", label: "الوسائط", href: "/media/", phase: 1 },
  { id: "shelf", label: "الرف", href: "/shelf/", phase: 1 },
  { id: "cards", label: "الكروت", href: "/cards/", phase: 1 },
  { id: "search", label: "البحث", href: "/search/", phase: 1 },
  { id: "projects", label: "المشروعات", href: "/projects/", phase: 1 },
  { id: "references", label: "المصادر", href: "/references/", phase: 1 },
  { id: "ask", label: "اسأل المهندس", href: "/ask/", phase: 2 },
  { id: "my", label: "مساري", href: "/my/", phase: 2 },
  { id: "status", label: "حالة المنصة", href: "/status/", phase: 2 },
  { id: "progress", label: "تحليل نقاط الضعف", href: "/progress/", phase: 2 },
  { id: "teacher", label: "شاشة المدرّس", href: "/teacher/", phase: 2 },
  { id: "admin", label: "شاشة الأدمن", href: "/admin/", phase: 2 },
  { id: "account", label: "الحساب المحلي", href: "/account/", phase: 2 },
];

// حارس وقت البناء: بند بلا مسار، أو مسار مكرر، بيفشّل البناء بدل ما يظهر ساكت في القايمة.
const seen = new Set<string>();
for (const item of sections) {
  if (!item.href || !item.href.startsWith("/")) {
    throw new Error(`nav: البند «${item.label}» مالوش مسار — كل بند لازم يفتح صفحة.`);
  }
  if (seen.has(item.href)) throw new Error(`nav: المسار ${item.href} مكرر في القايمة.`);
  seen.add(item.href);
}

export const primaryNav = sections.filter((s) => s.primary);

export const moreNav = sections.filter((s) => !s.primary && s.id !== "home");
