// قاعدة واحدة لـ«الصفحة غير متحققة»: البوابة والصفحة بيقروا منها الاتنين، عشان ما يبقاش
// فيه قاعدتين بتتفقوا في يوم وتختلفوا في يوم.
// doc_status مبني على نسخة المكتبة: measured = مقيس على نسختنا، مش مطابق للطبعة الرسمية.
export const EDITION_MISMATCH = "edition-mismatch";
export const NO_TEXT = new Set(["no-text", "extract"]);

const PAGE_RE = /(?:^|[\s·(])ص(?:فحة|فحات)?\s*[٠-٩\d]+/;
const SECTION_RE = /(?:القسم|قسم|البند|بند|§|section)\s*[٠-٩\d]/i;
// ترقيم باب-صفحة (II.5-20): ترقيم الوثيقة نفسها، محصّن ضد الطبعة.
const PART_PAGE_RE = /[IVX]{1,4}\s*\.\s*\d+\s*-\s*\d+/;

export function classifyRef(ref, status) {
  const s = String(status || "").trim().toLowerCase().replace(/_/g, "-");
  const hasPage = PAGE_RE.test(String(ref || ""));
  const hasSection = SECTION_RE.test(String(ref || ""));
  const partPage = PART_PAGE_RE.test(String(ref || ""));
  let needsFlag = false;
  if (hasPage) {
    if (s === "no-text") needsFlag = true;
    else if (s === "extract") needsFlag = !partPage;
    else if (s === EDITION_MISMATCH) needsFlag = !hasSection;
  }
  return { status: s, hasPage, hasSection, partPage, needsFlag, blocked: s === EDITION_MISMATCH || NO_TEXT.has(s) };
}
