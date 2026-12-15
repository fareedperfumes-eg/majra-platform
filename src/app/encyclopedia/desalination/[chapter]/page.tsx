import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { bookBySlug } from "@/data/encyclopedia-books";
import { ChapterView, readChapter } from "@/components/encyclopedia/ChapterView";

const book = bookBySlug("desalination")!;

export function generateStaticParams() {
  return book.chapters.map((c) => ({ chapter: c.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ chapter: string }> }): Promise<Metadata> {
  const { chapter } = await params;
  const e = book.chapters.find((c) => c.id === chapter);
  const ch = e ? readChapter(e.v, e.key) : null;
  return ch ? { title: `${ch.titleAr} — ${book.titleAr}` } : { title: "فصل" };
}

export default async function BookChapterPage({ params }: { params: Promise<{ chapter: string }> }) {
  const { chapter } = await params;
  const e = book.chapters.find((c) => c.id === chapter);
  if (!e) notFound();
  return <ChapterView vNum={e.v} chapter={e.key} />;
}
