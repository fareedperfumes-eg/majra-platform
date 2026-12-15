import type { Metadata } from "next";
import Link from "next/link";
import { volumes, encyclopediaStats } from "@/data/encyclopedia";
import { encyclopediaTopics } from "@/data/encyclopedia-topics";
import { TopicChapters } from "@/components/encyclopedia/TopicChapters";
import { TopicMentions } from "@/components/encyclopedia/TopicMentions";
import { ar } from "@/lib/ar";
export const metadata: Metadata = {
  title: "الموسوعة",
  description: `${ar(encyclopediaTopics.length)} موضوعات في ${ar(encyclopediaStats.volumes)} مجلدات: ${encyclopediaTopics.map((t) => t.titleAr).join(" · ")}. ${ar(encyclopediaStats.cards)} بطاقة تُقرأ فصولًا داخل المنصة.`,
};

/** عدّاد الموضوع: موضوع عنده فصول بيعدّ بطاقاته، وموضوع ناقص بيقول قد إيه إشارة عنده. */
function topicCount(t: (typeof encyclopediaTopics)[number]): string {
  if (t.chapters > 0) return `${ar(t.chapters)} فصلًا · ${ar(t.cards)} بطاقة`;
  return `${ar(t.mentions.chapters)} فصلًا فيه إشارة · ${ar(t.mentions.cards)} بطاقة`;
}

export default function EncyclopediaIndex() {
  const newest = [...volumes].sort((a, b) => b.v - a.v)[0];
  // العدد من البيانات مش من عدّ المعروض: المجال = موضوع حالته core، والملاحق (appendix)
  // قسم مرجعي مش مجال. السطر كان مكتوب «التسعة» بالأيد والبلوك بيعرض ١١ مدخل.
  const domainTopics = encyclopediaTopics.filter((t) => t.status === "core");
  const appendixTopics = encyclopediaTopics.filter((t) => t.status === "appendix");
  return (
    <div className="space-y-10">
      <header>
        <p className="eyebrow">الموسوعة</p>
        <h1 className="section-title mt-1">الموسوعة الهندسية</h1>
        <p className="mt-3 max-w-3xl text-sm leading-8 text-muted">
          {ar(encyclopediaStats.cards)} بطاقة في {ar(encyclopediaStats.volumes)} مجلدات و
          {ar(encyclopediaStats.chapters)} فصلًا، مُجمَّعة تحت موضوعات: كل موضوع فصوله تحت بعض بالترتيب.
          المجلدات هي مصدر البطاقات — مفيش بطاقة اتنقلت بين ملفات، ولا رابط فصل اتغيّر.
        </p>
        <Link
          href="/encyclopedia/domains/"
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface-2 px-4 py-3 transition hover:border-accent"
        >
          <span className="text-[13px] font-bold text-ink">
            المجالات {ar(domainTopics.length)}: كل مجال وبابه في دوسة واحدة — واللي مش موجود مكتوب
            عليه كده، مش باب بيدوس على فاضي
            {appendixTopics.length ? ` · والملاحق (${ar(appendixTopics.length)}) باب مستقل مش مجال` : ""}
          </span>
          <span className="num font-mono text-[11px] text-accent-strong">خريطة المجالات ←</span>
        </Link>
        <Link
          href={`/encyclopedia/v${newest.v}/`}
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent bg-accent-soft/40 px-4 py-3 transition hover:border-line-strong"
        >
          <span className="text-[13px] font-bold text-ink">
            ابدأ بأحدث مجلد: {newest.titleAr} — المجلد {ar(newest.v)}، {ar(newest.chapters.length)} فصولًا
          </span>
          <span className="num font-mono text-[11px] text-accent-strong">المجلد {ar(newest.v)} ←</span>
        </Link>
        {/* الشيبس بتعد بطاقات المواضيع، ومجموعها = إجمالي البطاقات فوق بالحرف.
            الملاحق مش مجال، فبتتعرض في مجموعة منفصلة شكلها مختلف بدل ما تبان مجال زيادة. */}
        <ul className="mt-4 flex flex-wrap gap-2">
          {domainTopics.map((t) => (
            <li key={t.slug}>
              <Link href={`/encyclopedia/topics/${t.slug}/`} className="chip hover:border-accent">
                {t.titleAr} ·{" "}
                {t.chapters > 0 ? `${ar(t.cards)} بطاقة` : `${ar(t.mentions.cards)} بطاقة فيها إشارة`}
              </Link>
            </li>
          ))}
        </ul>
        {appendixTopics.length ? (
          <div className="mt-3 rounded-xl border border-dashed border-line px-3 py-2">
            <p className="text-[11px] font-bold text-muted">ملاحق — مش مجالات (مرجع وقاموس، بتُقرأ منفصلة)</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {appendixTopics.map((t) => (
                <li key={t.slug}>
                  <Link href={`/encyclopedia/topics/${t.slug}/`} className="chip border-dashed text-muted hover:border-accent">
                    {t.titleAr} ·{" "}
                    {t.chapters > 0 ? `${ar(t.cards)} بطاقة` : `${ar(t.mentions.cards)} بطاقة فيها إشارة`}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <p className="mt-4">
          <Link href="/encyclopedia/search/" className="btn-primary">
            ابحث في كل الموسوعة
          </Link>
        </p>
      </header>

      {encyclopediaTopics.map((t) => (
        <section key={t.slug} id={t.slug} className="scroll-mt-24 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-line pb-2">
            <div>
              <p className="eyebrow">{t.kicker}</p>
              <h2 className="section-title mt-1">{t.titleAr}</h2>
            </div>
            <p className="text-[12px] text-muted">{topicCount(t)}</p>
          </div>

          {t.summary ? <p className="max-w-4xl text-sm leading-8 text-muted">{t.summary}</p> : null}

          {t.note ? (
            <div className="rounded-xl border border-accent bg-surface p-4">
              {t.chapters === 0 ? (
            <p className="text-[12px] font-bold text-accent-strong">مكان محجوز، مش موضوع مكتمل</p>
          ) : null}
              <p className="mt-1 text-[13px] leading-7 text-ink">{t.note}</p>
            </div>
          ) : null}

          <TopicChapters topic={t} />
          {t.chapters === 0 ? <TopicMentions topic={t} /> : null}

          <p className="text-[12px]">
            <Link href={`/encyclopedia/topics/${t.slug}/`} className="link-underline font-bold">
              صفحة الموضوع لوحدها
            </Link>
          </p>
        </section>
      ))}

      <section className="space-y-3">
        <h2 className="section-title">المجلدات كما هي</h2>
        <p className="max-w-3xl text-sm leading-8 text-muted">
          نفس المجلدات ({ar(encyclopediaStats.volumes)}): المجلد {ar(9)} الأول لأنه أحدث ما كُتب، وبعده المجلدات {ar(1)}–{ar(8)} بترتيبها الأصلي — دي مصدر البطاقات، والتجميع فوقها عرض مش إعادة توزيع.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {[...volumes].sort((a, b) => b.v - a.v).map((v) => {
            const cards = v.chapters.reduce((a, c) => a + c.count, 0);
            return (
              <Link key={v.v} href={`/encyclopedia/v${v.v}/`} className="card p-4 transition hover:border-accent">
                <p className="num font-mono text-[11px] text-muted">
                  المجلد {ar(v.v)}
                  {v.v === 9 ? <span className="ms-2 rounded bg-accent-soft px-1.5 py-0.5 text-[10px] text-ink">الأحدث — ابدأ هنا</span> : null}
                </p>
                <h3 className="mt-1 font-display text-[15px] font-extrabold text-ink">{v.titleAr}</h3>
                <p className="mt-2 text-[11px] text-muted">
                  {ar(v.chapters.length)} فصلًا · {ar(cards)} بطاقة
                </p>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
