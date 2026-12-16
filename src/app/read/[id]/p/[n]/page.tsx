import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ar } from "@/lib/ar";
import { readers, readerById } from "@/data/readers";
import { canServeVolume } from "@/lib/rights";

export function generateStaticParams() {
  // بناء مقسوم (قرار المالك ١٤ ديسمبر ٢٠٢٦): BUILD_SHARD="i/n" بيقلّم التوليد على شريحة.
  // من غير التقسيم البناء بيعدّي حد الأمر الواحدة (٤٨٨٥ صفحة). التقسيم بيحافظ على HTML ستاتيك
  // وكل الـURLs زي ما هي؛ البوابة اللي تحمي إن صفحة ما تضيعش هي عدّ الصفحات بعد الدمج.
  const shard = String(process.env.BUILD_SHARD || "").trim();
  const m = /^(\d+)\/(\d+)$/.exec(shard);
  const rs = readers.filter((r) => canServeVolume(r.volumeId));
  const blocked = readers.filter((r) => !canServeVolume(r.volumeId)).map((r) => ({ id: r.id, n: "1" }));
  const mine = m ? rs.filter((_, i) => i % Number(m[2]) === Number(m[1]) - 1) : rs;
  return [...mine.flatMap((r) => Array.from({ length: r.pages }, (_, i) => ({ id: r.id, n: String(i + 1) }))), ...blocked];
}

export const metadata: Metadata = { title: "قارئ المجلدات" };

export default async function ReaderPage({ params }: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await params;
  const r = readerById(id);
  const page = Number(n);
  if (!r || !Number.isInteger(page) || page < 1) notFound();
  if (!canServeVolume(r.volumeId)) {
    return (
      <div className="space-y-4">
        <h1 className="section-title">{r.ar}</h1>
        <p className="text-[13px] leading-8 text-muted">الملف مش مستضاف على المنصة — المرجع متاح عند الطلب</p>
        <Link href="/library/" className="btn-primary">ارجع للمكتبة</Link>
      </div>
    );
  }
  if (page > r.pages) notFound();
  const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const chapter = r.chapters.find((c) => page >= c.from && page <= c.to);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/read/${r.id}/`} className="text-[12px] font-bold text-accent-strong">
          ← فصول المجلد
        </Link>
        <p className="text-[12px] font-bold text-ink">
          {chapter ? `فصل ${ar(chapter.n)} · ${chapter.ar}` : r.ar}
        </p>
        <p className="text-[11px] text-muted">
          صفحة {ar(page)} من {ar(r.pages)}
        </p>
      </div>

      <div className="card overflow-hidden bg-white p-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`${BASE}/read/${r.id}/p-${page}.webp`}
          alt={`${r.ar} — صفحة ${page}`}
          className="mx-auto block h-auto w-full max-w-[820px]"
        />
      </div>

      <nav className="flex items-center justify-between gap-2">
        {page > 1 ? (
          <Link href={`/read/${r.id}/p/${page - 1}/`} className="chip">
            → الصفحة السابقة
          </Link>
        ) : (
          <span />
        )}
        {r.pdf ? (
          <a
            href={`${BASE}/files/${r.pdf}`}
            download
            className="text-[11px] text-muted underline decoration-dotted underline-offset-4"
          >
            نزّل الملف
          </a>
        ) : (
          <span className="text-[11px] text-muted">الملف مش مستضاف على المنصة — المرجع متاح عند الطلب</span>
        )}
        {page < r.pages ? (
          <Link href={`/read/${r.id}/p/${page + 1}/`} className="chip">
            الصفحة التالية ←
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}
