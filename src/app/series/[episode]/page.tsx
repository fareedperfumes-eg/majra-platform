import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allEpisodes, episodeById, seasons } from "@/data/series";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function generateStaticParams() {
  return allEpisodes.map((ep) => ({ episode: ep.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ episode: string }> }): Promise<Metadata> {
  const { episode } = await params;
  const ep = episodeById(episode);
  return ep ? { title: ep.title, description: `الحلقة ${ep.n}: ${ep.title}` } : { title: "حلقة" };
}

export default async function EpisodePage({ params }: { params: Promise<{ episode: string }> }) {
  const { episode } = await params;
  const ep = episodeById(episode);
  if (!ep) notFound();
  const season = seasons.find((s) => s.episodes.some((e) => e.id === ep.id));
  const index = allEpisodes.findIndex((e) => e.id === ep.id);
  const prev = index > 0 ? allEpisodes[index - 1] : null;
  const next = index < allEpisodes.length - 1 ? allEpisodes[index + 1] : null;
  const videoSrc = ep.video ? `${BASE}/legacy/${ep.video}` : "";
  const posterSrc = ep.poster ? `${BASE}/legacy/${ep.poster}` : undefined;

  return (
    <article className="space-y-6">
      <header>
        <p className="eyebrow">
          <Link href="/series/" className="hover:text-accent">السلاسل</Link>
          {season ? <> · {season.title}</> : null}
        </p>
        <h1 className="section-title mt-1 flex items-baseline gap-2">
          <span className="num font-mono text-base text-muted">{ep.n}</span>
          <span>{ep.title}</span>
        </h1>
        <p className="mt-2 text-[12px] text-muted">
          {ep.minutes} دقائق · {ep.material.length} مادة من الفهرس
          {ep.topic ? <> · <Link href={`/topic/${ep.topic}/`} className="link-underline">الموضوع <span className="font-mono" dir="ltr">{ep.topic}</span></Link></> : null}
        </p>
      </header>

      <section className="card overflow-hidden">
        {videoSrc ? (
          <video controls preload="metadata" poster={posterSrc} className="aspect-video w-full bg-majra-navy">
            <source src={videoSrc} type="video/mp4" />
            المتصفح لا يشغّل الفيديو.
          </video>
        ) : (
          <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 bg-majra-navy text-center">
            {posterSrc ? (
              <img src={posterSrc} alt={`ملصق الحلقة ${ep.n}: ${ep.title}`} className="h-full w-full object-contain" />
            ) : null}
            <p className="px-4 py-3 text-[12px] text-majra-aqua">الحلقة بلا فيديو في المصدر. نصها كامل تحت.</p>
          </div>
        )}
      </section>

      <section className="space-y-4">
        {ep.transcript.map((block, i) => {
          if (block.t === "h") {
            return <h2 key={i} className="font-display text-base font-bold text-ink">{block.ar}</h2>;
          }
          if (block.t === "ul") {
            return (
              <ul key={i} className="list-inside list-disc space-y-1 text-[12.5px] leading-8 text-muted">
                {block.items.map((item, j) => <li key={j}>{item}</li>)}
              </ul>
            );
          }
          return <p key={i} className="text-[12.5px] leading-8 text-muted">{block.ar}</p>;
        })}
      </section>

      {ep.material.length ? (
        <section className="card p-4">
          <h2 className="font-display text-[14px] font-bold text-ink">المادة المقروءة لهذه الحلقة</h2>
          <ul className="mt-2 space-y-1 text-[12px] text-muted">
            {ep.material.map((m) => (
              <li key={`${m.n}-${m.title}`}>
                <span className="font-mono text-[10px]" dir="ltr">#{m.n}</span> {m.title}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <nav className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[12px]">
        {prev ? (
          <Link href={`/series/${prev.id}/`} className="link-underline">→ السابقة: {prev.title}</Link>
        ) : <span />}
        {next ? (
          <Link href={`/series/${next.id}/`} className="link-underline">التالية: {next.title} ←</Link>
        ) : <span />}
      </nav>
    </article>
  );
}
