import type { Metadata } from "next";
import { ar } from "@/lib/ar";
import Link from "next/link";
import { allEpisodes, episodesWithVideo, episodesWithoutVideo, seasons } from "@/data/series";
import coverage from "@/data/coverage.json";
import { iso } from "@/lib/bidi";
import { formatClock } from "@/lib/format";

export const metadata: Metadata = {
  title: "السلاسل",
  description: "حلقات السلاسل بترتيبها التعليمي: فيديو الحلقة حيث يوجد، ونصها كاملًا في كل الأحوال.",
};

const PLANNED_SERIES = 24;

export default function SeriesPage() {
  const written = seasons.length;
  const totalVideoSeconds = allEpisodes.reduce((a, e) => a + e.durationS, 0);
  const totalVideoHours = Math.floor(totalVideoSeconds / 3600);
  const totalVideoMinutes = Math.round((totalVideoSeconds % 3600) / 60);
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">السلاسل</p>
        <h1 className="section-title mt-1">حلقات السلاسل، من أولها لآخرها</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          {ar(allEpisodes.length)} حلقة في {ar(written)} سلاسل، بترتيب القوس التعليمي لا بترتيب الفهرس.
          {" "}
          {ar(episodesWithVideo)} منها بفيديو، و{ar(episodesWithoutVideo)} نصّها كامل وسكربت فيديوها جاهز.
          {" "}
          مجموع مدة الفيديو المقيسة {ar(totalVideoHours)} ساعة و{ar(totalVideoMinutes)} دقيقة.
        </p>
        <p className="mt-2 text-[11px] leading-7 text-muted">
          التغطية: {ar(coverage.covered)} من {ar(coverage.total)} وحدة — {ar(coverage.percent)}٪.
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
        <p className="mt-2 text-[11px] leading-7 text-warn">
          نطاق الصفحة: دي الحلقات المكتوبة فعلًا. والباقي لسه ما اتكتبش، وكل سلسلة بتظهر هنا أول ما حلقتها الأولى تتنشر.
        </p>
      </header>

      {[...seasons]
        .sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true }))
        .map((season) => (
        <section key={season.id} className="space-y-3">
          <div className="card p-4">
            <p className="eyebrow">
              موسم {ar(season.n)} · السلسلة <span className="font-mono" dir="ltr">{season.code}</span> في المنهج
            </p>
            <h2 className="mt-1 font-display text-lg font-bold text-ink">{season.title}</h2>
            {season.curriculum && season.curriculum !== season.title ? (
              <p className="mt-0.5 text-[11px] text-muted">{season.curriculum}</p>
            ) : null}
            {season.note ? (
              <div className="mt-2 rounded-lg border border-warn/40 bg-warn/5 px-3 py-2">
                <p className="text-[11px] font-bold text-warn">السلسلة مش مكتملة بعد</p>
                <p className="mt-1 text-[12px] leading-7 text-ink">{season.note}</p>
              </div>
            ) : null}
            {season.referrals?.length ? (
              <div className="mt-2 space-y-2">
                {season.referrals.map((r) => (
                  <div key={r.code} className="rounded-lg border border-accent/30 bg-accent/5 px-3 py-2">
                    <p className="text-[11px] font-bold text-accent-strong">
                      الوحدة <span className="font-mono" dir="ltr">{r.code}</span> متغطّاة بالإحالة
                    </p>
                    <p className="mt-1 text-[12px] leading-7 text-ink">{r.ar}</p>
                    {r.links.length ? (
                      <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] leading-7">
                        {r.links.map((l) => (
                          <Link key={l.id} href={`/series/${l.id}/`} className="font-bold text-accent-strong hover:underline">
                            الحلقة {ar(l.n)}: {l.title}
                          </Link>
                        ))}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
          <ul className="grid gap-2">
            {season.episodes.map((ep) => (
              <li key={ep.id} className="card card-hover px-4 py-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="num rounded-md bg-majra-navy px-2 py-0.5 font-mono text-[11px] font-bold text-majra-aqua">
                    {ar(ep.n)}
                  </span>
                  <Link href={`/series/${ep.id}/`} className="font-display text-[14px] font-bold text-ink hover:text-accent-strong">
                    {ep.title}
                  </Link>
                  {ep.video ? (
                    <span className="chip border-accent/40 bg-accent/10 text-accent-strong">فيديو</span>
                  ) : (
                    <span className="chip">نص كامل، بلا فيديو</span>
                  )}
                  <span className="ms-auto text-[11px] text-muted">{ar(formatClock(ep.durationS))}</span>
                </div>
                <p className="mt-1 text-[11px] leading-6 text-muted">
                  {ep.units.length ? <>{ar(ep.units.length)} وحدة من المنهج · </> : null}
                  {ar(ep.material.length)} مادة من الفهرس
                  {ep.material.length ? ` · ${ep.material.map((m) => m.title).join(" · ")}` : ""}
                </p>
                {ep.idea ? <p className="mt-1 text-[11.5px] leading-7 text-ink/80">{iso(ep.idea)}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
