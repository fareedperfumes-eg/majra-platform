import type { Metadata } from "next";
import Link from "next/link";
import { ar } from "@/lib/ar";
import { readers } from "@/data/readers";
import { canServeVolume } from "@/lib/rights";

export const metadata: Metadata = {
  title: "قارئ المجلدات",
  description: "كل مجلد من مجلدات المكتبة مقروء صفحة صفحة جوّه المنصة، مقسّم على فصوله.",
};

export default function ReadersIndex() {
  const served = readers.filter((r) => canServeVolume(r.volumeId));
  const pages = served.reduce((a, r) => a + r.pages, 0);
  const groups = Array.from(
    served.reduce((m, r) => {
      if (!m.has(r.series)) m.set(r.series, [] as typeof readers);
      m.get(r.series)!.push(r);
      return m;
    }, new Map<string, typeof readers>()),
  );
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">قارئ المجلدات</p>
        <h1 className="section-title mt-1">اقرأ المجلدات جوّه المنصة</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          {ar(served.length)} مجلدًا · {ar(pages)} صفحة مخدومة · كل مجلد مقسّم على فصوله من فهرسه
          المطبوع، والصفحات معروضة كما هي من الملف، فالنص اللي بتقراه هو نص الكتاب بالحرف.
        </p>
      </header>
      {groups.map(([series, list]) => (
        <section key={series} className="card overflow-hidden">
          <p className="border-b border-line bg-surface-2 px-4 py-2 text-[11px] font-bold text-accent-strong">
            {series} <span className="ms-2 font-normal text-muted">{ar(list.length)} مجلدًا</span>
          </p>
          <ul className="divide-y divide-line/70">
            {list.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <Link
                  href={`/read/${r.id}/`}
                  className="min-w-[240px] flex-1 text-[13px] font-semibold text-ink hover:text-accent-strong"
                >
                  {r.ar}
                </Link>
                <span className="text-[11px] text-muted">
                  {ar(r.pages)} صفحة · {ar(r.chapters.length)} فصلًا
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
