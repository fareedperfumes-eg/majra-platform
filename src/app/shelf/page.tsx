import type { Metadata } from "next";
import Link from "next/link";
import shelfRaw from "@/data/shelf-static.json";
import counts from "@/data/counts.json";
import libraryCounts from "@/data/library-counts.json";
import { ar } from "@/lib/ar";

type Item = {
  i: number;
  t: string;
  sp: string;
  ty: string;
  au: string;
  p: number | null;
  mb: number | null;
  sh: string;
  sn: string;
  note: string;
};
const shelf = shelfRaw as unknown as { count: number; items: Item[] };

export const metadata: Metadata = {
  title: "رف المجلدات",
  description: `${ar(counts.shelf.titles)} عنوانًا على ${ar(counts.shelf.shelves)} رفًا: أكواد ومواصفات ومراجع تنفيذ، بأحجامها وملاحظات حقوقها.`,
};

export default function ShelfPage() {
  const byShelf = new Map<string, Item[]>();
  for (const it of shelf.items) {
    const k = it.sn || it.sp || "غير مصنّف";
    byShelf.set(k, [...(byShelf.get(k) ?? []), it]);
  }
  const shelves = [...byShelf.entries()].sort((a, b) => b[1].length - a[1].length);

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">المكتبة الهندسية</p>
        <h1 className="section-title mt-1">رف المجلدات</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          <span data-count="shelf">{ar(libraryCounts.shelf)}</span> عنوانًا على {ar(shelves.length)} رفًا، بترتيب الرف: النوع، وعدد الصفحات،
          والحجم، وملاحظة الحقوق زي ما هي في السجل. العنوان مش تحميل — دي فهرسة لما هو موجود،
          والتحقق من الحقوق قبل أي إعادة نشر مسؤولية المحرر.
        </p>
        <p className="mt-1 text-[11px] text-muted">
          نفس المحتوى بترتيب التخصص في <Link href="/library/" className="font-bold text-accent-strong hover:underline">المكتبة</Link>،
          وبروابط المصدر في <Link href="/references/" className="font-bold text-accent-strong hover:underline">المصادر</Link>.
        </p>
      </header>

      {shelves.map(([name, items]) => (
        <section key={name} className="card overflow-hidden">
          <div className="flex items-baseline justify-between gap-3 border-b border-line bg-surface-2 px-4 py-3">
            <h2 className="font-display text-base font-bold text-ink">{name.replace(/_/g, " ")}</h2>
            <span className="num text-[11px] text-muted">{ar(items.length)} عنوانًا</span>
          </div>
          <ul className="divide-y divide-line/70">
            {items.map((it) => (
              <li key={it.i} className="px-4 py-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="num shrink-0 font-mono text-[10px] text-muted">{ar(it.i)}</span>
                  <p className="min-w-0 flex-1 text-[13px] font-semibold leading-7 text-ink">{it.t}</p>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                  {it.ty ? <span className="chip">{it.ty}</span> : null}
                  {it.sp ? <span>{it.sp}</span> : null}
                  {it.p ? <span className="num">{ar(it.p)} صفحة</span> : null}
                  {it.mb ? <span className="num">{it.mb} MB</span> : null}
                  {it.au ? <span>· {it.au}</span> : null}
                </div>
                {it.note ? <p className="mt-1 text-[11px] leading-6 text-warn">{it.note}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <div className="card p-3 text-[11px] leading-7 text-muted">
        <p className="font-bold text-ink">سجل المصدر</p>
        <ul className="mt-1 space-y-0.5">
          <li>
            البيانات: <code dir="ltr">public/data/shelf.json</code> — منقولة حرفيًا من{" "}
            <code dir="ltr">data/shelf.js</code>
          </li>
          <li>
            البناء: <code dir="ltr">node scripts/build-shelf-cards.mjs</code>
          </li>
        </ul>
      </div>
    </div>
  );
}
