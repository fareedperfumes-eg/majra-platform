import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { volumes, volumeByNumber } from "@/data/encyclopedia";
import { ar } from "@/lib/ar";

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

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">
          <Link href="/encyclopedia/" className="hover:text-accent">الموسوعة</Link> · المجلد {ar(v.v)}
        </p>
        <h1 className="section-title mt-1">{v.titleAr}</h1>
        <p className="mt-2 text-[12px] text-muted">
          {ar(v.chapters.length)} فصلًا · {ar(cards)} بطاقة
        </p>
      </header>

      <ol className="space-y-2">
        {v.chapters.map((c) => (
          <li key={c.key}>
            <Link
              href={`/encyclopedia/v${v.v}/${c.key}/`}
              className="card flex flex-wrap items-baseline justify-between gap-2 p-3 transition hover:border-accent"
            >
              <span className="flex flex-wrap items-baseline gap-2">
                <span className="num font-mono text-[10px] text-muted" dir="ltr">{c.key}</span>
                <span className="text-[13px] font-bold text-ink">{c.titleAr}</span>
              </span>
              <span className="text-[11px] text-muted">{ar(c.count)} بطاقة</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
