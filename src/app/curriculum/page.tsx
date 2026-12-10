import type { Metadata } from "next";
import { curriculum } from "@/data/curriculum";
import { seasons } from "@/data/series";
import Link from "next/link";
import coverage from "@/data/coverage.json";
import { ar } from "@/lib/ar";
import { contentStats } from "@/lib/content-stats";
import { formatSpan } from "@/lib/format";
import hours from "@/data/hours.json";
import counts from "@/data/counts.json";

export const metadata: Metadata = {
  title: "المنهج الأكاديمي",
  description:
    `منهج مَجْرَى كما وصل: ${contentStats.curriculumSeries} سلسلة تعليمية، ${contentStats.levels} مستويات، ${contentStats.paths} مسارًا.`,
};

const c = curriculum;
const videoByCode = hours.series as Record<string, { video_s: number }>;
const videoOf = (n: string) => videoByCode[n]?.video_s ?? 0;

const episodesByUnit = (() => {
  const map = new Map<string, { id: string; title: string }[]>();
  for (const season of seasons) {
    for (const ep of season.episodes ?? []) {
      for (const u of ep.units ?? []) {
        const list = map.get(u.code) ?? [];
        list.push({ id: ep.id, title: ep.title });
        map.set(u.code, list);
      }
    }
  }
  return map;
})();

export default function CurriculumPage() {
  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow">المنهج الأكاديمي</p>
        <h1 className="section-title mt-1">المنهج كما وصل، بلا إضافة</h1>
        <p className="mt-3 max-w-3xl text-sm leading-8 text-muted">{c.layersNote}</p>
        <p className="mt-2 text-[11px] leading-7 text-muted">
          التغطية: {ar(coverage.covered)} من {ar(coverage.total)} وحدة — {ar(coverage.percent)}٪. الرقم
          ده هو الحكم المكتوب في الحلقات نفسها: الوحدة المعلّمة «جزئي» مش محسوبة مغطّاة.
        </p>
        {coverage.referredUnits?.length ? (
          <p className="mt-1 text-[10px] leading-6 text-muted">
            وحدات متغطّاة بالإحالة، مش بحلقة في السلسلة نفسها:{" "}
            {coverage.referredUnits.map((u) => `${ar(u.code)} «${u.title}» ← ${u.series} ${u.eps.map((n) => ar(n)).join(" · ")} · ${u.status}`).join(" · ")}.
          </p>
        ) : null}
        <p className="mt-1 text-[10px] leading-6 text-muted">
          الخطة {ar(coverage.total)} وحدة · متغطّي {ar(coverage.covered)} وحدة بحلقة كاملة ·{" "}
          {ar(coverage.partialSourceNotHeld)} وحدة مستنية مصدرها · {ar(coverage.referred)} وحدة بالإحالة ·{" "}
          المنشور {ar(coverage.episodes)} حلقة في {ar(coverage.series)} سلسلة.
        </p>
        <p className="mt-2 text-[11px] leading-7 text-muted">
          وقت الدراسة على المنصة، مفكوك مش مجموع في رقم واحد مخفي — كل مكوّن وأساسه ظاهرين:
        </p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "فيديو مقيس", value: hours.platform.video_s, basis: `${ar(hours.platform.episodes)} حلقة، كل واحدة بمدتها المقيسة من ملفها` },
            { label: "قراءة", value: hours.platform.reading_s, basis: `${ar(hours.platform.cards)} بطاقة · ${ar(hours.platform.words)} كلمة ÷ ${ar(hours.constants.reading_wpm)} كلمة/دقيقة` },
            { label: "تمارين", value: hours.platform.quiz_s, basis: `${ar(hours.platform.quiz_n)} سؤال × ${ar(hours.constants.quiz_seconds)} ثانية` },
            { label: "الإجمالي", value: hours.platform.total_s, basis: "مجموع التلاتة، بيتحسب في كل بناء" },
          ].map((x) => (
            <div key={x.label} className="card p-3">
              <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{x.label}</p>
              <p className="mt-1 font-display text-lg font-extrabold text-ink">{formatSpan(x.value)}</p>
              <p className="mt-1 text-[10px] leading-5 text-muted">{x.basis}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[10px] leading-6 text-muted">
          الرقم بيتحسب في البناء من الملفات نفسها (src/data/hours.json)، وأي «ساعة» مكتوبة بالإيد بتفشل البوابة.
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { n: counts.series.curriculum, label: "سلسلة تعليمية مستقلة" },
          ...counts.curriculum.seriesGroups,
        ].map((item) => (
          <div key={item.label} className="card p-4">
            <p className="num font-display text-3xl font-extrabold text-ink">{ar(item.n)}</p>
            <p className="mt-1 text-[11px] leading-5 text-muted">{item.label}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        {c.layers.map((layer) => (
          <article key={layer.en} className="card p-5">
            <p className="font-mono text-[10px] font-bold tracking-wide text-accent-strong" dir="ltr">
              {layer.en}
            </p>
            <h2 className="mt-1 font-display text-lg font-bold text-ink">{layer.ar}</h2>
            <p className="mt-2 text-[12px] leading-7 text-muted">{layer.tags}</p>
          </article>
        ))}
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-line bg-surface-2 px-4 py-3">
          <h2 className="font-display text-lg font-bold text-ink">المستويات الـ{ar(c.levels.length)}</h2>
          <p className="text-[11px] text-muted">{c.levelsNote}</p>
        </div>
        <ul className="divide-y divide-line/70">
          {c.levels.map((level) => (
            <li key={level.code} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="num inline-flex h-9 w-12 items-center justify-center rounded-lg bg-majra-navy font-mono text-[12px] font-bold text-majra-aqua" dir="ltr">
                {level.code}
              </span>
              <p className="min-w-[160px] flex-1 text-[13px] font-semibold text-ink" dir="ltr">
                {level.en}
              </p>
              <p className="text-[12px] text-muted">{level.nature}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-ink">السلاسل الـ{ar(c.series.length)}</h2>
            <p className="text-[11px] text-muted">
              كل سلسلة مستقلة مكتملة بذاتها · اضغط على السلسلة لعرض وحداتها</p>
            <p className="mt-1 text-[11px] font-bold text-majra-orange">
              {ar(String(contentStats.seasons))} سلسلة ليها حلقات مكتوبة · {ar(String(contentStats.episodesTotal))} حلقة كلها بالنص ({ar(String(contentStats.episodesAvailable))} متاحة · {ar(String(contentStats.episodesDraft))} مسودة) · {ar(String(contentStats.episodesWithVideo))} حلقات ليها فيديو · {ar(String(contentStats.curriculumSeries - contentStats.seasons))} سلسلة في المنهج لسه بلا حلقات.
            </p>
          </div>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {c.series.map((s) => (
            <details key={s.n} className="card group p-0">
              <summary className="cursor-pointer list-none px-4 py-3">
                <div className="flex items-start gap-3">
                  <span className="num mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 font-mono text-[11px] font-bold text-accent-strong" dir="ltr">
                    {s.n}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-[15px] font-bold text-ink">{s.ar}</h3>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {s.group} · مستوى <span className="font-mono" dir="ltr">{s.level}</span>
                    </p>
                  </div>
                  <span className="num shrink-0 rounded-full border border-line px-2 py-0.5 text-[10px] font-bold text-muted">
                    {ar(s.units.length)} وحدة
                  </span>
                </div>
              </summary>
              <div className="space-y-3 border-t border-line px-4 py-3">
                {s.goal ? (
                  <p className="text-[12px] leading-7 text-ink">
                    <span className="font-bold text-muted">الهدف: </span>
                    {s.goal}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2 text-[11px]">
                  {s.prereq ? (
                    <span className="chip">المتطلبات: {s.prereq}</span>
                  ) : null}
                  {videoOf(s.n) ? <span className="chip">فيديو مقيس: {formatSpan(videoOf(s.n))}</span> : null}
                </div>
                {s.units.length ? (
                  <div>
                    <p className="text-[11px] font-bold text-muted">الوحدات</p>
                    <ol className="mt-1 grid gap-1 text-[12px] leading-6 text-ink md:grid-cols-2">
                      {s.units.map((u, i) => {
                        const code = `${s.n}-${String(i + 1).padStart(2, "0")}`;
                        const eps = episodesByUnit.get(code) ?? [];
                        return (
                          <li key={`${s.n}-${i}`} id={`u-${code}`} className="flex flex-wrap gap-2 scroll-mt-24">
                            <span className="num font-mono text-[10px] text-muted">{i + 1}.</span>
                            <Link href={`/unit/${code}/`} className="link-underline">{u}</Link>
                            {eps.map((e) => (
                              <Link
                                key={e.id}
                                href={`/series/${e.id}/`}
                                className="chip inline-flex min-h-[44px] items-center hover:text-accent"
                                title="الحلقة اللي بتشرح الوحدة دي"
                              >
                                حلقة: {e.title}
                              </Link>
                            ))}
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                ) : null}
                {s.projects ? (
                  <p className="text-[12px] leading-7 text-ink">
                    <span className="font-bold text-muted">المشروعات: </span>
                    {s.projects}
                  </p>
                ) : null}
                {s.competency ? (
                  <p className="text-[12px] leading-7 text-muted">
                    <span className="font-bold">الجدارة المستهدفة: </span>
                    {s.competency}
                  </p>
                ) : null}
              </div>
            </details>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="border-b border-line bg-surface-2 px-4 py-3">
            <h2 className="font-display text-lg font-bold text-ink">المسارات الـ{ar(c.paths.length)}</h2>
            <p className="text-[11px] text-muted">{c.pathsIntro}</p>
          </div>
          <ul className="divide-y divide-line/70">
            {c.paths.map((p) => (
              <li key={p.name} className="px-4 py-2.5">
                <p className="text-[13px] font-semibold text-ink">{p.name}</p>
                <p className="num mt-0.5 font-mono text-[12px] text-accent-strong" dir="rtl">
                  {p.order}
                </p>
              </li>
            ))}
          </ul>
          <div className="border-t border-line px-4 py-3">
            <p className="text-[11px] font-bold text-muted">بعد المسار</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {c.pathsLater.map((item) => (
                <li key={item} className="chip">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-line bg-surface-2 px-4 py-3">
            <h2 className="font-display text-lg font-bold text-ink">المتطلبات السابقة</h2>
            <p className="text-[11px] text-muted">{c.prereqIntro}</p>
          </div>
          <table className="w-full text-right text-[12px]" data-mobile="cards">
            <thead>
              <tr className="border-b border-line text-[11px] font-bold text-muted">
                <th className="px-4 py-2">السلسلة</th>
                <th className="px-4 py-2">تتطلب</th>
              </tr>
            </thead>
            <tbody>
              {c.prereqMatrix.map((row) => (
                <tr key={row.series} className="border-b border-line/70 last:border-0">
                  <td data-label="السلسلة" className="px-4 py-2 font-semibold text-ink">{row.series}</td>
                  <td data-label="تتطلب" className="px-4 py-2 text-muted">{row.reqs}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="border-t border-line px-4 py-3 text-[11px] leading-6 text-muted">
            {c.prereqNote}
          </p>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-line bg-surface-2 px-4 py-3">
          <h2 className="font-display text-lg font-bold text-ink">الموضوعات المشتركة</h2>
          <p className="text-[11px] text-muted">{c.overlapNote}</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-right text-[12px]" data-mobile="cards">
            <thead>
              <tr className="border-b border-line text-[11px] font-bold text-muted">
                <th className="px-4 py-2">الموضوع</th>
                <th className="px-4 py-2">موطنه الأساسي</th>
                <th className="px-4 py-2">يُشار إليه في</th>
              </tr>
            </thead>
            <tbody>
              {c.overlap.map((row) => (
                <tr key={row.topic} className="border-b border-line/70 last:border-0">
                  <td data-label="الموضوع" className="px-4 py-2 font-semibold text-ink">{row.topic}</td>
                  <td data-label="موطنه الأساسي" className="px-4 py-2 text-muted">{row.home}</td>
                  <td data-label="يُشار إليه في" className="px-4 py-2 text-muted">{row.also}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line px-4 py-3 text-[11px] text-muted">{c.overlapRule}</p>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-line bg-surface-2 px-4 py-3">
          <h2 className="font-display text-lg font-bold text-ink">مكونات كل سلسلة</h2>
          <p className="text-[11px] text-muted">{c.standardIntro}</p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[12px] font-bold text-ink">{c.standardLead}</p>
          <ul className="mt-2 grid gap-1.5 text-[12px] leading-6 text-ink md:grid-cols-2">
            {c.standard.map((item, i) => (
              <li key={i} className="flex gap-2">
                <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-majra-turquoise" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="border-t border-line px-4 py-3 text-[11px] leading-6 text-muted">
          {c.standardNote}
        </p>
      </section>

      <p className="text-[11px] leading-6 text-muted">
        المصدر: ملف المنهج الأصلي — منقول كما هو
        بلا تعديل في النصوص. الحالة: مسودة منهج، لم تُراجَع سلسلةٌ منه ولا تُعلَن مكتملة.
      </p>
    </div>
  );
}
