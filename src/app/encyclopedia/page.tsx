import type { Metadata } from "next";
import Link from "next/link";
import { volumes, encyclopediaStats } from "@/data/encyclopedia";
import { ar } from "@/lib/ar";

export const metadata: Metadata = {
  title: "الموسوعة",
  description: "موسوعة السيول: ثمانية مجلدات تُقرأ فصولًا داخل المنصة.",
};

export default function EncyclopediaIndex() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">الموسوعة</p>
        <h1 className="section-title mt-1">موسوعة السيول</h1>
        <p className="mt-3 max-w-3xl text-sm leading-8 text-muted">
          {ar(encyclopediaStats.volumes)} مجلدات · {ar(encyclopediaStats.chapters)} فصلًا ·{" "}
          {ar(encyclopediaStats.cards)} بطاقة. كل فصل صفحة تُقرأ لوحدها، والبطاقات بترتيبها الأصلي بلا
          إعادة ترتيب ولا دمج.
        </p>
        <p className="mt-3">
          <Link href="/encyclopedia/search/" className="btn-primary">
            ابحث في كل الموسوعة
          </Link>
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2">
        {volumes.map((v) => {
          const cards = v.chapters.reduce((a, c) => a + c.count, 0);
          return (
            <Link key={v.v} href={`/encyclopedia/v${v.v}/`} className="card p-4 transition hover:border-accent">
              <p className="num font-mono text-[11px] text-muted">المجلد {ar(v.v)}</p>
              <h2 className="mt-1 font-display text-[15px] font-extrabold text-ink">{v.titleAr}</h2>
              <p className="mt-2 text-[11px] text-muted">
                {ar(v.chapters.length)} فصلًا · {ar(cards)} بطاقة
              </p>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
