import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { volumes, volumeByNumber } from "@/data/encyclopedia";
import { bookOfChapter, chapterUrl } from "@/data/encyclopedia-books";
import { ChapterView, readChapter } from "@/components/encyclopedia/ChapterView";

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
  if (!volumeByNumber(vNum) || !readChapter(vNum, chapter)) notFound();
  // فصل جوّا موسوعة: الصفحة القديمة بتحوّل للمسار القانوني (تصدير ثابت: meta refresh، مش 404).
  if (bookOfChapter(vNum, chapter)) {
    const to = chapterUrl(vNum, chapter);
    const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    return (
      <div className="space-y-3">
        <meta httpEquiv="refresh" content={`0;url=${BASE}${to}`} />
        <link rel="canonical" href={`${BASE}${to}`} />
        <meta name="robots" content="noindex" />
        <p className="text-[13px]">الفصل ده اتنقل لموسوعته: <Link href={to} className="font-bold text-accent hover:underline">افتح الصفحة الجديدة ←</Link></p>
      </div>
    );
  }
  return <ChapterView vNum={vNum} chapter={chapter} />;
}
