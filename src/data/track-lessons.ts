/**
 * الوصلة بين الوحدة في المنهج والدرس في الفهرس.
 *
 * المفتاح مش مخترع: `courses.ts` بيربط كل مسار (كورس) بأرقام سلاسله، وكل وحدة
 * كودها بيبدأ برقم السلسلة (`20-01` ← سلسلة `20`)، وكل درس فيه `trackId`.
 * فالعلاقة: وحدة ← سلسلة ← مسار ← دروس المسار. مفيش مطابقة عناوين ولا تخمين،
 * والوحدة اللي مسارها لسه بلا دروس بتقول كده صراحةً بدل ما تدوّر على درس مش موجود.
 */
import { courses } from "@/data/courses";
import { lessons } from "@/data/lessons";

export type TrackLesson = { slug: string; title: string; level: string; published: boolean };

/** رقم السلسلة ← معرّف المسار («20» ← «site»). */
export const courseOfSeries: Record<string, string> = (() => {
  const out: Record<string, string> = {};
  for (const c of courses) for (const s of c.series) out[s.n] = c.id;
  return out;
})();

/** معرّف المسار ← بياناته، عشان الصفحة تكتب اسم المسار مش الكود. */
export const courseMeta: Record<string, { code: string; ar: string; en: string }> = (() => {
  const out: Record<string, { code: string; ar: string; en: string }> = {};
  for (const c of courses) out[c.id] = { code: c.code, ar: c.ar, en: c.en };
  return out;
})();

/** معرّف المسار ← دروسه من الفهرس (منشور ومش منشور، كل واحد بحالته). */
export const lessonsByCourse: Record<string, TrackLesson[]> = (() => {
  const out: Record<string, TrackLesson[]> = {};
  for (const l of lessons) {
    const t = (l as { trackId?: string }).trackId;
    if (!t) continue;
    (out[t] ??= []).push({
      slug: l.slug,
      title: l.title,
      level: l.level,
      published: Boolean(l.published),
    });
  }
  for (const k of Object.keys(out)) {
    out[k].sort((a, b) => a.title.localeCompare(b.title, "ar"));
  }
  return out;
})();

/** عدد الدروس المنشورة في كل مسار — الرقم اللي بيتكتب على المسار وعلى الوحدة. */
export const publishedByCourse: Record<string, number> = (() => {
  const out: Record<string, number> = {};
  for (const [id, list] of Object.entries(lessonsByCourse)) {
    out[id] = list.filter((l) => l.published).length;
  }
  return out;
})();

/** مسار الوحدة من كودها («20-01» ← «site»)، أو null لو السلسلة مش مربوطة بمسار. */
export function courseOfUnit(unitCode: string): string | null {
  const series = String(unitCode || "").split("-")[0];
  return courseOfSeries[series] ?? null;
}
