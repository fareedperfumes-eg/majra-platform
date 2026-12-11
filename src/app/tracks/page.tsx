import type { Metadata } from "next";
import Link from "next/link";
import { tracks } from "@/data/tracks";
import { curriculum } from "@/data/curriculum";
import { lessons } from "@/data/lessons";
import { contentStats } from "@/lib/content-stats";
import { ar } from "@/lib/ar";
import TrackGate from "@/components/tracks/TrackGate";
import { publishedByCourse } from "@/data/track-lessons";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const metadata: Metadata = {
  title: "المسارات التعليمية",
  description: `${ar(tracks.length)} مسارات تعليمية من التأسيس للبحث المتقدم، و${ar(contentStats.paths)} مسار بداية حسب هدف الطالب.`,
};

const accentRing: Record<string, string> = {
  accent: "border-majra-turquoise/40",
  brand: "border-majra-blue/40",
  gold: "border-majra-gold/40",
};

export default function TracksPage() {
  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow">المسارات التعليمية</p>
        <h1 className="section-title mt-1">{ar(tracks.length)} مسارات، وكل مسار وراه قرار</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          المسارات هي العمود اللي المنصة ماشية عليه: من التأسيس للبحث المتقدم. وتحتهم {ar(contentStats.paths)}
          مسار بداية، كل واحد بيقول للطالب من فين يبدأ ويمشي في أي ترتيب حسب هدفه.
        </p>
        <p className="mt-2 max-w-3xl text-[12px] leading-7 text-muted">
          كل مسار وراه بوابة: التخصص مقفول لحد ما يخلص الطالب المسار الأساسي، أو يفتحه مشرف بطلب.
          البوابة هنا هي نفس شرط النسخة الأصلية (track-gate)، والحالة بتتحفظ في المتصفح لحد ما تيجي
          الحسابات.
        </p>
      </header>

      <figure className="card overflow-hidden p-0">
        <img
          src={`${BASE}/brand/dam-spillway.webp`}
          alt="مجرى تصريف سد خرساني: تدفق الماء على المفيض، وهو موضوع المستوى الجامعي في المسار"
          width={1200}
          height={714}
          loading="lazy"
          className="h-[240px] w-full object-cover md:h-[320px]"
        />
        <figcaption className="px-4 py-3 text-[11px] text-muted">
          مفيش معادلة هنا من غير رقم: كل درس في المسارات بيوصل لنفس النقطة — منشأ يُصمَّم بحساب.
        </figcaption>
      </figure>

      <section className="grid gap-4 md:grid-cols-2">
        {tracks.map((track) => (
          <article
            key={track.id}
            id={`track-${track.id}`}
            className={`card scroll-mt-24 border ${accentRing[track.accent] ?? "border-line"} p-5`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="num font-mono text-[11px] font-bold text-muted" dir="ltr">
                  {track.code}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-ink">{track.nameAr}</h2>
                <p className="text-[11px] uppercase tracking-wide text-muted" dir="ltr">
                  {track.nameEn}
                </p>
              </div>
              <span className="num shrink-0 rounded-full border border-line px-2 py-0.5 text-[10px] font-bold text-muted">
                {ar(track.published)} منشور / {ar(track.lessonTotal)}
              </span>
            </div>
            {(publishedByCourse[track.id] ?? 0) === 0 ? (
              <p className="mt-3 rounded-md border border-dashed border-line px-2.5 py-1.5 text-[11px] font-semibold text-muted">
                قيد الإعداد — مفيش دروس منشورة في المسار ده لحد الآن
              </p>
            ) : null}
            <p className="mt-3 text-[13px] font-semibold text-ink">{track.tagline}</p>
            <p className="mt-1 text-[12px] leading-7 text-muted">{track.description}</p>
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {track.topics.map((topic) => (
                <li key={topic} className="chip">
                  {topic}
                </li>
              ))}
            </ul>
            <TrackGate trackId={track.id} name={track.nameAr} />
          </article>
        ))}
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-line bg-surface-2 px-4 py-3">
          <h2 className="font-display text-lg font-bold text-ink">مسارات البداية</h2>
          <p className="text-[11px] text-muted">{curriculum.pathsIntro}</p>
        </div>
        <ul className="divide-y divide-line/70">
          {curriculum.paths.map((p) => (
            <li key={p.name} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <p className="min-w-[160px] flex-1 text-[13px] font-semibold text-ink">{p.name}</p>
              <p className="num font-mono text-[12px] text-accent-strong">{p.order}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href="/lessons/" className="btn-primary">
          فهرس الدروس
        </Link>
        <Link href="/curriculum/" className="btn btn-ghost">
          المنهج كامل
        </Link>
      </div>

      <p className="text-[11px] text-muted">
        {ar(lessons.length)} درسًا في الفهرس، المنشور منها {ar(lessons.filter((l) => l.published).length)}.
        اللي مش منشور مكتوب عليه كده ومش بيفتح صفحة فاضية.
      </p>
    </div>
  );
}
