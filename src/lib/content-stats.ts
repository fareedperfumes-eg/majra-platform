// أرقام المنصة عن نفسها — محسوبة من نفس البيانات اللي الصفحات بتبني بيها، مرة واحدة.
// أي رقم مكتوب بالإيد في صفحة بيتحوّل لقراءة من هنا، عشان مستحيل صفحتين يقولوا رقمين.
import { allEpisodes, episodesWithVideo, seasons } from "@/data/series";
import { capstone, courses } from "@/data/courses";
import { curriculum } from "@/data/curriculum";
import { lessons, publishedLessons } from "@/data/lessons";

const episodesAvailable = allEpisodes.filter((e) => e.status === "available").length;

export const contentStats = {
  /** سلاسل ليها حلقات مكتوبة (في series.ts) */
  seasons: seasons.length,
  episodesTotal: allEpisodes.length,
  episodesAvailable,
  episodesDraft: allEpisodes.length - episodesAvailable,
  episodesWithVideo,
  /** سلاسل المنهج المخطط (في curriculum.ts) — تشمل اللي لسه بلا حلقات */
  curriculumSeries: curriculum.series.length,
  levels: curriculum.levels.length,
  paths: curriculum.paths.length,
  lessonsTotal: lessons.length,
  lessonsPublished: publishedLessons.length,
  lessonsDraft: lessons.length - publishedLessons.length,
  courses: courses.length,
  capstone: capstone ? 1 : 0,
  courseTitles: courses.map((c) => c.ar),
} as const;
