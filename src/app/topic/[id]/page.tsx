import type { Metadata } from "next";
import Link from "next/link";
import { iso } from "@/lib/bidi";
import { readTopic, stripTags, topicIds } from "@/lib/topics";
import TopicVisit from "@/components/topics/TopicVisit";
import { ar } from "@/lib/ar";

/* كل نص في الصفحة دي بيمر على stripTags؛ بنعزله في نفس الخطوة. */
const T = (x?: string | null) => iso(stripTags(x ?? ""));

export function generateStaticParams() {
  return topicIds().map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const t = readTopic(id);
  return { title: t?.title?.ar ?? "موضوع", description: t?.summary?.ar?.slice(0, 150) ?? "" };
}

export default async function TopicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = readTopic(id);
  if (!t) return <p className="text-sm text-muted">الموضوع مش موجود.</p>;
  return (
    <article className="space-y-6">
      <header>
        <p className="eyebrow">موضوع · <span className="font-mono" dir="ltr">{t.track}</span></p>
        <h1 className="section-title mt-1">{t.title?.ar ?? id}</h1>
        {t.summary?.ar ? <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">{iso(t.summary.ar)}</p> : null}
      </header>

      {t.authored ? (
        <div className="card border-s-4 border-majra-aqua p-4 text-[13px] leading-8">
          <b>تأليف من عندنا — بلا مصدر مكتبي</b> · الفصل ده مكتوب على المنصة، ومفيش له فصل في المكتبة. كل رقم فيه إما معطى معلن أو ناتج من معادلة مطبوعة على نفس الصفحة.
        </div>
      ) : null}

      {(t.levels ?? []).map((lv) => (
        <section key={lv.n} id={`level-${lv.n}`} className="card scroll-mt-24 p-5">
          <div className="flex items-center gap-2">
            <span className="num rounded-lg bg-majra-navy px-2 py-0.5 font-mono text-[11px] font-bold text-majra-aqua">
              {lv.n}
            </span>
            <p className="text-[11px] text-muted">{iso(lv.kind ?? "")}</p>
          </div>
          {lv.goal?.ar ? <p className="mt-2 text-[13px] font-semibold leading-7 text-ink">{T(lv.goal.ar)}</p> : null}
          {lv.lesson?.intro?.ar ? <p className="mt-2 text-[12px] leading-8 text-muted">{T(lv.lesson.intro.ar)}</p> : null}
          {(lv.lesson?.blocks ?? []).map((b, i) => (
            <div key={i} className="mt-3">
              {b.t === "h" && b.ar ? <h2 className="font-display text-[15px] font-bold text-ink">{T(b.ar)}</h2> : null}
              {b.t === "formula" && b.lines?.length ? (
                <div className="rounded-lg border border-line bg-surface-2 px-4 py-3">
                  {b.lines.map((ln, k) => (
                    <p key={k} dir="ltr" className="font-mono text-[13px] leading-8 text-ink">{ln}</p>
                  ))}
                  {stripTags(b.cap?.ar) ? <p className="mt-2 text-[11px] leading-7 text-muted">{T(b.cap?.ar)}</p> : null}
                </div>
              ) : null}
              {b.t === "callout" && b.ar ? (
                <div className="rounded-lg border-s-4 border-majra-aqua bg-surface-2 px-4 py-3">
                  {b.title ? <p className="text-[12px] font-bold text-ink">{T(b.title)}</p> : null}
                  <p className="mt-1 text-[12px] leading-8 text-muted">{T(b.ar)}</p>
                </div>
              ) : null}
              {b.t !== "h" && b.t !== "formula" && b.t !== "callout" && b.ar ? <p className="text-[12px] leading-8 text-muted">{T(b.ar)}</p> : null}
              {b.items?.length ? (
                <ul className="mt-1 space-y-1">
                  {b.items.map((it, j) => (
                    <li key={j} className="flex gap-2 text-[12px] leading-7 text-ink">
                      <span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full bg-majra-turquoise" />
                      <span>{T(it.ar ?? "")}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </section>
      ))}

      {(t.bank ?? []).length ? (
        <section className="card overflow-hidden">
          <div className="border-b border-line bg-surface-2 px-4 py-3">
            <h2 className="font-display text-lg font-bold text-ink">أسئلة الموضوع</h2>
            <p className="text-[11px] text-muted">{ar(t.bank?.length ?? 0)} سؤالًا بنص إجابته</p>
          </div>
          <ol className="divide-y divide-line/70">
            {(t.bank ?? []).map((q, i) => (
              <li key={i} className="px-4 py-3">
                <p className="text-[13px] font-semibold leading-7 text-ink">{T(q.q?.ar ?? "")}</p>
                <p className="mt-1 text-[12px] leading-7 text-muted">{T(q.a?.ar ?? "")}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <TopicVisit id={id} title={t.title?.ar ?? id} />

      <div className="flex flex-wrap gap-3">
        <Link href="/topics/" className="btn btn-ghost">كل الموضوعات</Link>
        <Link href="/exam/" className="btn-primary">اختبر نفسك</Link>
      </div>
      {t.authored ? (
        <div className="card border-s-4 border-majra-aqua p-4 text-[13px] leading-8">
          <b>تأليف من عندنا — بلا مصدر مكتبي</b> · الفصل ده مكتوب على المنصة، ومفيش له فصل في المكتبة. كل رقم فيه إما معطى معلن أو ناتج من معادلة مطبوعة على نفس الصفحة.
        </div>
      ) : null}
    </article>
  );
}
