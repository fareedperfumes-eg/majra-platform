import type { Metadata } from "next";
import { sources } from "@/data/sources";
import { canServeFile, referenceOf } from "@/lib/rights";
import { volumes, VOLUME_STATUS_LABEL } from "@/data/volumes";
import libraryCounts from "@/data/library-counts.json";
import { lessons } from "@/data/lessons";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ar } from "@/lib/ar";
import Link from "next/link";
import { iso } from "@/lib/bidi";
import { readers } from "@/data/readers";
import { libraryCards } from "@/data/library-cards";
import { ACCESS_LABEL, STATUS_HINT, STATUS_LABEL, TIER_LABEL, type ContentStatus } from "@/lib/types";

export const metadata: Metadata = {
  title: "المكتبة الهندسية",
  description:
    "مجلدات مَجْرَى الهندسية: كل مجلد بفصوله وصفحاته وملفه، والفصول بتفتح من فهرسها المطبوع.",
};

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const READERS: Record<string, string> = Object.fromEntries(readers.map((r) => [r.volumeId, r.id]));

const seriesGroups = Array.from(
  volumes.reduce((map, v) => {
    const name = v.series?.ar ?? "مجلدات مستقلة";
    if (!map.has(name)) map.set(name, { name, items: [] as typeof volumes, pages: 0, track: v.track ?? "" });
    const g = map.get(name)!;
    g.items.push(v);
    g.pages += v.pages ?? 0;
    return map;
  }, new Map<string, { name: string; items: typeof volumes; pages: number; track: string }>()),
).map(([, g]) => g);

export default function LibraryPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">المكتبة الهندسية</p>
        <h1 className="section-title mt-1">المكتبة الهندسية</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          مجلدات المنصة بفصولها وصفحاتها. كل رقم صفحة مقيس من الملف نفسه، والفصل بيفتح من فهرسه
          المطبوع.
        </p>
      </header>

      <section className="card overflow-hidden">
        <div className="border-b border-line bg-surface-2 px-4 py-3">
          <h2 className="font-display text-lg font-bold text-ink">مجلدات مَجْرَى</h2>
          <p className="text-[11px] leading-6 text-muted">
            <span data-count="volumes">{ar(libraryCounts.volumes)}</span> مجلدًا في {ar(seriesGroups.length)} سلاسل · كل رقم صفحة هنا مقيس من
            الملف نفسه بـpdfinfo، مفيش رقم مخمّن · الحالة المكتوبة هي الحالة الحقيقية، واللي ملفه مش
            عندنا مكتوب كده صريح
          </p>
          <p className="mt-2 text-[12px]">
            <Link href="/library/cards/" className="font-bold text-accent-strong hover:underline">
              بطاقات المصادر الهندسية — {ar(libraryCards.length)} بطاقة مقتبسة من وثائق مفهرسة
            </Link>
          </p>
        </div>
        {seriesGroups.map((g) => (
          <div key={g.name}>
            <p className="border-b border-line/70 bg-surface-2/60 px-4 py-2 text-[11px] font-bold text-accent-strong">
              {g.track ? (
                <Link href={`/library/${g.track}/`} className="hover:underline">
                  {g.name}
                </Link>
              ) : (
                g.name
              )}
              <span className="ms-2 font-normal text-muted">
                {ar(g.items.length)} مجلدًا · {ar(g.pages)} صفحة
              </span>
            </p>
            <ul className="divide-y divide-line/70">
              {g.items.map((v) => (
                <li key={v.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                  <span
                    className="num mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 font-mono text-[11px] font-bold text-accent-strong"
                    dir="ltr"
                  >
                    {v.n === 0 ? "—" : v.n}
                  </span>
                  <div className="min-w-[240px] flex-1">
                    <p className="text-[13px] font-semibold text-ink">{v.title.ar}</p>
                    <p className="text-[11px] text-muted">
                      {v.n > 0 && v.of ? `المجلد ${ar(v.n)} من ${ar(v.of)}` : "مجلد واحد"}
                      {v.pages ? ` · ${ar(v.pages)} صفحة` : " · عدد الصفحات غير متاح"}
                      {v.chapters.length ? ` · ${ar(v.chapters.length)} فصلًا مفهرسة من فهرسه المطبوع` : ""}
                    </p>
                    {v.file && canServeFile(v) ? (
                      <p className="mt-1 flex flex-wrap items-center gap-2">
                        <a
                          href={`${BASE}/files/${v.file}`}
                          download
                          className="inline-flex min-h-[44px] items-center rounded-lg border border-line px-3 text-[13px] font-bold text-accent-strong hover:border-accent"
                        >
                          نزّل الملف (PDF)
                        </a>
                        {READERS[v.id] ? (
                          <Link
                            href={`/read/${READERS[v.id]}/`}
                            className="inline-flex min-h-[44px] items-center rounded-lg border border-line px-3 text-[13px] font-bold text-accent-strong hover:border-accent"
                          >
                            افتح القارئ
                          </Link>
                        ) : null}
                        <span className="font-mono text-[10px] text-muted" dir="ltr">
                          {v.file}
                        </span>
                      </p>
                    ) : v.file ? (
                      <p className="mt-1 text-[11px] leading-6 text-muted">
                        مرجع فقط — حقوق الملف مش بتسمح بإعادة النشر. المرجع: {referenceOf(v).author} ·{" "}
                        {referenceOf(v).source}
                      </p>
                    ) : (
                      <p className="mt-1 text-[11px] text-muted">الملف مش على المنصة</p>
                    )}
                  </div>
                  <span className="chip shrink-0">{VOLUME_STATUS_LABEL[v.status]}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

    </div>
  );
}
