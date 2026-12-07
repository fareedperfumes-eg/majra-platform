"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ar } from "@/lib/ar";
import { useLastTopic } from "@/components/topics/TopicVisit";

export interface LectureItem {
  id: string;
  ar: string;
  en: string;
  track: string;
  trackAr: string;
  levels: number;
  questions: number;
}

export default function LecturesClient({ items }: { items: LectureItem[] }) {
  const [track, setTrack] = useState("all");
  const { last, ready } = useLastTopic();

  const tracks = useMemo(() => {
    const m = new Map<string, { id: string; ar: string; n: number }>();
    for (const i of items) {
      const e = m.get(i.track) ?? { id: i.track, ar: i.trackAr, n: 0 };
      e.n++;
      m.set(i.track, e);
    }
    return [...m.values()].sort((a, b) => b.n - a.n);
  }, [items]);

  const list = track === "all" ? items : items.filter((i) => i.track === track);

  return (
    <div className="space-y-4">
      {ready && last ? (
        <div className="card flex flex-wrap items-center justify-between gap-3 border-majra-turquoise/40 p-4">
          <div>
            <p className="text-[11px] font-bold text-accent-strong">أكمل من حيث توقفت</p>
            <p className="mt-1 text-[13px] font-semibold text-ink">{last.title}</p>
          </div>
          <Link href={`/topic/${last.id}/`} className="btn-primary">
            تابع
          </Link>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setTrack("all")}
          className={`chip ${track === "all" ? "border-accent text-accent-strong" : ""}`}
        >
          الكل <span className="num opacity-70">{ar(items.length)}</span>
        </button>
        {tracks.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTrack(t.id)}
            className={`chip ${track === t.id ? "border-accent text-accent-strong" : ""}`}
          >
            {t.ar} <span className="num opacity-70">{ar(t.n)}</span>
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        <ul className="divide-y divide-line/70">
          {list.map((i, n) => (
            <li key={i.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="num w-8 shrink-0 font-mono text-[11px] text-muted">{ar(n + 1)}</span>
              <div className="min-w-0 flex-1">
                <Link href={`/topic/${i.id}/`} className="text-[13px] font-bold text-ink hover:text-accent-strong">
                  {i.ar}
                </Link>
                <p className="mt-0.5 truncate text-[11px] text-muted" dir="ltr">
                  {i.en}
                </p>
              </div>
              <span className="chip shrink-0">{i.trackAr}</span>
              <span className="num shrink-0 text-[11px] text-muted">
                {ar(i.levels)} مستويات · {ar(i.questions)} سؤالًا
              </span>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-[11px] leading-6 text-muted">
        كل محاضرة هنا نصية بمخططاتها ومعادلاتها. الفيديو يحتاج استضافة، والمكان محفوظ له — مش هنقول
        إن فيه فيديو مش موجود.
      </p>
    </div>
  );
}
