export type ContentStatus = "DRAFT" | "NEEDS_VERIFICATION" | "VERIFIED" | "PUBLISHED";

export const STATUS_LABEL: Record<ContentStatus, string> = {
  DRAFT: "مسودة",
  NEEDS_VERIFICATION: "بحاجة لتحقق",
  VERIFIED: "مُوثَّق",
  PUBLISHED: "منشور",
};

export const STATUS_HINT: Record<ContentStatus, string> = {
  DRAFT: "مكتوب ولسه ما اتراجعش",
  NEEDS_VERIFICATION: "مكتوب ومربوط بمصدر، ومستني مراجعة بشرية",
  VERIFIED: "اتطابق مع مصدره واتعتمد",
  PUBLISHED: "ظاهر للمستخدم النهائي",
};

export type SourceTier = "A" | "B" | "C" | "D";

export const TIER_LABEL: Record<SourceTier, string> = {
  A: "معيار أو دليل رسمي",
  B: "كتاب أو بحث محكّم",
  C: "دليل تقني موثوق",
  D: "محاضرة أو فيديو يحتاج تحققًا",
};

export type AccessStatus = "FULL" | "PARTIAL" | "ABSTRACT_ONLY" | "UNAVAILABLE";

export const ACCESS_LABEL: Record<AccessStatus, string> = {
  FULL: "مقروء كامل",
  PARTIAL: "جزئي",
  ABSTRACT_ONLY: "ملخص فقط",
  UNAVAILABLE: "غير متاح",
};

/** دليل المصدر: إيه اللي اتفتح فعلًا وقت كتابة الدرس. */
export type EvidenceTier = "page" | "outside" | "link" | "assumption";

export const EVIDENCE_LABEL: Record<EvidenceTier, string> = {
  page: "صفحة مقروءة",
  outside: "وثيقة رسمية برّه المكتبة",
  link: "لينك بس",
  assumption: "قيمة افتراضية",
};

/** قرار إعادة نشر الملف نفسه على المنصة — مش وصف الحقوق بالنثر.
    own = عمل المكتبة · public-domain = ملك عام · licensed = مرخّص · forbidden = ممنوع · unknown = مش معروف */
export type RedistributeStatus = "own" | "public-domain" | "licensed" | "forbidden" | "unknown";

export const REDISTRIBUTE_LABEL: Record<RedistributeStatus, string> = {
  own: "عمل المكتبة — إعادة النشر مسموحة",
  "public-domain": "ملك عام — إعادة النشر مسموحة",
  licensed: "مرخّص — إعادة النشر مسموحة",
  forbidden: "ممنوع التخزين أو إعادة النشر",
  unknown: "غير محدد — ممنوع التخزين لحد ما يتحدد",
};

export interface SourceRecord {
  /** SRC-0001 … the identifier every claim points at. */
  srcId: string;
  type: "book" | "standard" | "paper" | "video" | "lecture" | "page" | "dataset";
  typeLabel: string;
  title: string;
  author: string;
  year: string;
  language: string;
  location: string;
  access: AccessStatus;
  rights: string;
  /** قرار إعادة النشر. غيابه = unknown = ممنوع. */
  redistribute?: RedistributeStatus;
  tier: SourceTier;
  status: ContentStatus;
  note?: string;
  /* ---- حقول سجل المصدر الموسّع (اختيارية، ما بتكسرش السجلات القديمة) ----
     الشكل: { id, title, authors, publisher, year, pages, url, tier, crop }
     - evidence: إيه اللي اتفتح فعلًا (صفحة / وثيقة برّه المكتبة / لينك / افتراض).
     - pages: الصفحات بالنص زي ما هي في الوثيقة («70-1…70-6»، «9–11»).
     - crop: مسار صورة الكروب اللي بتثبت الرقم — داخلي، مش بيتعرض للطالب.
       لو اتفتح للطالب: ٦٤٨ من ٦٨١ ملف مش موجود على الديسك (جرد ٨ ديسمبر ٢٠٢٦) — الشغل
       مش إظهار الحقل، الشغل رندر ٦٤٨ صفحة. الحقل ده مش «فيتشر جاهز محتاج تشغيل». */
  authors?: string;
  publisher?: string;
  pages?: string;
  url?: string;
  evidence?: EvidenceTier;
  crop?: string;
  /* ---- ربط الهوية: الوثيقة مربوطة بالملف والبصمة، مش برقم ----
     libId/libFile/libSha256 من docs/library-manifest.csv (البادئة LIB-).
     libStatus: BOUND = في المانيفست · NO_LIB_COPY = وثيقة مش في المكتبة ·
     INTERNAL = إنتاج داخلي للمكتبة، مالوش وثيقة خارجية. */
  libId?: string;
  libFile?: string;
  libSha256?: string;
  libStatus?: "BOUND" | "NO_LIB_COPY" | "INTERNAL";
  internal?: boolean;
}

export interface Track {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  tagline: string;
  description: string;
  topics: string[];
  lessonTotal: number;
  published: number;
  accent: "accent" | "gold" | "brand" | "accent-strong";
}

export interface Claim {
  id: string;
  text: string;
  srcId: string;
  locator: string;
  status: ContentStatus;
  /** صفحات المصدر بالنص، زي ما هي في الوثيقة. */
  pages?: string;
  /** true لو الرقم افتراضي إحنا حاطينه — لازم يبان على الشاشة جنبه. */
  assumption?: boolean;
  /** الاقتباس الحرفي من الصفحة المطبوعة. غيابه = ادعاء بلا دليل. */
  quote?: string;
  /** verified = الرقم مكتوب في الصفحة · derived = محسوب · none = بلا رقم */
  numberStatus?: "verified" | "derived" | "none";
  /** كود/إصدار أحدث لو المصدر مُلغى — بيمنع تقديم مواصفة ملغاة كأنها نافذة. */
  supersededBy?: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  answer: number;
  explain: string;
}

export interface LessonSection {
  heading: string;
  body: string[];
  /** Optional display equation rendered with KaTeX. */
  latex?: string;
  srcId?: string;
  /** Optional table under the body. Every cell must come from the source page. */
  table?: { caption?: string; head: string[]; rows: string[][] };
}

export interface LessonStep {
  title: string;
  latex?: string;
  note?: string;
}

export interface Lesson {
  slug: string;
  trackId: string;
  /** Visual grouping inside a course page: fundamentals / drinking / wastewater. */
  strand?: "fundamentals" | "drinking" | "wastewater";
  title: string;
  subtitle: string;
  summary: string;
  level: string;
  status: ContentStatus;
  updatedAt: string;
  published: boolean;
  primarySrcId: string;
  read: {
    intro: string;
    sections: LessonSection[];
    symbols: { symbol: string; meaning: string; unit: string }[];
  };
  watch: {
    chapters: { at: string; title: string; text: string }[];
    note: string;
  };
  solve: {
    problem: string;
    given: { label: string; value: string; unit: string }[];
    steps: LessonStep[];
    answer: { label: string; value: string; unit: string }[];
  };
  limits: string[];
  quiz: QuizQuestion[];
  claims: Claim[];
}
