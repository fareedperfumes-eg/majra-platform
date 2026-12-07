import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { curriculum } from "@/data/curriculum";
import { seasons } from "@/data/series";
import { cardsFor, unitCardStats } from "@/data/cards";
import { UnitCards } from "@/components/units/UnitCards";
import { ar, arCount } from "@/lib/ar";

type UnitMeta = { code: string; title: string; series: string; seriesAr: string; index: number };

const units: UnitMeta[] = (() => {
  const out: UnitMeta[] = [];
  for (const s of curriculum.series) {
    s.units.forEach((title, i) => {
      out.push({ code: `${s.n}-${String(i + 1).padStart(2, "0")}`, title, series: s.n, seriesAr: s.ar, index: i + 1 });
    });
  }
  return out;
})();

const byCode = new Map(units.map((u) => [u.code, u]));

const episodesByUnit = (() => {
  const map = new Map<string, { id: string; title: string; n: number }[]>();
  for (const season of seasons) {
    for (const ep of season.episodes ?? []) {
      for (const u of ep.units ?? []) {
        const list = map.get(u.code) ?? [];
        list.push({ id: ep.id, title: ep.title, n: ep.n });
        map.set(u.code, list);
      }
    }
  }
  return map;
})();

export function generateStaticParams() {
  return units.map((u) => ({ code: u.code }));
}

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  const u = byCode.get(code);
  if (!u) return { title: "وحدة" };
  return { title: u.title, description: `${u.title} — وحدة في سلسلة ${u.seriesAr} على منصة مَجْرَى.` };
}

export default async function UnitPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const u = byCode.get(code);
  if (!u) notFound();
  const cards = cardsFor(code);
  const eps = episodesByUnit.get(code) ?? [];
  const idx = units.findIndex((x) => x.code === code);
  const prev = idx > 0 ? units[idx - 1] : null;
  const next = idx < units.length - 1 ? units[idx + 1] : null;

  return (
    <article className="space-y-6">
      <header>
        <p className="eyebrow">
          <Link href="/curriculum/" className="hover:text-accent">المنهج الأكاديمي</Link> · {u.seriesAr}
        </p>
        <h1 className="section-title mt-1 flex flex-wrap items-baseline gap-2">
          <span className="num font-mono text-base text-muted" dir="ltr">{u.code}</span>
          <span>{u.title}</span>
        </h1>
        <p className="mt-2 text-[12px] text-muted">
          الوحدة {ar(u.index)} في سلسلة {u.seriesAr}
          {eps.length ? <> · بتخدمها {ar(eps.length)} حلقة</> : null}
          {cards.length ? <> · {arCount(cards.length, "بطاقة", "بطاقتين", "بطاقات")}</> : null}
        </p>
      </header>

      {cards.length ? (
        <section>
          <h2 className="mb-3 font-display text-[15px] font-extrabold text-ink">بطاقات الوحدة</h2>
          <UnitCards code={code} cards={cards} />
        </section>
      ) : (
        <section className="card p-6">
          <h2 className="font-display text-[15px] font-extrabold text-ink">بطاقات الوحدة قيد الإعداد</h2>
          <p className="mt-2 max-w-2xl text-[13px] leading-8 text-muted">
            الوحدة دي لسه من غير بطاقات. بطاقات المنصة بتتكتب وحدة وحدة، وكل بطاقة بتتراجع قبل النشر،
            فمفيش بطاقات مؤقتة ولا محتوى مكرر. لحد ما تيجي بطاقاتها، تقدر تقرا الحلقات اللي بتخدمها تحت.
          </p>
          <p className="mt-3 text-[11px] text-muted">
            البطاقات الجاهزة على المنصة كلها: {arCount(unitCardStats.totalCards, "بطاقة", "بطاقتين", "بطاقات")} في{" "}
            {ar(unitCardStats.unitsWithCards)} وحدة من {ar(unitCardStats.totalUnits)}.
          </p>
        </section>
      )}

      {eps.length ? (
        <section className="card p-4">
          <h2 className="font-display text-[14px] font-bold text-ink">حلقات بتخدم الوحدة دي</h2>
          <ul className="mt-2 space-y-1 text-[12px] leading-7">
            {eps.map((e) => (
              <li key={e.id}>
                <Link href={`/series/${e.id}/`} className="text-ink underline decoration-dotted hover:text-accent-strong">
                  {e.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <nav aria-label="التنقل بين الوحدات" className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[12px]">
        {prev ? (
          <Link href={`/unit/${prev.code}/`} className="link-underline">
            السابقة: {prev.title}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/unit/${next.code}/`} className="link-underline">
            التالية: {next.title}
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </article>
  );
}
