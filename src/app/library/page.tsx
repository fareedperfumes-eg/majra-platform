import type { Metadata } from "next";
import { sources } from "@/data/sources";
import { canServeFile, referenceOf } from "@/lib/rights";
import { volumes, VOLUME_STATUS_LABEL } from "@/data/volumes";
import { lessons } from "@/data/lessons";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ar } from "@/lib/ar";
import Link from "next/link";
import { iso } from "@/lib/bidi";
import { readers } from "@/data/readers";
import { ACCESS_LABEL, STATUS_HINT, STATUS_LABEL, TIER_LABEL, type ContentStatus } from "@/lib/types";

export const metadata: Metadata = {
  title: "سجل المصادر",
  description:
    "سجل SRC: كل مصدر برقمه وطبقته وحالة وصوله وحقوقه، والادعاءات المسجّلة مربوطة بمصادرها. الإسناد بطاقة-ببطاقة مكتمل في المجلد التاسع، وباقي المجلدات لسه في مرحلة الإسناد.",
};

const statuses: ContentStatus[] = ["DRAFT", "NEEDS_VERIFICATION", "VERIFIED", "PUBLISHED"];
const claims = lessons.flatMap((lesson) => lesson.claims);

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
        <h1 className="section-title mt-1">سجل المصادر — SRC</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          كل مصدر بياخد رقم تصاعدي ثابت، والادعاءات المسجّلة في الدروس بتفضل مربوطة برقمه. السجل
          ده بيقول الحقيقة زي ما هي: المصدر اللي ما اتقرأش بيتكتب «غير متاح»، واللي اتقرأ جزئي
          بيتكتب «جزئي». مفيش عنوان أو سنة بتتخترع.
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          حالة الإسناد في الموسوعة: المجلد التاسع (المياه الجوفية) إسناده بطاقة-ببطاقة لمصادر خارجية
          مرقّمة في السجل ده. المجلدات من الأول للثامن لسه في مرحلة الإسناد، ومراجعها الداخلية
          مؤشرات إدارية على صفحة في نسخة مطبوعة من إنتاجنا، مش مصادر خارجية منشورة.
        </p>
      </header>

      <section className="card overflow-hidden">
        <div className="border-b border-line bg-surface-2 px-4 py-3">
          <h2 className="font-display text-lg font-bold text-ink">مجلدات مَجْرَى</h2>
          <p className="text-[11px] leading-6 text-muted">
            {ar(volumes.length)} مجلدًا في {ar(seriesGroups.length)} سلاسل · كل رقم صفحة هنا مقيس من
            الملف نفسه بـpdfinfo، مفيش رقم مخمّن · الحالة المكتوبة هي الحالة الحقيقية، واللي ملفه مش
            عندنا مكتوب كده صريح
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
                          <span className="inline-flex min-h-[44px] items-center rounded-lg border border-line px-3 text-[13px] font-bold text-muted">
                            عارض PDF قيد الإعداد
                          </span>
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

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {statuses.map((status) => {
          const count = sources.filter((source) => source.status === status).length;
          return (
            <div key={status} className="card p-4">
              <StatusBadge status={status} />
              <p className="num mt-2 font-display text-2xl font-bold text-ink">{count}</p>
              <p className="mt-1 text-[11px] leading-5 text-muted">{STATUS_HINT[status]}</p>
            </div>
          );
        })}
      </div>

      <section className="card overflow-hidden">
        <div className="border-b border-line bg-surface-2 px-4 py-3">
          <h2 className="font-display text-lg font-bold text-ink">المصادر المسجّلة</h2>
          <p className="text-[11px] text-muted">
            {sources.length} مصادر · {claims.length} ادعاء مربوط بيها
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-right text-sm" data-mobile="cards">
            <thead>
              <tr className="border-b border-line text-[11px] font-bold text-muted">
                <th className="px-4 py-2">SRC</th>
                <th className="px-4 py-2">النوع</th>
                <th className="px-4 py-2">العنوان</th>
                <th className="px-4 py-2">المؤلف / السنة</th>
                <th className="px-4 py-2">الطبقة</th>
                <th className="px-4 py-2">الوصول</th>
                <th className="px-4 py-2">الحقوق</th>
                <th className="px-4 py-2">الحالة</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((source) => (
                <tr
                  key={source.srcId}
                  id={source.srcId}
                  className="scroll-mt-24 border-b border-line/70 last:border-0"
                >
                  <td data-label="SRC"className="whitespace-nowrap px-4 py-3 font-mono text-[11px] font-bold text-accent-strong" dir="ltr">
                    {source.srcId}
                  </td>
                  <td data-label="النوع"className="px-4 py-3 text-[12px] text-muted">{source.typeLabel}</td>
                  <td data-label="العنوان"className="px-4 py-3">
                    <p className="font-semibold text-ink">{source.title}</p>
                    {source.note ? (
                      <p className="mt-1 text-[10px] leading-5 text-muted">{source.note}</p>
                    ) : null}
                  </td>
                  <td data-label="المؤلف / السنة"className="px-4 py-3 text-[12px] text-muted">
                    {source.author}
                    <br />
                    <span className="font-mono text-[10px]" dir="ltr">
                      {source.year}
                    </span>
                  </td>
                  <td data-label="الطبقة"className="px-4 py-3">
                    <span className="font-mono text-[12px] font-bold text-ink">{source.tier}</span>
                    <p className="text-[10px] leading-4 text-muted">{TIER_LABEL[source.tier]}</p>
                  </td>
                  <td data-label="الوصول"className="px-4 py-3 text-[12px] text-ink">{ACCESS_LABEL[source.access]}</td>
                  <td data-label="الحقوق"className="px-4 py-3 text-[11px] text-muted">{source.rights}</td>
                  <td data-label="الحالة"className="px-4 py-3">
                    <StatusBadge status={source.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-line bg-surface-2 px-4 py-3">
          <h2 className="font-display text-lg font-bold text-ink">الادعاءات المربوطة</h2>
          <p className="text-[11px] text-muted">كل ادعاء مسجّل هنا بيشاور على SRC، ومفيش ادعاء مسجّل بلا مصدر</p>
        </div>
        <ul className="divide-y divide-line/70">
          {claims.map((claim) => (
            <li key={claim.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="font-mono text-[11px] text-muted" dir="ltr">
                {claim.id}
              </span>
              <p className="min-w-[220px] flex-1 text-[13px] leading-6 text-ink">{iso(claim.text)}</p>
              <a
                href={`#${claim.srcId}`}
                className="font-mono text-[11px] font-bold text-accent-strong hover:underline"
                dir="ltr"
              >
                {claim.srcId}
              </a>
              <span className="text-[11px] text-muted">{STATUS_LABEL[claim.status]}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
