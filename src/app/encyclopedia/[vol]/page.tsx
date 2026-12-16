import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { volumes, volumeByNumber } from "@/data/encyclopedia";
import { topicBySlug, topicOfChapter } from "@/data/encyclopedia-topics";
import { ar } from "@/lib/ar";
import declaredGaps from "@/data/declared-gaps.json";

export function generateStaticParams() {
  return volumes.map((v) => ({ vol: `v${v.v}` }));
}

export async function generateMetadata({ params }: { params: Promise<{ vol: string }> }): Promise<Metadata> {
  const { vol } = await params;
  const v = volumeByNumber(Number(vol.replace(/^v/, "")));
  return v ? { title: `المجلد ${v.v}: ${v.titleAr}` } : { title: "الموسوعة" };
}

export default async function VolumePage({ params }: { params: Promise<{ vol: string }> }) {
  const { vol } = await params;
  const v = volumeByNumber(Number(vol.replace(/^v/, "")));
  if (!v) notFound();
  const cards = v.chapters.reduce((a, c) => a + c.count, 0);

  // الموضوع الغالب على المجلد. شيب الموضوع بيظهر بس للفصل اللي بيختلف عنه،
  // عشان مجلد كله سيول ما يتكرّر فيه نفس الشيب عشرين مرة.
  const perTopic = new Map<string, number>();
  for (const c of v.chapters) {
    const t = topicOfChapter(v.v, c.key);
    if (t) perTopic.set(t.slug, (perTopic.get(t.slug) ?? 0) + 1);
  }
  const mainSlug = [...perTopic.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const mainTopic = mainSlug ? topicBySlug(mainSlug) : undefined;

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">
          <Link href="/encyclopedia/" className="hover:text-accent">
            الموسوعة
          </Link>{" "}
          · المجلد {ar(v.v)}
        </p>
        <h1 className="section-title mt-1">{v.titleAr}</h1>
        <p className="mt-2 text-[12px] text-muted">
          {ar(v.chapters.length)} فصلًا · {ar(cards)} بطاقة
        </p>
        {mainTopic ? (
          <p className="mt-2 text-[12px]">
            <Link href={`/encyclopedia/topics/${mainTopic.slug}/`} className="link-underline font-bold">
              موضوع: {mainTopic.titleAr}
            </Link>
          </p>
        ) : null}
      </header>

      {(declaredGaps as Record<string, { note: string; items: { title: string; detail: string }[] }>)[`v${v.v}`] ? (
        <section className="card space-y-2 p-4">
          <h2 className="font-display text-[14px] font-bold text-ink">الفجوات المعلنة في المجلد ده</h2>
          <p className="text-[11px] leading-7 text-muted">
            {(declaredGaps as Record<string, { note: string; items: { title: string; detail: string }[] }>)[`v${v.v}`].note}
          </p>
          <ul className="space-y-2">
            {(declaredGaps as Record<string, { note: string; items: { title: string; detail: string }[] }>)[`v${v.v}`].items.map((g) => (
              <li key={g.title} className="text-[12px] leading-8 text-ink">
                <span className="font-bold">{g.title}:</span> <span className="text-muted">{g.detail}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ol className="space-y-2">
        {v.chapters.map((c) => {
          const t = topicOfChapter(v.v, c.key);
          const chip = t && t.slug !== mainSlug ? t : null;
          return (
            <li
              key={c.key}
              className="card flex flex-wrap items-baseline justify-between gap-2 p-3 transition hover:border-accent"
            >
              <Link href={`/encyclopedia/v${v.v}/${c.key}/`} className="flex flex-wrap items-baseline gap-2">
                <span className="num font-mono text-[10px] text-muted" dir="ltr">
                  {c.key}
                </span>
                <span className="text-[13px] font-bold text-ink">{c.titleAr}</span>
              </Link>
              <span className="flex flex-wrap items-center gap-2">
                {chip ? (
                  <Link href={`/encyclopedia/topics/${chip.slug}/`} className="chip text-[10px] hover:border-accent">
                    {chip.titleAr}
                  </Link>
                ) : null}
                <span className="text-[11px] text-muted">{ar(c.count)} بطاقة</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
