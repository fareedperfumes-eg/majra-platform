export interface NavItem {
  id: string;
  label: string;
  href: string | null;
  /** 1 = live in this build, 2 = planned for the next phase. */
  /** ظاهر في الشريط العلوي؛ الباقي بيدخل قائمة «المزيد». */
  primary?: boolean;
  phase: 1 | 2;
}

/** The eleven sections agreed for the academy. Only phase-1 routes carry a link. */
export const sections: NavItem[] = [
  { primary: true, id: "home", label: "الرئيسية", href: "/", phase: 1 },
  { id: "start", label: "ابدأ رحلتك", href: "/lessons/manning-equation/", phase: 1 },
  { primary: true, id: "tracks", label: "المسارات التعليمية", href: "/lessons/", phase: 1 },
  { primary: true, id: "curriculum", label: "المنهج الأكاديمي", href: "/curriculum/", phase: 1 },
  { id: "courses", label: "الكورسات", href: null, phase: 2 },
  { id: "lectures", label: "المحاضرات", href: "/lectures/", phase: 1 },
  { primary: true, id: "lab", label: "المختبر التفاعلي", href: "/calculators/", phase: 1 },
  { id: "questions", label: "بنك الأسئلة", href: "/bank/", phase: 1 },
  { id: "exams", label: "الامتحانات", href: null, phase: 2 },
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
  { id: "references", label: "المراجع", href: "/references/", phase: 1 },
  { id: "projects", label: "المشروعات", href: "/projects/", phase: 1 },
  { id: "ask", label: "اسأل المهندس", href: null, phase: 2 },
];

export const primaryNav = sections.filter((s) => s.phase === 1 && s.primary);

export const moreNav = sections.filter((s) => s.phase === 1 && !s.primary && s.id !== "home");
