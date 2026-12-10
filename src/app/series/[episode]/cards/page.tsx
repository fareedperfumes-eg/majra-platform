import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { allEpisodes, episodeById, seasonOf } from "@/data/series";
import { EpisodeCards } from "@/components/series/EpisodeCards";

export function generateStaticParams() {
  return allEpisodes.map((ep) => ({ episode: ep.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ episode: string }> }): Promise<Metadata> {
  const { episode } = await params;
  const ep = episodeById(episode);
  return ep
    ? { title: `بطاقات: ${ep.title}`, description: `الحلقة ${ep.n} بنظام البطاقات — ${ep.title}` }
    : { title: "بطاقات" };
}

export default async function EpisodeCardsPage({ params }: { params: Promise<{ episode: string }> }) {
  const { episode } = await params;
  const ep = episodeById(episode);
  if (!ep) notFound();
  const season = seasonOf(ep.id);

  return (
    <EpisodeCards
      id={ep.id}
      n={ep.n}
      title={ep.title}
      idea={ep.idea}
      durationS={ep.durationS}
      seriesTitle={season ? season.title : ""}
      blocks={ep.transcript}
    />
  );
}
