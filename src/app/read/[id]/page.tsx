import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ar } from "@/lib/ar";
import { readers, readerById } from "@/data/readers";
import { canServeVolume } from "@/lib/rights";

export function generateStaticParams() {
  // كل المجلدات بتاخد صفحة: المسموح بيفتح، وغير المثبت الحقوق بيعرض سطر «مش مستضاف».
  return readers.map((r) => ({ id: r.id }));
}

export const metadata: Metadata = {
  title: "قارئ المجلدات",
  description: "اقرأ صفحات المجلد كما هي داخل المنصة، مقسّمة على فصوله من فهرسه المطبوع.",
};

export default async function ReaderLanding({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = readerById(id);
  if (!r) notFound();
  if (!canServeVolume(r.volumeId)) {
    return (
      <div className="space-y-4">
        <h1 className="section-title">{r.ar}</h1>
        <p className="text-[13px] leading-8 text-muted">الملف مش مستضاف على المنصة — المرجع متاح عند الطلب</p>
        <Link href="/library/" className="btn-primary">ارجع للمكتبة</Link>
      </div>
    );
  }
  const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">قارئ المجلدات</p>
        <h1 className="section-title mt-1">{r.ar}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          {r.series} · {ar(r.pages)} صفحة · {ar(r.chapters.length)} فصلًا من الفهرس المطبوع جوّه
          الملف. الصفحات معروضة كما هي من الملف نفسه، فالنص اللي بتقراه هو نص الكتاب بالحرف.
        </p>
      </header>

      <ul className="grid gap-2 sm:grid-cols-2">
        {r.chapters.map((c) => (
          <li key={c.n} className="card card-hover">
            <Link href={`/read/${r.id}/p/${c.from}/`} className="block p-4">
              <p className="flex items-center gap-2 text-[13px] font-bold text-ink">
                <span className="num inline-flex h-6 w-7 items-center justify-center rounded border border-line bg-surface-2 font-mono text-[11px] text-accent-strong">
                  {c.n}
                </span>
                {c.ar}
              </p>
              <p className="mt-1 text-[11px] text-muted">
                صفحات {ar(c.from)}–{ar(c.to)} · {ar(c.to - c.from + 1)} صفحة
              </p>
            </Link>
          </li>
        ))}
      </ul>

      {r.pdf ? (
        <p className="text-[11px] leading-7 text-muted">
          الملف الأصلي متاح للتنزيل:{" "}
          <a
            href={`${BASE}/files/${r.pdf}`}
            download
            className="font-bold text-accent-strong underline decoration-dotted underline-offset-4"
          >
            {r.pdf}
          </a>
        </p>
      ) : (
        <p className="text-[11px] leading-7 text-muted">الملف مش مستضاف على المنصة — المرجع متاح عند الطلب</p>
      )}
    </div>
  );
}
