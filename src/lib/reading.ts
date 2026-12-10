import hours from "@/data/hours.json";

/** وقت القراءة المقدر: نفس الثابت المعلن على المنصة (١٥٠ كلمة/دقيقة).
 *  المدة مش بتتكتب بالإيد في بيانات الدرس — بتتحسب من كلماته. */
export const READING_WPM = hours.constants.reading_wpm;

const SKIP = new Set([
  "slug",
  "trackId",
  "level",
  "status",
  "updatedAt",
  "primarySrcId",
  "published",
  "minutes",
]);

export function wordsIn(value: unknown): number {
  let n = 0;
  const walk = (v: unknown) => {
    if (typeof v === "string") {
      n += v.split(/\s+/).filter(Boolean).length;
      return;
    }
    if (Array.isArray(v)) {
      v.forEach(walk);
      return;
    }
    if (v && typeof v === "object") {
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) if (!SKIP.has(k)) walk(x);
    }
  };
  walk(value);
  return n;
}

/** دقائق القراءة المقدرة (تقريب لأقرب دقيقة، دقيقة على الأقل). */
export function readingMinutes(value: unknown): number {
  return Math.max(1, Math.round(wordsIn(value) / READING_WPM));
}
