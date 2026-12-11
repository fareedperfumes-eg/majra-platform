// قايمة أنواع البطاقات — مصدر واحد.
//
// قرار المالك ١١ ديسمبر ٢٠٢٦: كان فيه تلات قوايم أنواع في تلات ملفات
// (build-cards · build-encyclopedia · check-encyclopedia)، فبوابة بتقبل نوع
// والبناء بيرفضه، و١٦ بطاقة دخلت الشجرة بنوع البناء مش عارفه. طول ما في
// مكانين بيقولوا رأيهم في نفس الحاجة، واحد فيهم هيبقى غلط وهيتكتشف بعد النشر.
//
// أي نوع جديد يتضاف هنا وبس. المانيفست يقدر يزوّد أنواع خاصة بالمجلد،
// وده بيمرر عبر cardTypesFor().

export const CORE_CARD_TYPES = ["concept", "rule", "number", "example", "mistake", "check"];

// أنواع أضافها المالك بعد المجموعة الأساسية، ولكل واحد سبب مسجّل في تاريخه:
// absence         — إثبات غياب، دليله البحث مش صفحة.
// advisory        — تعليق من فريق المنصة، مش مقتبس من الوثيقة.
// derived         — بطاقة مشتقة باقتباس فاضي، بتشاور على أصلها.
// printed_caption — تعليق شكل/جدول مطبوع: مش جملة، ومعفى من شرط آخر محرف.
export const EXTENDED_CARD_TYPES = ["absence", "advisory", "derived", "printed_caption"];

export const CARD_TYPES = [...CORE_CARD_TYPES, ...EXTENDED_CARD_TYPES];
export const CARD_TYPES_SET = new Set(CARD_TYPES);

/** أنواع المجلد المعلنة في المانيفست + القايمة الموحّدة. */
export function cardTypesFor(extra = []) {
  return new Set([...CARD_TYPES, ...(extra || [])]);
}
