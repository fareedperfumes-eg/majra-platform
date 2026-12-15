import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { encyclopediaTopics, topicBySlug } from "@/data/encyclopedia-topics";
import { TopicChapters } from "@/components/encyclopedia/TopicChapters";
import { TopicMentions } from "@/components/encyclopedia/TopicMentions";
import { ar } from "@/lib/ar";
import { bookBySlug } from "@/data/encyclopedia-books";

export function generateStaticParams() {
  return encyclopediaTopics.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const t = topicBySlug(slug);
  if (!t) return { title: "موضوع" };
  return { title: `${t.titleAr} — الموسوعة`, description: t.summary.slice(0, 180) };
}

export default async function TopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const t = topicBySlug(slug);
  if (!t) notFound();
  const i = encyclopediaTopics.findIndex((x) => x.slug === t.slug);
  const prev = i > 0 ? encyclopediaTopics[i - 1] : null;
  const next = i >= 0 && i < encyclopediaTopics.length - 1 ? encyclopediaTopics[i + 1] : null;

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">
          <Link href="/encyclopedia/" className="hover:text-accent">
            الموسوعة
          </Link>{" "}
          · {t.kicker}
        </p>
        <h1 className="section-title mt-1">{t.titleAr}</h1>
        <p className="mt-2 text-[12px] text-muted">
          {t.chapters > 0
            ? `${ar(t.chapters)} فصلًا · ${ar(t.cards)} بطاقة`
            : `${ar(t.mentions.chapters)} فصلًا فيه إشارة · ${ar(t.mentions.cards)} بطاقة`}
          {t.titleEn ? (
            <>
              {" "}
              · <span dir="ltr">{t.titleEn}</span>
            </>
          ) : null}
        </p>
      </header>

      {t.summary ? <p className="max-w-4xl text-sm leading-8 text-muted">{t.summary}</p> : null}

      {t.note ? (
        <div className="rounded-xl border border-accent bg-surface p-4">
          {t.chapters === 0 ? (
            <p className="text-[12px] font-bold text-accent-strong">مكان محجوز، مش موضوع مكتمل</p>
          ) : null}
          <p className="mt-1 text-[13px] leading-7 text-ink">{t.note}</p>
        </div>
      ) : null}

      {t.chapters > 0 ? (
        <h2 className="font-display text-lg font-extrabold text-ink">فصول الموضوع</h2>
      ) : null}
      {bookBySlug(t.slug) ? (
        <p className="text-[13px]">
          <Link href={`/encyclopedia/${t.slug}/`} className="font-bold text-accent hover:underline">اقرأ {bookBySlug(t.slug)!.titleAr} من أولها لآخرها ←</Link>
        </p>
      ) : null}
      <TopicChapters topic={t} />
      {t.chapters === 0 ? <TopicMentions topic={t} /> : null}

      <nav aria-label="التنقل بين الموضوعات" className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        {prev ? (
          <Link href={`/encyclopedia/topics/${prev.slug}/`} className="card px-3 py-2 hover:border-accent">
            <span className="block text-[10px] text-muted">الموضوع السابق</span>
            <span className="font-bold text-ink">{prev.titleAr}</span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/encyclopedia/topics/${next.slug}/`} className="card px-3 py-2 text-left hover:border-accent">
            <span className="block text-[10px] text-muted">الموضوع التالي</span>
            <span className="font-bold text-ink">{next.titleAr}</span>
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}
