import type { Metadata } from "next";
import Link from "next/link";
import { ar } from "@/lib/ar";
import { iso } from "@/lib/bidi";
import { tracks } from "@/data/tracks";
import { courses } from "@/data/courses";
import { volumes } from "@/data/encyclopedia";
import { lessons, publishedLessons } from "@/data/lessons";
import { allEpisodes, episodesWithVideo, seasons } from "@/data/series";

export const metadata: Metadata = {
  title: "ابدأ من هنا",
  description: "فهرس المسار: المسارات التعليمية والكورسات والمنهج والموسوعة والسلاسل والدروس، بالترتيب اللي يوصّلك.",
};

const encChapters = volumes.reduce((a, v) => a + v.chapters.length, 0);
const encCards = volumes.reduce((a, v) => a + v.chapters.reduce((b, c) => b + c.count, 0), 0);

type Item = { href: string; title: string; note: string; count?: number; countLabel?: string };
type Group = { title: string; lead: string; items: Item[] };

const groups: Group[] = [
  {
    title: "الترتيب",
    lead: "المسار من التأسيس للبحث: مسار يحدد الاتجاه، كورس يبني الأساس، منهج أكاديمي يضبط التسلسل.",
    items: [
      { href: "/tracks", title: "المسارات التعليمية", note: "ستة مسارات من التأسيس للبحث", count: tracks.length, countLabel: "مسار" },
      { href: "/courses", title: "الكورسات", note: "كورس لكل مستوى، بمحاضراته ووحداته", count: courses.length, countLabel: "كورس" },
      { href: "/curriculum", title: "المنهج الأكاديمي", note: "السلاسل والوحدات بترتيبها", count: seasons.length, countLabel: "سلسلة" },
    ],
  },
  {
    title: "المحتوى",
    lead: "المرجع المكتوب: الموسوعة بالبطاقات، والسلاسل بالفيديو، والدروس القصيرة.",
    items: [
      { href: "/encyclopedia", title: "الموسوعة", note: "مجلدات مُرقَّمة، كل بطاقة بسندها", count: encCards, countLabel: "بطاقة" },
      { href: "/series", title: "السلاسل", note: "حلقات بترتيب القوس التعليمي", count: allEpisodes.length, countLabel: "حلقة" },
      { href: "/lessons", title: "الدروس", note: "دروس قصيرة بالحاسبة والاختبار", count: publishedLessons.length, countLabel: "درس منشور" },
    ],
  },
  {
    title: "التدرّب",
    lead: "اللي بيقيس الفهم: أسئلة، بطاقات مراجعة، اختبارات، ومحاكاة.",
    items: [
      { href: "/bank", title: "بنك الأسئلة", note: "أسئلة على وحدات المنهج" },
      { href: "/review", title: "بطاقات المراجعة", note: "مراجعة سريعة قبل الاختبار" },
      { href: "/exam", title: "الاختبارات", note: "اختبار على وحدة أو أكثر" },
      { href: "/sims", title: "المحاكيات", note: "تجربة القرار على نموذج" },
    ],
  },
  {
    title: "المراجع",
    lead: "اللي بترجع له وأنت بتشتغل: الوثائق والوسائط والمصطلحات.",
    items: [
      { href: "/library", title: "المكتبة الهندسية", note: "الوثائق المصدرية بترتيبها" },
      { href: "/glossary", title: "المسرد", note: "المصطلح وتعريفه ومصدره" },
      { href: "/media", title: "الوسائط", note: `فيديو الحلقات والصور (${ar(episodesWithVideo)} حلقة)` },
      { href: "/tools", title: "الأدوات", note: "حاسبات ومحوّلات" },
    ],
  },
];

export default function LearnPage() {
  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow">ابدأ من هنا</p>
        <h1 className="section-title mt-1">فهرس المسار</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          الصفحة دي مدخل، مش محتوى جديد: بتقولك إيه موجود وفين، وبترتّبه بالترتيب اللي يفيد.{" "}
          {ar(volumes.length)} مجلد موسوعة · {ar(encChapters)} فصل · {ar(encCards)} بطاقة ·{" "}
          {ar(seasons.length)} سلسلة · {ar(allEpisodes.length)} حلقة · {ar(publishedLessons.length)} درس منشور من{" "}
          {ar(lessons.length)}.
        </p>
      </header>

      {groups.map((g) => (
        <section key={g.title} className="space-y-3">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">{g.title}</h2>
            <p className="mt-1 max-w-3xl text-[11px] leading-7 text-muted">{g.lead}</p>
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {g.items.map((it) => (
              <Link
                key={it.href}
                href={it.href}
                className="card flex flex-col gap-1 p-4 transition hover:border-majra-turquoise"
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-base font-bold text-ink">{it.title}</span>
                  {typeof it.count === "number" ? (
                    <span className="num shrink-0 text-[11px] text-muted">
                      {ar(it.count)} {it.countLabel}
                    </span>
                  ) : null}
                </span>
                <span className="text-[11px] leading-6 text-muted">{iso(it.note)}</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
