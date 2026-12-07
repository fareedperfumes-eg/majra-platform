/* مولَّد تلقائيًا من scripts/build-lesson-videos.mjs — متعدّلوش بإيد. */
export const LESSON_VIDEOS: Record<string, string> = {
  "water-treatment-systems": "/media/lessons/water-treatment-systems.mp4",
};

export const LESSON_POSTERS: Record<string, string> = {

};

export const lessonVideo = (slug: string): string | undefined => LESSON_VIDEOS[slug];
export const lessonPoster = (slug: string): string | undefined => LESSON_POSTERS[slug];
