import Link from "next/link";
import { ar } from "@/lib/ar";
import type { EncTopic } from "@/data/encyclopedia-topics";
import { chapterUrl } from "@/data/encyclopedia-books";

/**
 * فصول موضوع واحد، مجموعة تحت مجلداتها وبالترتيب.
 * الروابط هي نفسها `/encyclopedia/v<N>/<chapter>/` — التجميع عرض، مش نقل.
 */
export function TopicChapters({ topic }: { topic: EncTopic }) {
  if (!topic.volumes.length) return null;
  return (
    <div className="space-y-5">
      {topic.volumes.map((g) => (
        <section key={g.v} className="space-y-2">
          <p className="flex flex-wrap items-baseline gap-2">
            <span className="num font-mono text-[10px] text-muted" dir="ltr">
              v{g.v}
            </span>
            <Link href={`/encyclopedia/v${g.v}/`} className="text-[12px] font-bold text-ink hover:text-accent">
              {g.titleAr}
            </Link>
            <span className="text-[11px] text-muted">
              {ar(g.chapters.length)} فصلًا · {ar(g.count)} بطاقة
            </span>
          </p>
          <ol className="space-y-2">
            {g.chapters.map((c) => (
              <li key={c.key}>
                <Link
                  href={chapterUrl(c.v, c.key)}
                  className="card flex flex-wrap items-baseline justify-between gap-2 p-3 transition hover:border-accent"
                >
                  <span className="flex flex-wrap items-baseline gap-2">
                    <span className="num font-mono text-[10px] text-muted" dir="ltr">
                      {c.key}
                    </span>
                    <span className="text-[13px] font-bold text-ink">{c.titleAr}</span>
                  </span>
                  <span className="text-[11px] text-muted">{ar(c.count)} بطاقة</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
