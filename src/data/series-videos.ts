/* مولَّد تلقائيًا من scripts/build-series-videos.mjs — متعدّلوش بإيد.
   المصدر: content/series/videos.json. الفيديو على يوتيوب (غير مدرج) والصفحة بتعرض embed. */
export const SERIES_VIDEOS: Record<string, string> = {
  "gw-s1-e1": "E-C1-TRhR_o",
  "gw-s1-e10": "mSN2EcQ-0cs",
  "gw-s1-e11": "FBTMcIuey6U",
  "gw-s1-e12": "v89-cLuKwIk",
  "gw-s1-e13": "Gy44kZGhBec",
  "gw-s1-e2": "qys5kfDNK_0",
  "gw-s1-e3": "Xu4VbkBIYpA",
  "gw-s1-e4": "kYwVqdakPWY",
  "gw-s1-e5": "s6aqf6TB6W0",
  "gw-s1-e6": "ju0uXHDsN5M",
  "gw-s1-e7": "buFx6vCYO9E",
  "gw-s1-e8": "AIVmlf4XFas",
  "gw-s1-e9": "nzbaiiSpzCI",
};

export const SERIES_POSTERS: Record<string, string> = {
  "gw-s1-e1": "https://i.ytimg.com/vi/E-C1-TRhR_o/hqdefault.jpg",
  "gw-s1-e10": "https://i.ytimg.com/vi/mSN2EcQ-0cs/hqdefault.jpg",
  "gw-s1-e11": "https://i.ytimg.com/vi/FBTMcIuey6U/hqdefault.jpg",
  "gw-s1-e12": "https://i.ytimg.com/vi/v89-cLuKwIk/hqdefault.jpg",
  "gw-s1-e13": "https://i.ytimg.com/vi/Gy44kZGhBec/hqdefault.jpg",
  "gw-s1-e2": "https://i.ytimg.com/vi/qys5kfDNK_0/hqdefault.jpg",
  "gw-s1-e3": "https://i.ytimg.com/vi/Xu4VbkBIYpA/hqdefault.jpg",
  "gw-s1-e4": "https://i.ytimg.com/vi/kYwVqdakPWY/hqdefault.jpg",
  "gw-s1-e5": "https://i.ytimg.com/vi/s6aqf6TB6W0/hqdefault.jpg",
  "gw-s1-e6": "https://i.ytimg.com/vi/ju0uXHDsN5M/hqdefault.jpg",
  "gw-s1-e7": "https://i.ytimg.com/vi/buFx6vCYO9E/hqdefault.jpg",
  "gw-s1-e8": "https://i.ytimg.com/vi/AIVmlf4XFas/hqdefault.jpg",
  "gw-s1-e9": "https://i.ytimg.com/vi/nzbaiiSpzCI/hqdefault.jpg",
};

export const seriesVideo = (id: string): string | undefined => SERIES_VIDEOS[id];
export const seriesPoster = (id: string): string | undefined => SERIES_POSTERS[id];
