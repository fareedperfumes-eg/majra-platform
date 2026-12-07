import type { Metadata } from "next";
import { ar } from "@/lib/ar";
import Link from "next/link";
import { allEpisodes, episodesWithVideo, seasons } from "@/data/series";

export const metadata: Metadata = {
  title: "السلاسل",
  description: "حلقات السلسلة بترتيبها التعليمي: فيديو الحلقة حيث يوجد، ونصها كاملًا في كل الأحوال.",
};

export default function SeriesPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">السلاسل</p>
        <h1 className="section-title mt-1">حلقات السلسلة، من أولها لآخرها</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          {ar(allEpisodes.length)} حلقة في موسم واحد، بترتيب القوس التعليمي لا بترتيب الفهرس.
          {" "}
          {episodesWithVideo} منها بفيديو حقيقي، والباقي نصّه كامل وبلا فيديو.
        </p>
        <p className="mt-2 text-[11px] leading-7 text-warn">
          نطاق الصفحة: دي الحلقات المكتوبة فعلًا. المنهج فيه ٢٤ سلسلة مخططة بـ٤٧٠ وحدة، منهم ٢٣ سلسلة
          بصفر حلقات لحد الآن — مكتوبين في المنهج كخطة، ومش موجودين هنا لأنهم لسه ما اتكتبوش.
        </p>
      </header>

      {seasons.map((season) => (
        <section key={season.id} className="space-y-3">
          <div className="card p-4">
            <p className="eyebrow">موسم {season.n}</p>
            <h2 className="mt-1 font-display text-lg font-bold text-ink">{season.title}</h2>
            {season.note ? <p className="mt-1 text-[12px] leading-7 text-muted">{season.note}</p> : null}
          </div>
          <ul className="grid gap-2">
            {season.episodes.map((ep) => (
              <li key={ep.id} className="card card-hover px-4 py-3">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="num rounded-md bg-majra-navy px-2 py-0.5 font-mono text-[11px] font-bold text-majra-aqua">
                    {ep.n}
                  </span>
                  <Link href={`/series/${ep.id}/`} className="font-display text-[14px] font-bold text-ink hover:text-accent-strong">
                    {ep.title}
                  </Link>
                  {ep.video ? (
                    <span className="chip border-accent/40 bg-accent/10 text-accent-strong">فيديو</span>
                  ) : (
                    <span className="chip">نص كامل، بلا فيديو</span>
                  )}
                  <span className="ms-auto text-[11px] text-muted">{ep.minutes} دقائق</span>
                </div>
                <p className="mt-1 text-[11px] leading-6 text-muted">
                  {ep.material.length} مادة من الفهرس
                  {ep.material.length ? ` · ${ep.material.map((m) => m.title).join(" · ")}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
