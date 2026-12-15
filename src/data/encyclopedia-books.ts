/** موسوعات المجالات: ترتيب قراية فوق المجلدات. المصدر content/encyclopedia/books.json (يدوي). البطاقات ومعرّفاتها ما بتتحركش.
 *  الترتيب قرار محتوى (١٥ ديسمبر ٢٠٢٦) بالمعنى، مش بترتيب المجلد. فصل v15/ch10 (٠ بطاقة) مستبعد ومعلن في docs/known-failures.csv. */
export type EncBookChapter = { v: number; key: string; id: string };
export type EncBook = { slug: string; titleAr: string; titleEn: string; chapters: EncBookChapter[] };

import booksJson from "../../content/encyclopedia/books.json";

export const encyclopediaBooks: EncBook[] = booksJson.books.map((b) => ({
  slug: b.slug,
  titleAr: b.titleAr,
  titleEn: b.titleEn,
  chapters: b.chapters.map((s, i) => {
    const [v, key] = s.split("/");
    return { v: Number(v), key, id: `ch${String(i + 1).padStart(2, "0")}` };
  }),
}));

export function bookBySlug(slug: string): EncBook | undefined {
  return encyclopediaBooks.find((b) => b.slug === slug);
}

/** الفصل ده في أي موسوعة وبأي ترتيب (لو في موسوعة). */
export function bookOfChapter(v: number, key: string): { book: EncBook; idx: number; entry: EncBookChapter } | undefined {
  for (const book of encyclopediaBooks) {
    const idx = book.chapters.findIndex((c) => c.v === v && c.key === key);
    if (idx >= 0) return { book, idx, entry: book.chapters[idx] };
  }
  return undefined;
}

/** الرابط القانوني للفصل: مسار الموسوعة لو الفصل جواها، وإلا مسار المجلد القديم. */
export function chapterUrl(v: number, key: string): string {
  const b = bookOfChapter(v, key);
  return b ? `/encyclopedia/${b.book.slug}/${b.entry.id}/` : `/encyclopedia/v${v}/${key}/`;
}
