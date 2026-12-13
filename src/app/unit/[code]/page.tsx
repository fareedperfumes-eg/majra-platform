import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { curriculum } from "@/data/curriculum";
import { seasons } from "@/data/series";
import { cardsFor, unitCardStats } from "@/data/cards";
import { UnitCards } from "@/components/units/UnitCards";
import { courseOfUnit, courseMeta, lessonsByCourse } from "@/data/track-lessons";
import { ar, arCount } from "@/lib/ar";
import { unitExplainers } from "@/data/unit-explainers";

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

/** الحد المعلن للوحدة: مكتوب في الحلقة على الوحدة نفسها (units[].declared_limit). */
const declaredLimitByUnit = (() => {
  const map = new Map<string, string>();
  for (const season of seasons) {
    for (const ep of season.episodes ?? []) {
      for (const u of ep.units ?? []) {
        if (u.declared_limit) map.set(u.code, u.declared_limit);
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
  const course = courseOfUnit(code);
  const trackLessons = course ? lessonsByCourse[course] ?? [] : [];
  const trackPublished = trackLessons.filter((l) => l.published);
  const eps = episodesByUnit.get(code) ?? [];
  const declaredLimit = declaredLimitByUnit.get(code) ?? null;
  const explainer = unitExplainers[code] ?? null;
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
          {cards.length ? <> · {arCount(cards.length, "بطاقة", "بطاقات", "بطاقة")}</> : null}
        </p>
      </header>

      {declaredLimit ? (
        <section className="card p-4">
          <h2 className="font-display text-[14px] font-bold text-ink">حدّ الوحدة المعلن</h2>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-8 text-ink">{declaredLimit}</p>
          <p className="mt-2 text-[11px] text-muted">
            الحد مكتوب بالاسم على الوحدة، مش تغطية ناقصة بلا إعلان: اللي مش موجود هنا معروف ومعلن.
          </p>
        </section>
      ) : null}

      {explainer ? (
        <section id="extra" className="card p-4 scroll-mt-24">
          <h2 className="font-display text-[15px] font-extrabold text-ink">شرح إضافي على الوحدة</h2>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-8 text-ink">{explainer.intro}</p>
          <ol className="mt-4 space-y-4">
            {explainer.scenes.map((sc) => (
              <li key={sc.n} className="rounded-lg border border-line/70 p-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="num rounded bg-majra-navy px-1.5 py-0.5 font-mono text-[10px] font-bold text-majra-aqua">{ar(sc.n)}</span>
                  <h3 className="font-display text-[13.5px] font-bold text-ink">{sc.title}</h3>
                </div>
                <p className="mt-1.5 text-[12.5px] leading-8 text-ink">{sc.body}</p>
                <p className="mt-1 text-[11.5px] leading-7 text-muted">
                  <span className="font-bold text-accent-strong">لو اتعمل رسم: </span>
                  {sc.screen}
                </p>
                <p className="mt-1 text-[11px] leading-6 text-muted">المصدر: {sc.source}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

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
            البطاقات الجاهزة على المنصة كلها: {arCount(unitCardStats.totalCards, "بطاقة", "بطاقات", "بطاقة")} في{" "}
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

      <section className="card p-4">
        <h2 className="font-display text-[14px] font-bold text-ink">
          دروس المسار {course && courseMeta[course] ? courseMeta[course].ar : ""}
        </h2>
        {trackPublished.length ? (
          <>
            <p className="mt-1 text-[11px] text-muted">
              {ar(trackPublished.length)} درس منشور في مسار الوحدة دي. الدرس هنا مبني على مصدر بيخص موضوعه،
              مش على الوحدة نفسها — والوحدة بتوريك اللي بيخدمها من نفس المسار.
            </p>
            <ul className="mt-2 space-y-1 text-[12px] leading-7">
              {trackPublished.slice(0, 8).map((l) => (
                <li key={l.slug}>
                  <Link href={`/lessons/${l.slug}/`} className="text-ink underline decoration-dotted hover:text-accent-strong">
                    {l.title}
                  </Link>
                  <span className="ms-2 text-[10px] text-muted">{l.level}</span>
                </li>
              ))}
            </ul>
            {trackPublished.length > 8 ? (
              <p className="mt-2 text-[11px]">
                <Link href="/lessons/" className="font-bold text-accent-strong hover:underline">
                  باقي {ar(trackPublished.length - 8)} درس في المسار
                </Link>
              </p>
            ) : null}
          </>
        ) : (
          <p className="mt-2 max-w-2xl text-[12px] leading-8 text-muted">
            مسار الوحدة دي <strong>قيد الإعداد</strong>: مفيش فيه دروس منشورة لحد الآن، ومش هنعرض دروس
            مسار تاني على إنها دروسه. اللي موجود للوحدة دلوقتي هو الحلقات والبطاقات فوق.
          </p>
        )}
      </section>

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
