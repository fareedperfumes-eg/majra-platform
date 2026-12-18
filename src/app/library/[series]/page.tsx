import type { Metadata } from "next";
import Link from "next/link";
import { canServeFile, referenceOf } from "@/lib/rights";
import { notFound } from "next/navigation";
import { volumes, VOLUME_STATUS_LABEL } from "@/data/volumes";
import { readers } from "@/data/readers";
import { ar } from "@/lib/ar";
import { iso } from "@/lib/bidi";
import chapterIndex from "@/data/volume-chapters.json";
import floodChapters from "@/data/volume-chapters-floods.json";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const READERS: Record<string, string> = Object.fromEntries(readers.map((r) => [r.volumeId, r.id]));
const CHAPTERS = { ...(chapterIndex as Record<string, { n: number; ar: string; page: number }[]>), ...(floodChapters as Record<string, { n: number; ar: string; page: number }[]>) };

// المجلدات اللي فهرس صفحاتها لسه ما وصلش: بنكتب حالتها «قيد الفهرسة» صريح.
function indexedVolumeIds(): Set<string> {
  try {
    const dir = path.join(process.cwd(), "content/search-index");
    return new Set(fs.readdirSync(dir).filter((f) => f.endsWith(".jsonl")).map((f) => f.replace(/\.jsonl$/, "")));
  } catch {
    return new Set();
  }
}

const TRACKS = ["ports", "drinking-water", "floods", "groundwater", "desalination"] as const;
type Track = (typeof TRACKS)[number];

const TRACK_LABEL: Record<Track, string> = {
  ports: "الموسوعة الهندسية الشاملة للموانئ والمنشآت البحرية والسواحل",
  "drinking-water": "موسوعة معالجة مياه الشرب",
  floods: "موسوعة هندسة السيول والفيضان",
  groundwater: "موسوعة المياه الجوفية والهيدروجيولوجيا",
  desalination: "موسوعة هندسة تحلية المياه",
};

const TRACK_NOTE: Record<Track, string> = {
  ports: "من أساسيات الميناء وتخطيطه لحد الأرصفة والساحات والمداخل الملاحية والبنية التحتية.",
  "drinking-water": "من جودة المياه والمصادر، للمعالجة التقليدية والتطهير والأغشية والشبكات ودراسات الحالة.",
  floods: "من قياس الأمطار والجريان، لتصريف التصميم والمنشآت وإدارة الفيضان.",
  groundwater: "من علوم الأرض والهيدروجيولوجيا، للاستكشاف والتنقيب وتصميم الآبار وهيدروليكا البئر وكيمياء المياه.",
  desalination: "من تشغيل محطات التحلية واقتصادياتها، للتحلية بالطاقة المتجددة والاستدامة.",
};

const trackOf = (v: (typeof volumes)[number]) => (v.track ?? "") as Track;

export function generateStaticParams() {
  return TRACKS.map((t) => ({ series: t }));
}

export async function generateMetadata({ params }: { params: Promise<{ series: string }> }): Promise<Metadata> {
  const { series } = await params;
  const label = TRACK_LABEL[series as Track];
  if (!label) return { title: "المكتبة" };
  return { title: label, description: TRACK_NOTE[series as Track] };
}

export default async function EncyclopediaPage({ params }: { params: Promise<{ series: string }> }) {
  const { series } = await params;
  const track = series as Track;
  if (!TRACKS.includes(track)) notFound();

  const items = volumes.filter((v) => trackOf(v) === track).sort((a, b) => a.n - b.n);
  const indexed = indexedVolumeIds();
  if (!items.length) notFound();

  const readable = items.filter((v) => READERS[v.id]);
  const firstReadable = readable[0] ?? items[0];
  const firstReaderId = READERS[firstReadable.id];
  const totalPages = items.reduce((s, v) => s + (v.pages ?? 0), 0);
  const chapterCount = items.reduce((s, v) => s + (CHAPTERS[v.id]?.length ?? v.chapters.length), 0);

  return (
    <div className="space-y-6">
      <nav className="text-[12px] text-muted">
        <Link href="/library/" className="hover:text-accent">المكتبة الهندسية</Link>
        <span className="mx-1">/</span>
        <span className="text-ink">{TRACK_LABEL[track]}</span>
      </nav>

      <header className="card overflow-hidden">
        <div className="bg-majra-navy px-5 py-8 text-center">
          <p className="text-[11px] tracking-widest text-majra-aqua">MAJRA LIBRARY · {track.toUpperCase()}</p>
          <p className="mt-2 font-display text-lg font-bold text-white">{TRACK_LABEL[track]}</p>
        </div>
        <div className="grid grid-cols-2 gap-3 border-t border-line px-5 py-4 text-center sm:grid-cols-4">
          <div>
            <p className="text-[11px] text-muted">المجلدات</p>
            <p className="font-display text-lg font-bold text-ink">{ar(items.length)}</p>
          </div>
          <div>
            <p className="text-[11px] text-muted">المجلدات المتاحة للقراءة</p>
            <p className="font-display text-lg font-bold text-ink">{ar(readable.length)}</p>
          </div>
          <div>
            <p className="text-[11px] text-muted">الفصول المفهرسة</p>
            <p className="font-display text-lg font-bold text-ink">{ar(chapterCount)}</p>
          </div>
          <div>
            <p className="text-[11px] text-muted">الصفحات</p>
            <p className="font-display text-lg font-bold text-ink">{ar(totalPages)}</p>
          </div>
        </div>
        <div className="border-t border-line px-5 py-4">
          <p className="text-[13px] leading-8 text-ink">{TRACK_NOTE[track]}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {firstReaderId ? (
              <Link href={`/read/${firstReaderId}/`} className="btn text-[12px]">افتح القارئ</Link>
            ) : (
              <span className="btn text-[12px] text-muted">مفيش قارئ لهذه السلسلة</span>
            )}
            {firstReadable && canServeFile(firstReadable) ? (
              <a href={`${BASE}/files/${firstReadable.file}`} className="btn text-[12px]" download>
                تنزيل المجلد الأول (PDF)
              </a>
            ) : null}
          </div>
        </div>
      </header>

      <section className="space-y-4">
        <h2 className="font-display text-[15px] font-bold text-ink">المجلدات وفصولها</h2>
        {items.map((v) => {
          const chs = CHAPTERS[v.id] ?? v.chapters;
          const readerId = READERS[v.id];
          return (
            <article key={v.id} className="card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-[14px] font-bold text-ink">{v.title.ar}</h3>
                  <p className="mt-1 text-[11px] text-muted">
                    مجلد {ar(v.n)} من {ar(v.of ?? items.length)} · {v.pages ? `${ar(v.pages)} صفحة` : "عدد الصفحات غير متاح"} ·{" "}
                    {VOLUME_STATUS_LABEL[v.status]}
                    {v.file && !canServeFile(v)
                      ? ` · مرجع فقط: ${referenceOf(v).author} · ${referenceOf(v).source}`
                      : ""}
                  </p>
                </div>
                {v.file && !canServeFile(v) ? (
                  <span className="chip text-muted" title="حقوق الملف مش بتسمح بإعادة النشر — بيتعرض المرجع بس">
                    مرجع فقط
                  </span>
                ) : readerId && !indexed.has(v.id) ? (
                  <span className="chip text-muted" title="فهرس كلمات هذا المجلد لسه ما وصلش — الصفحات تُقرأ لكنها مش قابلة للبحث">
                    قيد الفهرسة
                  </span>
                ) : readerId ? (
                  <Link href={`/read/${readerId}/`} className="chip hover:text-accent">
                    افتح القارئ
                  </Link>
                ) : v.file && canServeFile(v) ? (
                  // المجلد المجمَّع مش قارئ: زرار التنزيل بس.
                  <a href={`${BASE}/files/${v.file}`} className="chip hover:text-accent" download>
                    تنزيل (PDF)
                  </a>
                ) : (
                  <span className="chip text-muted">مش في المكتبة</span>
                )}

              </div>

              {!readerId && v.file && canServeFile(v) ? (
                <p className="mt-2 text-[11px] leading-6 text-muted">
                  نسخة مجمعة للتنزيل — اقرأ {v.of === 7 ? "المجلدات السبعة" : "المجلدات المفردة"} من{" "}
                  <Link href="/read/" className="font-bold text-accent-strong underline decoration-dotted underline-offset-4">
                    القارئ
                  </Link>
                  .
                </p>
              ) : null}

              {chs.length ? (
                <ol className="mt-3 grid gap-1 sm:grid-cols-2">
                  {chs.map((c) => (
                    <li key={`${v.id}-${c.n}`}>
                      {false ? (
                        <span />
                      ) : (
                        <span className="flex items-baseline gap-2 px-2 py-1 text-[12px] text-muted">
                          <span>{ar(c.n)}.</span>
                          <span>{iso(c.ar)}</span>
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-[12px] text-muted">
                  فهرس هذا المجلد لم يُستخرج بعد — الصفحات تُقرأ من القارئ، وأسماء الفصول بتتجمّع من الفهرس المطبوع.
                </p>
              )}
            </article>
          );
        })}
      </section>

      <p className="text-[11px] leading-7 text-muted">
        أرقام صفحات الفصول مقروءة من إشارات ملف الـPDF نفسه، وبتفتح صورة الصفحة في القارئ. البحث بيفهرس
        عناوين الفصول، والأرقام نفسها مش مفهرسة.
      </p>
    </div>
  );
}
