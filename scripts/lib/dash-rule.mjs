// قاعدة «الشرطة بين رقمين»: الشرطة في نص عربي إما مدى (150-200 mm) أو جزء من اسم موضع
// (Figure 6-49 · Table 4-2 · 634-4.2 · 5-5.14). التانية مش مدى، وتحويلها لـ«من … إلى …»
// بيحرّف ترقيم المصدر — نفس الغلط اللي البوابات بتصلحه.
//
// المدى الحقيقي: رقم صافي، شرطة، رقم صافي. أي حرف أو نقطة على أي طرف = اسم موضع.

const POSITION_WORDS =
  /\b(?:Figures?|Fig\.?|Tables?|Tab\.?|Sections?|Sec\.?|Appendices|Appendix|App\.?|Chapters?|Ch\.?|Equations?|Eq\.?|Parts?|Volumes?|Vol\.?|Numbers?|No\.?|Standards?|Specs?|Spec\.?)\s*[\dA-Za-z][\dA-Za-z.\-]*/gi;

/** يشيل أسماء المواضع اللي شكلها رقم مركّب، ويسيب المدى. */
export function stripCompoundRefs(s) {
  return String(s)
    .replace(POSITION_WORDS, " ")
    .replace(/\b\d+(?:\.\d+)+-\d+(?:\.\d+)*\b/g, " ")
    .replace(/\b\d+-\d+(?:\.\d+)+\b/g, " ");
}

/** true لو النص فيه مدى عددي حقيقي لازم يتكتب «من … إلى …». */
export function hasNumericRange(s) {
  return /\d\s*-\s*\d/.test(stripCompoundRefs(s));
}
