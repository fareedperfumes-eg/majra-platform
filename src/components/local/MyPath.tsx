"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LocalBanner } from "./LocalBanner";
import { completedLessons, enrolled } from "@/lib/local";

export type MyCourse = {
  id: string;
  ar: string;
  lessons: { slug: string; title: string; href: string; draft: boolean }[];
};

export function MyPath({ courses }: { courses: MyCourse[] }) {
  const [ids, setIds] = useState<string[]>([]);
  const [done, setDone] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setIds(enrolled());
    setDone(completedLessons());
    setReady(true);
  }, []);

  if (!ready) return <p className="text-[12px] text-muted">…</p>;

  const mine = courses.filter((c) => ids.includes(c.id));

  if (!mine.length) {
    return (
      <div className="space-y-4">
        <LocalBanner what="مسارك محسوب من الكورسات اللي سجّلت فيها على الجهاز." />
        <div className="card p-4">
          <p className="text-[13px] font-bold text-ink">مفيش كورس مسجّل لسه</p>
          <p className="mt-1 text-[12px] leading-7 text-muted">
            افتح أي كورس واضغط «سجّلني في كورس»، وبعدها الصفحة دي بتعرض دروسه بالترتيب ونسبة إنجازك
            في كل درس.
          </p>
          <Link href="/courses/" className="btn-primary mt-3 inline-block">
            افتح الكورسات
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <LocalBanner what="مسارك محسوب من الكورسات اللي سجّلت فيها على الجهاز." />
      {mine.map((c) => {
        const live = c.lessons.filter((l) => !l.draft);
        const total = live.length;
        const finished = live.filter((l) => done.includes(l.slug)).length;
        const pct = total ? Math.round((finished / total) * 100) : 0;
        const next = live.find((l) => !done.includes(l.slug)) ?? live[0] ?? null;
        return (
          <section key={c.id} className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link href={`/courses/${c.id}/`} className="font-display text-[15px] font-bold text-ink hover:text-accent-strong">
                {c.ar}
              </Link>
              <span className="text-[11px] text-muted">
                <span className="num font-bold text-ink">{finished}</span> من{" "}
                <span className="num">{total}</span> درس · <span className="num">{pct}%</span>
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
              <span className="block h-full bg-accent" style={{ width: `${pct}%` }} aria-hidden="true" />
            </div>
            {total === 0 ? (
              <p className="mt-2 text-[11px] leading-6 text-muted">
                الكورس ده لسه مفيش فيه درس منشور على المنصة ({c.lessons.length ? c.lessons.length + " مسودة" : "ولا مسودة"}).
                مواضيعه وامتحانه موجودين في صفحته، والدروس هتظهر هنا أول ما تتنشر.
              </p>
            ) : (
              <>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Link href={(next as { href: string }).href} className="btn-primary">
                    كمّل من هنا
                  </Link>
                  <span className="text-[11px] text-muted">
                    {finished === total ? "خلصت كل دروس الكورس" : `الدرس الجاي: ${(next as { title: string }).title}`}
                  </span>
                </div>
                <ol className="mt-3 space-y-1">
                  {c.lessons.map((l, i) => {
                    const ok = done.includes(l.slug);
                    return (
                      <li key={l.slug} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line px-2 py-1.5 text-[11px]">
                        <Link href={l.href} className="font-bold text-ink hover:text-accent-strong">
                          <span className="num me-2 text-muted">{i + 1}</span>
                          {l.title}
                          {l.draft ? <span className="ms-2 text-[10px] text-warn">مسودة</span> : null}
                        </Link>
                        <span className={ok ? "text-accent-strong" : "text-muted"}>
                          {l.draft ? "—" : ok ? "مكتمل" : "لسه"}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
