import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import fs from "node:fs";
import path from "node:path";
import { volumes, volumeByNumber, type EncCard } from "@/data/encyclopedia";
import { ar } from "@/lib/ar";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const TYPE_AR: Record<string, string> = {
  concept: "مفهوم",
  rule: "قاعدة",
  number: "رقم",
  example: "مثال",
  mistake: "خطأ",
  check: "فحص",
};

type Chapter = { v: number; key: string; titleAr: string; titleEn: string; count: number; cards: EncCard[] };

function readChapter(v: number, key: string): Chapter | null {
  try {
    const file = path.join(process.cwd(), "public/data/encyclopedia", `v${v}`, `${key}.json`);
    return JSON.parse(fs.readFileSync(file, "utf8")) as Chapter;
  } catch {
    return null;
  }
}

export function generateStaticParams() {
  return volumes.flatMap((v) => v.chapters.map((c) => ({ vol: `v${v.v}`, chapter: c.key })));
}

export async function generateMetadata({ params }: { params: Promise<{ vol: string; chapter: string }> }): Promise<Metadata> {
  const { vol, chapter } = await params;
  const v = Number(vol.replace(/^v/, ""));
  const ch = readChapter(v, chapter);
  return ch ? { title: ch.titleAr } : { title: "فصل" };
}

export default async function ChapterPage({ params }: { params: Promise<{ vol: string; chapter: string }> }) {
  const { vol, chapter } = await params;
  const vNum = Number(vol.replace(/^v/, ""));
  const v = volumeByNumber(vNum);
  const ch = readChapter(vNum, chapter);
  if (!v || !ch) notFound();
  const idx = v.chapters.findIndex((c) => c.key === chapter);
  const prev = idx > 0 ? v.chapters[idx - 1] : null;
  const next = idx >= 0 && idx < v.chapters.length - 1 ? v.chapters[idx + 1] : null;

  return (
    <article className="space-y-6">
      <header>
        <p className="eyebrow">
          <Link href="/encyclopedia/" className="hover:text-accent">الموسوعة</Link> ·{" "}
          <Link href={`/encyclopedia/v${v.v}/`} className="hover:text-accent">المجلد {ar(v.v)}</Link>
        </p>
        <h1 className="section-title mt-1">{ch.titleAr}</h1>
        <p className="mt-2 text-[12px] text-muted">
          <span className="num font-mono" dir="ltr">{ch.key}</span> · {ar(ch.count)} بطاقة
          {ch.titleEn ? <> · <span dir="ltr">{ch.titleEn}</span></> : null}
        </p>
      </header>

      <section className="space-y-3">
        {ch.cards.map((c, i) => (
          <article key={c.id} id={c.id} className="card scroll-mt-24 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="chip text-[10px] font-bold text-accent-strong">{TYPE_AR[c.type] ?? c.type}</span>
              <span className="num font-mono text-[10px] text-muted" dir="ltr">
                {c.id} · {ar(i + 1)}
              </span>
            </div>
            <h2 className="mt-2 font-display text-[14px] font-extrabold leading-7 text-ink">{c.title}</h2>
            {c.body ? (
              <p className="mt-2 whitespace-pre-line text-[13px] leading-8 text-muted">{c.body}</p>
            ) : null}
            {c.figure ? (
              <img
                src={`${BASE}/encyclopedia/v${v.v}/figures/${c.figure}`}
                alt={c.title}
                className="mt-3 w-full rounded-lg border border-line bg-surface"
                loading="lazy"
              />
            ) : null}
          </article>
        ))}
      </section>

      <nav aria-label="التنقل بين الفصول" className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[12px]">
        {prev ? (
          <Link href={`/encyclopedia/v${v.v}/${prev.key}/`} className="link-underline">السابق: {prev.titleAr}</Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/encyclopedia/v${v.v}/${next.key}/`} className="link-underline">التالي: {next.titleAr}</Link>
        ) : (
          <span />
        )}
      </nav>
    </article>
  );
}
