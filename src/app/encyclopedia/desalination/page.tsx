import type { Metadata } from "next";
import Link from "next/link";
import { bookBySlug } from "@/data/encyclopedia-books";
import { readChapter } from "@/components/encyclopedia/ChapterView";
import { ar } from "@/lib/ar";

const book = bookBySlug("desalination")!;

export const metadata: Metadata = { title: `${book.titleAr} — الموسوعة` };

export default function DesalinationBookPage() {
  // ١٥ ديسمبر ٢٠٢٦: الرقم من نفس الملف اللي صفحة الفصل بترندره (cards.length)،
  // مش من عدّاد جانبي — عشان رقم الفهرس ورقم الفصل ما يختلفوش أبدًا.
  const rows = book.chapters.map((c, i) => {
    const ch = readChapter(c.v, c.key);
    return { ...c, n: i + 1, titleAr: ch?.titleAr ?? c.key, count: ch?.cards.length ?? 0 };
  });
  const cards = rows.reduce((a, r) => a + r.count, 0);
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow"><Link href="/encyclopedia/" className="hover:text-accent">الموسوعة</Link></p>
        <h1 className="section-title mt-1">{book.titleAr}</h1>
        <p className="mt-2 text-[12px] text-muted">
          {ar(rows.length)} بابًا · {ar(cards)} بطاقة · <span dir="ltr">{book.titleEn}</span>
        </p>
        <p className="mt-2 text-[13px] text-ink">
          الأبواب مرتبة للقراءة من الأول للآخر: من الأساسيات وقرار التحلية، إلى التصميم والتشغيل، ثم المحلول الملحي والاقتصاد، وفي الآخر المشروع والحالات والابتكارات.
        </p>
      </header>
      <ol className="space-y-2">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/encyclopedia/${book.slug}/${r.id}/`} className="card flex flex-wrap items-baseline justify-between gap-2 p-3 transition hover:border-accent">
              <span className="flex flex-wrap items-baseline gap-2">
                <span className="num font-mono text-[10px] text-muted" dir="ltr">{String(r.n).padStart(2, "0")}</span>
                <span className="text-[13px] font-bold text-ink">{r.titleAr}</span>
              </span>
              <span className="text-[11px] text-muted">{ar(r.count)} بطاقة</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
