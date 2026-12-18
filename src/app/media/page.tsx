import type { Metadata } from "next";
import { ar } from "@/lib/ar";
import { allEpisodes, episodesWithVideo, seasons } from "@/data/series";
import { MediaBrowser, type MediaEpisode } from "@/components/local/MediaBrowser";

export const metadata: Metadata = {
  title: "الوسائط",
  description: "حلقات المنصة بالفيديو، كل حلقة على مسارها الحقيقي.",
};

const episodesWithPlayer: MediaEpisode[] = seasons.flatMap((s) =>
  s.episodes.map((e) => ({
    id: e.id,
    n: e.n,
    title: e.title,
    seasonId: s.id,
    seasonTitle: s.title,
    video: (e.video as string | undefined) ?? undefined,
    poster: e.poster,
    durationS: e.durationS,
  })),
);

export default function MediaPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">المكتبة</p>
        <h1 className="section-title mt-1">الوسائط</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          {ar(allEpisodes.length)} حلقة على {ar(seasons.length)} سلسلة، منها {ar(episodesWithVideo)} بفيديو.
          مشغّل واحد بدل ما الصفحة تحمّل كل الحلقات مرة واحدة: اختار حلقة من القائمة والمشغّل بيبدّل. صفحة
          كل حلقة فيها نصها وأرقامها ومصادرها.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-ink">الحلقات</h2>
        <MediaBrowser episodes={episodesWithPlayer} />
      </section>

      <div className="card p-3 text-[11px] leading-7 text-muted">
        <p className="font-bold text-ink">سجل المصدر</p>
        <ul className="mt-1 space-y-0.5">
          <li>
            سجل الحلقات: <code dir="ltr">src/data/series.ts</code> — مولَّد من{" "}
            <code dir="ltr">content/series/</code>
          </li>
          <li>
            الفيديو: <code dir="ltr">docs/videos-release.csv</code> — ملفات على GitHub Releases، مش في git
          </li>
        </ul>
      </div>
    </div>
  );
}
