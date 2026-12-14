/* تطبيع عربي + جذع خفيف — نسخة واحدة يتشاركها البناء والمحرك.
 *
 * الجذع الخفيف (light stemmer) بيشيل السوابق واللواحق الشائعة بس، من غير قاموس:
 * ال · وال · بال · كال · فال · لل  →  وشيل  ات · ون · ين · ان · ها · هم · هن · كم · ية · ه · ي
 * مش جذر لغوي كامل — ده تقريب كافي إن «الملوحة» و«ملوحة» و«ملوحته» يلتقوا على مفتاح واحد.
 */
export const DIACRITICS = /[\u064B-\u0652\u0670\u0640]/g;

export const STOP = new Set(
  ("ما ماذا لماذا كيف متى اين أين كم من عن في على الى إلى مع او أو و ثم هذا هذه ذلك تلك التي الذي هو هي هم كان كانت يكون تكون قد لقد لكن لكنه لان لأن اذا إذا كل بعض غير بين عند حتى لا لم لن هل أى اي أي كيفيه كيفية يعني").split(/\s+/)
);

export function norm(s) {
  return String(s || "")
    .replace(DIACRITICS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\w\u0621-\u064A]+/g, " ")
    .toLowerCase()
    .trim();
}

const PREFIXES = ["وال", "بال", "كال", "فال", "ال", "لل", "و", "ب", "ك", "ف"];
const SUFFIXES = ["اتها", "اتهم", "يتها", "ونها", "ات", "ون", "ين", "ان", "ها", "هم", "هن", "كم", "يتها", "يه", "ية", "ه", "ي"];

export function stem(word) {
  let w = word;
  for (const p of PREFIXES) {
    if (w.length - p.length >= 3 && w.startsWith(p)) {
      w = w.slice(p.length);
      break;
    }
  }
  for (const s of SUFFIXES) {
    if (w.length - s.length >= 3 && w.endsWith(s)) {
      w = w.slice(0, -s.length);
      break;
    }
  }
  return w;
}

export function tokens(s) {
  return norm(s)
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOP.has(t))
    .map(stem)
    .filter((t) => t.length >= 3);
}
