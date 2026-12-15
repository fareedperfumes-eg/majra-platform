/* مولَّد تلقائيًا من scripts/build-series-videos.mjs — متعدّلوش بإيد.
   المصدر: content/series/videos.json. الفيديو على يوتيوب (غير مدرج) والصفحة بتعرض embed. */
export const SERIES_VIDEOS: Record<string, string> = {

};

export const SERIES_POSTERS: Record<string, string> = {

};

export const seriesVideo = (id: string): string | undefined => SERIES_VIDEOS[id];
export const seriesPoster = (id: string): string | undefined => SERIES_POSTERS[id];
