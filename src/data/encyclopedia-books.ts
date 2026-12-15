/** موسوعات المجالات: ترتيب قراية فوق المجلدات. يدوي (مش مولَّد). البطاقات ومعرّفاتها ما بتتحركش.
 *  الترتيب قرار محتوى (١٥ ديسمبر ٢٠٢٦) بالمعنى، مش بترتيب المجلد. فصل v15/ch10 (٠ بطاقة) مستبعد ومعلن في docs/known-failures.csv. */
export type EncBookChapter = { v: number; key: string; id: string };
export type EncBook = { slug: string; titleAr: string; titleEn: string; chapters: EncBookChapter[] };

const order: [number, string][] = [
  [4, "ch00"], [4, "ch01"], [4, "ch02"], [15, "ch09"], [15, "ch01"], [15, "ch11"],
  [15, "ch02"], [15, "ch03"], [15, "ch04"], [15, "ch05"], [15, "ch06"], [15, "ch12"],
  [4, "ch03"], [15, "ch07"], [15, "ch08"], [4, "ch05"], [4, "ch04"], [4, "ch06"],
];

export const encyclopediaBooks: EncBook[] = [
  {
    slug: "desalination",
    titleAr: "موسوعة التحلية",
    titleEn: "Desalination Encyclopedia",
    chapters: order.map(([v, key], i) => ({ v, key, id: `ch${String(i + 1).padStart(2, "0")}` })),
  },
];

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
