import type { Metadata } from "next";
import mediaRaw from "@/data/media.json";
import { ar } from "@/lib/ar";
import { ResumeVideo } from "@/components/local/ResumeVideo";

const media = mediaRaw as unknown as {
  videos: { file: string; mb: number; dir?: string }[];
  images: { file: string; kb: number }[];
  baseImages: { file: string; kb: number }[];
};

export const metadata: Metadata = {
  title: "الوسائط",
  description: "فيديوهات وصور المنصة، كل ملف على مساره الحقيقي.",
};

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const name = (f: string) => f.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]/g, " ");

export default function MediaPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">المكتبة</p>
        <h1 className="section-title mt-1">الوسائط</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          {ar(media.videos.length)} فيديو و{ar(media.images.length)} صورة من مكتبة المصدر، كل ملف على
          مساره الحقيقي على المنصة — مش مخزّن في git ومش متحكيله. الصور المعروضة {ar(media.baseImages.length)}{" "}
          مشهدًا؛ نسخة أصغر وأخرى أكبر من نفس المشهد متاحة على مسارها لمن يحتاجها.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-ink">الفيديو</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {media.videos.map((v) => (
            <figure key={v.file} className="card overflow-hidden p-0">
              <ResumeVideo
                file={v.file}
                className="h-[220px] w-full bg-black object-contain"
                src={v.dir === undefined ? `${BASE}/legacy/assets/media/${v.file}` : `${BASE}/media/${v.dir ? v.dir + "/" : ""}${v.file}`}
              />
              <figcaption className="flex items-center justify-between gap-2 px-3 py-2 text-[11px] text-muted">
                <span dir="ltr" className="font-mono">
                  {v.dir ? `${v.dir}/${v.file}` : v.file}
                </span>
                <span className="num">{v.mb} MB</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-lg font-bold text-ink">الصور</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {media.baseImages.map((i) => (
            <figure key={i.file} className="card overflow-hidden p-0">
              <img
                src={`${BASE}/legacy/assets/media/img/${i.file}`}
                alt={`صورة من مكتبة مَجْرَى: ${name(i.file)}`}
                loading="lazy"
                className="h-[130px] w-full object-cover"
              />
              <figcaption className="truncate px-2 py-1.5 text-[10px] text-muted" dir="ltr">
                {i.file}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <div className="card p-3 text-[11px] leading-7 text-muted">
        <p className="font-bold text-ink">سجل المصدر</p>
        <ul className="mt-1 space-y-0.5">
          <li>
            الملفات: <code dir="ltr">public/legacy/assets/media/</code> — منسوخة من{" "}
            <code dir="ltr">assets/media</code>، وفيديوهات السلاسل والدروس على{" "}
            <code dir="ltr">public/media/</code> — البيان بيقرا الاتنين من القرص ({ar(media.videos.length + media.images.length)} ملفًا)
          </li>
          <li>
            البيان: <code dir="ltr">src/data/media.json</code> — بناء <code dir="ltr">node scripts/build-media.mjs</code>
          </li>
        </ul>
      </div>
    </div>
  );
}
