/* قارئ المجلدات: كل مجلد متحوّل لصفحاته كما هي، مقسّم على فصوله من فهرسه المطبوع.
   الصور مولَّدة من ملف الـPDF نفسه، فالنص على الصفحة هو نص الكتاب بالحرف. */
export interface ReaderChapter {
  n: number;
  ar: string;
  from: number;
  to: number;
}
export interface Reader {
  id: string;
  volumeId: string;
  ar: string;
  series: string;
  pages: number;
  pdf: string;
  chapters: ReaderChapter[];
}

export const readers: Reader[] = [
  {
    id: "ports-1",
    volumeId: "vol-ports-1",
    ar: "الموانئ · المجلد الأول: أساسيات هندسة الموانئ والتخطيط والتصميم العام",
    series: "الموسوعة الهندسية الشاملة للموانئ والمنشآت البحرية والسواحل",
    pages: 76,
    pdf: "MAWRID_Vol1_Ports_Final.pdf",
    chapters: [
      { n: 1, ar: "مدخل إلى هندسة الموانئ والمنشآت البحرية", from: 9, to: 15 },
      { n: 2, ar: "تصنيف الموانئ والمنشآت المتخصصة", from: 16, to: 21 },
      { n: 3, ar: "مكونات الميناء والمناطق الوظيفية", from: 22, to: 26 },
      { n: 4, ar: "البضائع وأنظمة المناولة", from: 27, to: 31 },
      { n: 5, ar: "السفن وسفينة التصميم", from: 32, to: 36 },
      { n: 6, ar: "تخطيط الميناء الرئيسي والطلب", from: 37, to: 40 },
      { n: 7, ar: "المدخل والقناة والمناطق الملاحية", from: 41, to: 44 },
      { n: 8, ar: "الأرصفة والساحات والسعة", from: 45, to: 49 },
      { n: 9, ar: "بدائل التخطيط وتقييمها ودراسات الجدوى", from: 50, to: 54 },
      { n: 10, ar: "البنية التحتية والمرافق", from: 55, to: 58 },
      { n: 11, ar: "الاعتبارات البيئية والتنظيمية", from: 59, to: 62 },
      { n: 12, ar: "دراسة حالة تخطيط ميناء مفاهيمي", from: 63, to: 66 },
      { n: 13, ar: "الملاحق: بنك أسئلة وحلول · المراجع · المعجم · فهرس الأشكال والجداول", from: 67, to: 76 },
    ],
  },
];

export const readerById = (id: string) => readers.find((r) => r.id === id);
