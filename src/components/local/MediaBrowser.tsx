"use client";

import { useMemo, useState } from "react";
import { ResumeVideo } from "./ResumeVideo";
import { ar } from "@/lib/ar";
import { formatClock } from "@/lib/format";

export type MediaEpisode = {
  id: string;
  n: number;
  title: string;
  seasonId: string;
  seasonTitle: string;
  video?: string;
  poster?: string;
  durationS: number;
};

/**
 * مشغّل واحد + قائمة كل الحلقات.
 * ٤٠٣ مشغّل في صفحة واحدة بتحمّل ٤٠٣ مانيفست — المشغّل الواحد بيبدّل المصدر لما القارئ يختار.
 */
export function MediaBrowser({ episodes }: { episodes: MediaEpisode[] }) {
  const [currentId, setCurrentId] = useState(episodes[0]?.id ?? "");
  const current = useMemo(
    () => episodes.find((e) => e.id === currentId) ?? episodes[0],
    [currentId, episodes],
  );

  const bySeason = useMemo(() => {
    const m = new Map<string, { title: string; items: MediaEpisode[] }>();
    for (const e of episodes) {
      if (!m.has(e.seasonId)) m.set(e.seasonId, { title: e.seasonTitle, items: [] });
      m.get(e.seasonId)!.items.push(e);
    }
    return [...m.entries()];
  }, [episodes]);

  if (!current) return null;

  return (
    <div className="space-y-4">
      <div className="card overflow-hidden p-0">
        {current.video ? (
          <ResumeVideo
            key={current.id}
            file={current.id}
            src={current.video}
            className="h-[260px] w-full bg-black object-contain md:h-[420px]"
          />
        ) : (
          <div className="flex h-[160px] w-full items-center justify-center bg-black/80 px-6 text-center text-[12px] leading-7 text-white/80 md:h-[200px]">
            الحلقة دي مسجّلة في سجل السلاسل ومالهاش فيديو على المنصة — نصها وخطواتها في صفحة السلسلة.
          </div>
        )}
        <div className="flex items-baseline justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-[11px] text-muted">{current.seasonTitle}</p>
            <h3 className="font-display text-base font-bold text-ink">
              {ar(current.n)} · {current.title}
            </h3>
          </div>
          <span className="num shrink-0 text-[11px] text-muted">{formatClock(current.durationS)}</span>
        </div>
      </div>

      <div className="space-y-3">
        {bySeason.map(([sid, s]) => (
          <div key={sid} className="card p-3">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-display text-base font-bold text-ink">{s.title}</h3>
              <span className="shrink-0 text-[11px] text-muted">{ar(s.items.length)} حلقة</span>
            </div>
            <ul className="mt-2 grid gap-x-6 gap-y-1 md:grid-cols-2">
              {s.items.map((e) => (
                <li key={e.id} className="flex items-baseline gap-2 text-[12px] leading-6">
                  <span className="num w-6 shrink-0 text-muted">{ar(e.n)}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentId(e.id);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className={
                      e.id === current.id
                        ? "flex-1 text-start font-bold text-accent hover:underline"
                        : "flex-1 text-start text-ink hover:underline"
                    }
                  >
                    {e.title}
                  </button>
                  <span className="num shrink-0 text-[10px] text-muted">
                    {e.video ? formatClock(e.durationS) : "بلا فيديو"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
