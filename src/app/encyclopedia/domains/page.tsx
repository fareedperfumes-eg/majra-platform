import type { Metadata } from "next";
import Link from "next/link";
import { encyclopediaTopics, type EncTopic } from "@/data/encyclopedia-topics";
import { volumes as encVolumes } from "@/data/encyclopedia";
import chapterIndex from "@/data/volume-chapters.json";
import floodChapters from "@/data/volume-chapters-floods.json";
import { ar } from "@/lib/ar";

export const metadata: Metadata = {
  title: "المجالات",
  description:
    "المجالات العشرة على المنصة: باب واحد لكل مجال يدخل على كل محتواه في دوسة واحدة. «كامل» هنا بتتقرا من الفهرس المطبوع — كل باب مطبوع له فصل منشور — مش من عدد البطاقات. والمجال اللي مالهوش محتوى مكتوب عليه «مش موجود» من غير باب.",
};

/** فهرس المكتبة المطبوع: عدد أبواب كل مجلد مطبوع مسجّل. */
const PRINTED_TOC: Record<string, { n: number; ar: string; page: number }[]> = {
  ...(chapterIndex as Record<string, { n: number; ar: string; page: number }[]>),
  ...(floodChapters as Record<string, { n: number; ar: string; page: number }[]>),
};

const VOLUME_CHAPTERS = new Map(encVolumes.map((v) => [v.v, v.chapters]));

/** البطاقات المعلّمة للتدقيق: موجودة على القرص، مش بتنشر.
 *  العدّ بيتحسب من القايمة دي — مفيش رقم مكتوب بالإيد في الشاشة. */
const AUDIT_ONLY_CARDS = ["V9.1.070", "V9.2.060"] as const;

/** من أين تُقرأ «أبواب المصدر المطبوع»:
 *  toc      — فهرس المجلدات المطبوعة مسجّل في src/data/volume-chapters*.json
 *  volume   — المجلد نفسه نسخة من وثيقة واحدة، فعدد فصوله = عدد أبواب فهرسها
 *  measured — فهرس المصدر مش مسجّل، والرقم مقيس من الـPDF نفسه (مصدره مكتوب)
 *  unrecorded — المصدر المطبوع موجود بس فهرسه مش مسجّل، فالاكتمال مش مقيس */
type Printed =
  | { kind: "toc"; volumes: string[] }
  | { kind: "volume"; v: number }
  | { kind: "measured"; chapters: number; evidence: string; extraVolumes?: number[] }
  | { kind: "unrecorded"; source: string };

type DomainSpec = {
  slug: string;
  titleAr: string;
  topic: string | null;
  printed: Printed;
  platformOnly?: number[];
  missingNote?: string;
  note?: string;
};

/** ترتيب التسعة: الأكبر محتوى الأول. */
const DOMAINS: DomainSpec[] = [
  {
    slug: "floods",
    titleAr: "السيول والفيضان",
    topic: "floods",
    printed: { kind: "toc", volumes: ["vol-floods-1", "vol-floods-2", "vol-floods-3", "vol-floods-5"] },
    platformOnly: [6, 7, 8],
  },
  {
    slug: "groundwater",
    titleAr: "المياه الجوفية",
    topic: "groundwater",
    printed: { kind: "toc", volumes: ["vol-gw-1", "vol-gw-2", "vol-gw-3", "vol-gw-4", "vol-gw-5"] },
  },
  {
    slug: "desalination",
    titleAr: "التحلية",
    topic: "desalination",
    printed: {
      kind: "measured",
      chapters: 9,
      extraVolumes: [15],
      evidence: "المجلد الرابع المطبوع: ٩ أبواب في المتن (ص٩ · ١٥ · ٢١ · ٢٩ · ٣٩ · ٤٦ · ٥٢ · ٧١ · ١٠٣) + ملحقين — الغلاف بيقول ١١ لأنه بيعدّ الملحقين أبوابًا · وأي مجلد تحلية تاني بيتضاف عدد فصوله من مانيفسته وقت البناء، فمفيش رقم مكتوب بالإيد.",
    },
  },
  {
    slug: "reuse",
    titleAr: "إعادة استخدام المياه",
    topic: "reuse",
    printed: { kind: "volume", v: 11 },
  },
  {
    slug: "drinking-water",
    titleAr: "مياه الشرب",
    topic: "drinking-water",
    printed: { kind: "volume", v: 10 },
  },
  {
    slug: "geotech",
    titleAr: "ميكانيكا التربة والأساسات",
    topic: "geotech",
    printed: { kind: "volume", v: 12 },
  },
  {
    slug: "treatment",
    titleAr: "معالجة المياه",
    topic: "treatment",
    printed: { kind: "unrecorded", source: "كود ٠٧ (معالجة المياه الجوفية من الحديد والمنجنيز — ١٠٥ صفحة)" },
    note: "الفصل المنشور جوه المجلد التاسع (v9/ch15)، ومحسوب في معالجة المياه مش في المياه الجوفية — عشان ما يتعدّش مرتين.",
  },
  {
    slug: "linings",
    titleAr: "التبطين",
    topic: "canal-lining",
    printed: { kind: "unrecorded", source: "—" },
    missingNote: "صفر فصل في الموسوعة. فيه بطاقات بتذكر التبطين جوه فصول مش بتاعته — ذكر، مش باب.",
  },
  {
    slug: "irrigation",
    titleAr: "أعمال الري والصرف",
    topic: "irrigation",
    printed: { kind: "unrecorded", source: "—" },
  },
  {
    slug: "ports",
    titleAr: "الموانئ والمنشآت البحرية",
    topic: "ports",
    printed: { kind: "unrecorded", source: "—" },
    note: "مجلد جديد: فصول على أدلة USACE ولوائح CFR، والاستشهاد بالبند والجدول مش بالصفحة. مفيش مقابل مطبوع في مكتبتنا لسه.",
  },
  {
    slug: "high-dam",
    titleAr: "السد العالي والخزان ومجرى النيل",
    topic: "high-dam",
    printed: { kind: "unrecorded", source: "—" },
    note: "مجلد جديد على أربع وثائق مفتوحة الترخيص (CC BY)، والاستشهاد بمعرّف الوثيقة والبند والصفحة المطبوعة. مفيش مقابل مطبوع في مكتبتنا لسه.",
  },
];

const TOPIC_BY_SLUG = new Map(encyclopediaTopics.map((t) => [t.slug, t]));

/* حارس وقت البناء: مجال بيشاور على موضوع مش موجود في البيانات المولّدة معناها إن
   `topics.json` اتغيّر والبيانات ما اتولّدتش. الفشل هنا أوضح من باب ساكت بيقول «مش موجود». */
const unresolved = DOMAINS.filter((d) => d.topic && !TOPIC_BY_SLUG.has(d.topic));
if (unresolved.length) {
  throw new Error(
    `domains: موضوع مش موجود في src/data/encyclopedia-topics.ts — ${unresolved
      .map((d) => `${d.slug}→${d.topic}`)
      .join(" · ")} — شغّل node scripts/build-encyclopedia.mjs بعد تعديل topics.json`,
  );
}

/** صيغة العدد بالعربي: ١ و٢ و٣-١٠ و١١+ لكل واحدة شكل. */
function fasl(n: number): string {
  if (n === 1) return "فصل واحد";
  if (n === 2) return "فصلين";
  if (n <= 10) return `${ar(n)} فصول`;
  return `${ar(n)} فصلًا`;
}

function bab(n: number): string {
  if (n === 1) return "باب واحد";
  if (n === 2) return "بابين";
  if (n <= 10) return `${ar(n)} أبواب`;
  return `${ar(n)} بابًا`;
}

function card(n: number): string {
  if (n === 1) return "بطاقة واحدة";
  if (n === 2) return "بطاقتين";
  if (n <= 10) return `${ar(n)} بطاقات`;
  return `${ar(n)} بطاقة`;
}

/** عدد أبواب المصدر المطبوع، أو null لو مش مقيس. */
function printedChapters(p: Printed): number | null {
  if (p.kind === "toc") return p.volumes.reduce((a, id) => a + (PRINTED_TOC[id]?.length ?? 0), 0);
  if (p.kind === "volume") return VOLUME_CHAPTERS.get(p.v)?.length ?? 0;
  if (p.kind === "measured")
    return p.chapters + (p.extraVolumes ?? []).reduce((a, v) => a + (VOLUME_CHAPTERS.get(v)?.length ?? 0), 0);
  return null;
}

/** الأبواب المنشورة اللي ليها مقابل مطبوع، وكم واحد منها فيه بطاقات.
 *  بتتقرا من تجميع الموضوع نفسه (مخرَج topics.json) — مفيش نطاقات مكتوبة بالإيد.
 *  المقابلة باب بباب: كل مجلد مطبوع بيقول كام باب، فبناخد نفس العدد من فصول الموضوع
 *  في نفس المجلد بالترتيب. `ch00` (المقدمة) مش باب مطبوع فمش بيتعدّ، وأي فصل زيادة
 *  عن عدد أبواب الفهرس المطبوع مالوش مقابل مطبوع فمش بيدخل المقارنة. */
function publishedChapters(topic: EncTopic | undefined, printed: Printed) {
  const rows: { id: string; count: number }[] = [];
  const caps = new Map<number, number>();
  if (printed.kind === "toc") {
    for (const id of printed.volumes) {
      const m = /-(\d+)$/.exec(id);
      if (m) caps.set(Number(m[1]), PRINTED_TOC[id]?.length ?? 0);
    }
  } else if (printed.kind === "volume") {
    caps.set(printed.v, VOLUME_CHAPTERS.get(printed.v)?.length ?? 0);
  }
  for (const v of topic?.volumes ?? []) {
    const cap = caps.size ? caps.get(v.v) : undefined;
    if (caps.size && cap === undefined) continue; // مجلد بره نطاق المصدر المطبوع
    const chs = v.chapters
      .filter((c) => /^ch\d+$/.test(c.key) && c.key !== "ch00")
      .sort((a, b) => a.order - b.order);
    const take = cap === undefined ? chs : chs.slice(0, cap);
    for (const c of take) rows.push({ id: `v${v.v}/${c.key}`, count: c.count });
  }
  return { total: rows.length, withCards: rows.filter((x) => x.count > 0).length, rows };
}

type Verdict = "full" | "partial" | "unmeasured" | "missing";

const VERDICT_LABEL: Record<Verdict, string> = {
  full: "كامل",
  partial: "ناقص",
  unmeasured: "غير مقيس",
  missing: "مش موجود",
};

function measure(d: DomainSpec) {
  const topic = d.topic ? TOPIC_BY_SLUG.get(d.topic) : undefined;
  if (!topic) return null;
  const zero = topic.volumes.flatMap((v) => v.chapters).filter((c) => c.count === 0);
  const printed = printedChapters(d.printed);
  const pub = publishedChapters(topic, d.printed);
  return { topic, cards: topic.cards, chapters: topic.chapters, zero, printed, pub };
}

export default function DomainsPage() {
  const rows = DOMAINS.map((d) => {
    const m = measure(d);
    let verdict: Verdict;
    if (!m) verdict = "missing";
    else if (m.printed === null) verdict = "unmeasured";
    else verdict = m.pub.withCards >= m.printed ? "full" : "partial";
    return { ...d, m, verdict };
  });

  /* حارس: مستحيل نعلن أبواب منشورة أكتر من أبواب المصدر المطبوع. */
  for (const r of rows) {
    if (r.m && r.m.printed !== null && r.m.pub.withCards > r.m.printed) {
      throw new Error(
        `domains/${r.slug}: الأبواب المنشورة اللي لها مقابل مطبوع (${r.m.pub.withCards}) أكتر من أبواب المصدر (${r.m.printed}) — راجع النطاقات في DOMAINS`,
      );
    }
  }

  const open = rows.filter((r) => r.verdict !== "missing");
  const missing = rows.filter((r) => r.verdict === "missing");
  const openChapters = open.reduce((a, r) => a + (r.m?.chapters ?? 0), 0);
  const openCards = open.reduce((a, r) => a + (r.m?.cards ?? 0), 0);
  const reference = TOPIC_BY_SLUG.get("reference");
  const totalCards = openCards + (reference?.cards ?? 0);

  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow">الموسوعة</p>
        <h1 className="section-title mt-1">المجالات العشرة</h1>
        <p className="mt-3 max-w-3xl text-sm leading-8 text-muted">
          {ar(open.length)} مجالات، كل واحد بباب واحد بيفتح على كل محتواه في دوسة واحدة. و«كامل» هنا
          مش معناها «فيه بطاقات كتير» — معناها إن <strong className="text-ink">كل باب في الفهرس المطبوع
          له فصل منشور</strong>. مجال عنده ألف بطاقة وأبوابه المطبوعة ناقصة بيتكتب «ناقص» ورقمه جنبه.
        </p>
      </header>

      <section aria-labelledby="open-domains" className="space-y-3">
        <h2 id="open-domains" className="section-title text-xl">
          مجالات ليها محتوى
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {open.map((r) => {
            const m = r.m!;
            return (
              <li key={r.slug} className="card flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-lg font-bold leading-snug text-ink">{r.titleAr}</h3>
                  <span className="chip shrink-0">{VERDICT_LABEL[r.verdict]}</span>
                </div>

                {m.printed === null ? (
                  <p className="num text-[13px] font-semibold text-ink">
                    {bab(m.pub.withCards)} منشور · فهرس المصدر مش مسجّل
                  </p>
                ) : (
                  <p className="num text-[13px] font-semibold text-ink">
                    {bab(m.pub.withCards)} من {bab(m.printed)} مطبوع
                  </p>
                )}

                <p className="num text-[12px] text-muted">
                  {fasl(m.chapters)} · {card(m.cards)}
                </p>

                {m.zero.length > 0 ? (
                  <p className="text-[11px] leading-6 text-muted">
                    منها {ar(fasl(m.zero.length))} بصفر بطاقة:{" "}
                    {m.zero
                      .slice(0, 2)
                      .map((c) => c.titleAr || `v${c.v}/${c.key}`)
                      .join(" · ")}
                    {m.zero.length > 2 ? ` · و${ar(m.zero.length - 2)} غيرها` : ""}
                  </p>
                ) : null}

                {r.printed.kind === "unrecorded" ? (
                  <p className="text-[11px] leading-6 text-muted">
                    المصدر المطبوع ({r.printed.source}) موجود، بس فهرسه مش مسجّل، فمفيش عدّ أبواب يتقارن.
                  </p>
                ) : null}

                {r.printed.kind === "measured" ? (
                  <p className="text-[11px] leading-6 text-muted">{r.printed.evidence}</p>
                ) : null}

                {r.platformOnly?.length ? (
                  <p className="text-[11px] leading-6 text-muted">
                    و{ar(r.platformOnly.length)} مجلدات منصة فقط ({r.platformOnly.map((v) => `v${v}`).join(" · ")}) —
                    مفيش لهم نسخة مطبوعة، فمش داخلين في عدّ الأبواب المطبوعة.
                  </p>
                ) : null}

                {r.note ? <p className="text-[11px] leading-6 text-muted">{r.note}</p> : null}

                <Link
                  href={`/encyclopedia/topics/${r.topic}/`}
                  className="mt-auto text-xs font-bold text-accent-strong link-underline"
                >
                  افتح {r.titleAr} ←
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="missing-domains" className="space-y-3">
        <h2 id="missing-domains" className="section-title text-xl">
          مجالات مش موجودة
        </h2>
        <p className="max-w-3xl text-sm leading-8 text-muted">
          مفيش باب هنا، ومفيش رابط. الباب اللي بيفتح على أوضة فاضية أسوأ من الغياب، لأن اللي داس عليه
          بيرجع مش متأكد إن الحاجة ناقصة ولا إنه غلط.
        </p>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {missing.map((r) => (
            <li key={r.slug} className="card flex flex-col gap-3 border-dashed p-4">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display text-lg font-bold leading-snug text-muted">{r.titleAr}</h3>
                <span className="chip shrink-0">{VERDICT_LABEL.missing}</span>
              </div>
              <p className="num text-[13px] font-semibold text-muted">
                {ar(r.m?.chapters ?? 0)} فصل · {ar(r.m?.cards ?? 0)} بطاقة
              </p>
              <p className="text-[11px] leading-6 text-muted">{r.missingNote}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-display text-lg font-bold text-ink">إزاي الأرقام دي محسوبة</h2>
        <ul className="space-y-2 text-[12px] leading-7 text-muted">
          <li>
            <strong className="text-ink">«كامل» بتتقرا من المصدر المطبوع:</strong> كل باب في فهرس
            المجلد المطبوع لازم يكون له فصل منشور فيه بطاقة واحدة على الأقل. عدد البطاقات لوحده مش
            دليل اكتمال — مجال ممكن يكون فيه ألف بطاقة و٧٦ باب مطبوع مش موجود.
          </li>
          <li>
            <strong className="text-ink">أبواب المصدر المطبوع</strong> من{" "}
            <code className="num">src/data/volume-chapters.json</code> و
            <code className="num">volume-chapters-floods.json</code> لسلاسل السيول والمياه الجوفية؛
            وللمجلدات المبنية على وثيقة واحدة (v10 · v11 · v12) عدد فصول المجلد نفسه هو عدد أبواب
            فهرسها؛ والمجلد الرابع فهرسه مش مسجّل، فعدد أبوابه (٩) مقيس من الـPDF.
          </li>
          <li>
            <strong className="text-ink">«غير مقيس»</strong> حالة صريحة: المصدر المطبوع موجود بس
            فهرسه مش مسجّل، فمفيش عدّ يتقارن — ومش بنكتب «كامل» ولا «ناقص» بالتخمين.
          </li>
          <li>
            <strong className="text-ink">المقدمة (ch00) مش باب مطبوع</strong>، فمش داخلة في عدّ الأبواب — بس بطاقاتها محسوبة في عدد البطاقات اللي على الباب.
          </li>
          <li>
            <strong className="text-ink">الأرقام بتتحدد وقت البناء</strong> من فصول الموسوعة
            وملفات الفهارس المطبوعة، مش مكتوبة بيد. وفيه حارس بيفشّل البناء لو الأبواب المنشورة طلعت
            أكتر من أبواب المصدر.
          </li>
          <li>
            <strong className="text-ink">المجالات العشرة مش بتغطي كل الموسوعة:</strong> موضوع
            «المرجع المهني والقاموس» ({ar(reference?.chapters ?? 0)} فصول · {ar(reference?.cards ?? 0)}{" "}
            بطاقة) مش مجال، فمش على الخريطة. المجالات السبعة <span data-count="domain-cards">{ar(openCards)}</span> بطاقة + المرجع{" "}
            {ar(reference?.cards ?? 0)} = <strong className="num text-ink" data-count="published-total">{ar(totalCards)}</strong>{" "}
            بطاقة منشورة.
          </li>
          <li>
            <strong className="text-ink">
              ليه <span data-count="published-total-2">{ar(totalCards)}</span> منشورة وفيه <span data-count="disk-total">{ar(totalCards + AUDIT_ONLY_CARDS.length)}</span> على القرص:
            </strong>{" "}
            <span data-count="audit-only">{ar(AUDIT_ONLY_CARDS.length)}</span> بطاقات معلّمة للتدقيق ومش بتنشر —{" "}
            <code className="num">V9.1.070</code> نصه حرفيًا في <code className="num">V9.1.062</code>،
            و<code className="num">V9.2.060</code> نصه حرفيًا في <code className="num">V9.2.053</code>{" "}
            — الاتنين تكرار اتشال والمحتوى موجود في مكانه.
          </li>
        </ul>
        <p className="pt-1">
          <Link href="/encyclopedia/" className="text-xs font-bold text-accent-strong link-underline">
            رجع لفهرس الموسوعة
          </Link>
        </p>
      </section>
    </div>
  );
}
