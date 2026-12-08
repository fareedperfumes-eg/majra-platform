import type { Metadata } from "next";
import Link from "next/link";
import { volumes, encyclopediaStats } from "@/data/encyclopedia";
import { encyclopediaTopics } from "@/data/encyclopedia-topics";
import { TopicChapters } from "@/components/encyclopedia/TopicChapters";
import { TopicMentions } from "@/components/encyclopedia/TopicMentions";
import { ar } from "@/lib/ar";
import fs from "node:fs";
import path from "node:path";

/* بوابة المحتوى: الأرقام بتتقرا من ملف البناء، مش مكتوبة بالإيد. */
const gate = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/data/encyclopedia-gate.json"), "utf8"));
  } catch {
    return null;
  }
})();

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
        {gate ? (
          <p className="mt-2 text-[11px] leading-7 text-muted">
            بوابة المحتوى: {ar(gate.chapters.ok)} من {ar(gate.chapters.total)} فصلًا عدّوا ·{" "}
            {ar(gate.chapters.not_measured)} مش مقاس · {ar(gate.chapters.fail)} فاشل · منهم{" "}
            {ar(gate.citation_only ?? 0)} إسناد خارجي.
          </p>
        ) : null}
        <ul className="mt-4 flex flex-wrap gap-2">
          {encyclopediaTopics.map((t) => (
            <li key={t.slug}>
              <Link href={`/encyclopedia/topics/${t.slug}/`} className="chip hover:border-accent">
                {t.titleAr} ·{" "}
                {t.chapters > 0 ? `${ar(t.cards)} بطاقة` : `${ar(t.mentions.cards)} بطاقة فيها إشارة`}
              </Link>
            </li>
          ))}
        </ul>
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
          نفس المجلدات ({ar(encyclopediaStats.volumes)}) بترتيبها الأصلي — دي مصدر البطاقات، والتجميع فوقها عرض مش إعادة توزيع.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {volumes.map((v) => {
            const cards = v.chapters.reduce((a, c) => a + c.count, 0);
            return (
              <Link key={v.v} href={`/encyclopedia/v${v.v}/`} className="card p-4 transition hover:border-accent">
                <p className="num font-mono text-[11px] text-muted">المجلد {ar(v.v)}</p>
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
