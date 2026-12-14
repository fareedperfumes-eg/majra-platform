// تصنيف المجالات — دالة تُحسب وقت البناء، مش قايمة مكتوبة ولا حقل مخزّن.
// المرجع: docs/DOMAIN-CLASSIFICATION.md — أي تعديل على القواعد يتسجل هناك الأول.

export const DOMAIN_KEYS = [
  'sayl',        // سيول
  'ri',          // ري
  'tabtin',      // تبطين
  'tahliya',     // تحلية
  'mu3alaga',    // معالجة
  'reuse',       // إعادة استخدام
  'shurb',       // مياه شرب
  'jawfiya',     // مياه جوفية
  'turab',       // تربة
  'idara',       // إدارة التنفيذ والعقود
  'qiyasat',     // قياسات وبيانات
];

// المستوى الأول: تعيين صريح بالكود. يسبق كل حاجة.
export const CODE_DOMAIN = {
  48: 'sayl', 174: 'sayl', 50: 'sayl', 49: 'sayl', 51: 'sayl', 261: 'sayl',
  264: 'sayl', 265: 'sayl', 277: 'sayl', 313: 'sayl', 370: 'sayl', 309: 'sayl',
  268: 'sayl', 274: 'sayl', 310: 'sayl', 308: 'sayl', 478: 'sayl', 476: 'sayl',
  267: 'sayl', 312: 'sayl', 475: 'sayl', 43: 'sayl', 281: 'sayl', 295: 'sayl',
  307: 'sayl', 477: 'sayl', 266: 'sayl', 173: 'sayl', 53: 'sayl', 371: 'sayl',
  52: 'jawfiya',
  129: 'shurb', 247: 'shurb',
  284: 'idara', 278: 'idara', 275: 'idara', 305: 'idara', 276: 'idara', 306: 'idara',
  65: 'qiyasat', 66: 'qiyasat', 194: 'qiyasat',
};

// المستوى الثاني: عنوان الفصل.
export const CHAPTER_KEYWORDS = {
  sayl: ['سيول', 'تصريف', 'فيضان', 'فيضانات', 'أمطار', 'حصاد', 'جفاف', 'رواسب', 'أنهار', 'نهر', 'مجرى', 'واد', 'حوض', 'سدود', 'السد', 'حاجز', 'حواجز', 'مخرات'],
  ri: ['ري', 'ترع', 'ترعة', 'قناة', 'قنوات', 'صرف زراعي', 'بزل', 'توزيع المياه'],
  tabtin: ['تبطين', 'بطانة', 'بوطنة', 'أغشية التبطين'],
  tahliya: ['تحلية', 'تناضح', 'ملوحة', 'محلول ملحي'],
  mu3alaga: ['معالجة', 'مياه عادمة', 'صرف صحي', 'تنقية', 'حمأة', 'تهوية'],
  reuse: ['إعادة استخدام', 'مياه مستصلحة', 'معالجة ثلاثية'],
  shurb: ['مياه الشرب', 'الشرب', 'شبكة توزيع', 'تعقيم', 'كلور', 'عدّاد'],
  jawfiya: ['جوفي', 'جوفية', 'الطبقة الجوفية', 'بئر جوفي', 'آبار جوفية'],
  turab: ['تربة', 'التربة', 'دمك', 'دك', 'انتفاخ', 'انكماش'],
  idara: ['عقود', 'عقد', 'مقايسة', 'كميات', 'مناقصة', 'إشراف', 'إدارة المشروع', 'حوكمة', 'تشريع'],
  qiyasat: ['قياسات', 'بيانات', 'مسح', 'استشعار', 'نظم معلومات جغرافية'],
};

// المستوى الثالث: عنوان البطاقة و source_ref فقط — لا المتن.
export const CARD_KEYWORDS = {
  sayl: ['سيول', 'تصريف', 'فيضان', 'فيضانات', 'أمطار', 'حصاد', 'جفاف', 'رواسب', 'أنهار', 'نهر', 'مجرى', 'واد', 'حوض', 'سد', 'سدود', 'حاجز', 'حواجز', 'مخرات', 'جريان سطحي'],
  ri: ['ري', 'ترعة', 'ترع', 'قناة', 'قنوات', 'بزل', 'صرف زراعي'],
  tabtin: ['تبطين', 'بطانة', 'بوطنة', 'geomembrane', 'بولي إيثيلين', 'أغشية التبطين'],
  tahliya: ['تحلية', 'تناضح عكسي', 'محلول ملحي', 'أغشية'],
  mu3alaga: ['معالجة', 'مياه عادمة', 'صرف صحي', 'حمأة', 'تنقية', 'تهوية'],
  reuse: ['إعادة استخدام', 'مياه مستصلحة', 'معالجة ثلاثية', 'مياه معالجة'],
  shurb: ['مياه الشرب', 'مياه شرب', 'شبكة توزيع', 'تعقيم', 'كلور', 'عدّاد', 'خزان أرضي', 'وصلات منزلية'],
  jawfiya: ['مياه جوفية', 'جوفي', 'جوفية', 'بئر جوفي', 'آبار جوفية', 'آبار التغذية', 'تغذية جوفية', 'الطبقة الجوفية', 'سحب جوفي', 'هبوط المياه الجوفية'],
  turab: ['تربة', 'دمك', 'دك', 'انتفاخ', 'انكماش', 'حدود أتربرج', 'تصنيف التربة', 'التربة'],
  idara: ['عقد', 'عقود', 'مقايسة', 'جدول كميات', 'مناقصة', 'إشراف', 'إدارة المشروع', 'حوكمة', 'تشريع', 'مسؤولية', 'صلاحيات'],
  qiyasat: ['قياس', 'قياسات', 'بيانات', 'مسح', 'مقياس', 'استشعار', 'نظم معلومات جغرافية', 'تحليل بيانات'],
};

// موضوع المجلد الافتراضي — آخر سلسلة الوراثة.
export const VOLUME_DOMAIN = {
  v1: 'sayl', v2: 'sayl', v3: 'sayl', v4: 'tahliya', v5: 'sayl', v6: 'sayl',
  v7: 'sayl', v8: 'sayl', v9: 'jawfiya', v10: 'shurb', v11: 'reuse',
  v12: 'turab', v13: 'ri', v14: 'tabtin',
};

// استثناءات معلنة بالبطاقة — قرار والد مكتوب، معدودة في docs/DOMAIN-CLASSIFICATION.md.
export const DECLARED_EXCEPTIONS = {
  'V5.16.031': null,
};

const norm = (s) => String(s || '').replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, '');

function hits(text, keywords) {
  if (!text) return null;
  for (const k of keywords) {
    if (text.includes(k)) return k;
  }
  return null;
}

/**
 * classify({ cardId, code, chapterTitle, cardTitle, sourceRef, volume })
 * => { domain, basis, matched }
 * basis: exception | code | chapter-title | card-title | volume-default | none
 */
export function classify(input) {
  const cardId = input.cardId || input.id || '';
  if (Object.prototype.hasOwnProperty.call(DECLARED_EXCEPTIONS, cardId)) {
    return { domain: DECLARED_EXCEPTIONS[cardId], basis: 'exception', matched: cardId };
  }

  const code = String(input.code || '').replace(/[^\d]/g, '');
  if (code && CODE_DOMAIN[code]) {
    return { domain: CODE_DOMAIN[code], basis: 'code', matched: code };
  }

  const chapterTitle = norm(input.chapterTitle);
  const cardTitle = norm(input.cardTitle || input.title);
  const sourceRef = norm(input.sourceRef);

  for (const key of DOMAIN_KEYS) {
    const m = hits(chapterTitle, CHAPTER_KEYWORDS[key]);
    if (m) return { domain: key, basis: 'chapter-title', matched: m };
  }
  for (const key of DOMAIN_KEYS) {
    const m = hits(cardTitle, CARD_KEYWORDS[key]) || hits(sourceRef, CARD_KEYWORDS[key]);
    if (m) return { domain: key, basis: 'card-title', matched: m };
  }

  const vol = input.volume ? String(input.volume).toLowerCase() : '';
  if (VOLUME_DOMAIN[vol]) {
    return { domain: VOLUME_DOMAIN[vol], basis: 'volume-default', matched: vol };
  }
  return { domain: null, basis: 'none', matched: '' };
}

export const DOMAIN_LABELS = {
  turab: 'تربة',
  tabtin: 'تبطين',
  tahliya: 'تحلية',
  mu3alaga: 'معالجة',
  reuse: 'إعادة استخدام',
  jawfiya: 'مياه جوفية',
  shurb: 'مياه شرب',
  ri: 'ري',
  sayl: 'سيول',
  idara: 'إدارة التنفيذ والعقود',
  qiyasat: 'قياسات وبيانات',
};
