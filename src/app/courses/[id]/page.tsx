import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { courses } from "@/data/courses";
import { lessons } from "@/data/lessons";
import type { Lesson } from "@/lib/types";
import fs from "node:fs";
import path from "node:path";
import { ar } from "@/lib/ar";
import { formatSpan } from "@/lib/format";
import { EnrollButton } from "@/components/local/EnrollButton";

type ExamRow = { t: string };
type BankRow = { t: string; g: string };

/* البيانات بتتقري وقت البناء من نفس الملفات اللي الصفحات التانية بتقرا منها،
   فالأرقام على الصفحة هي أرقام البيانات بالحرف. */
const dataFile = (p: string) => JSON.parse(fs.readFileSync(path.join(process.cwd(), p), "utf8"));
const examItems: ExamRow[] = dataFile("public/data/exam.json").items;
const bankItems: BankRow[] = dataFile("public/data/bank.json").items;

export function generateStaticParams() {
  return courses.map((c) => ({ id: c.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const c = courses.find((x) => x.id === id);
  if (!c) return { title: "كورس غير موجود" };
  return {
    title: `كورس ${c.ar}`,
    description: `${c.tagline} — ${c.topics} موضوعًا و${c.levels.length} مستوى و${c.units} وحدة من منهج مَجْرَى.`,
  };
}

export default async function CoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = courses.find((x) => x.id === id);
  if (!c) notFound();

  const topicIds = new Set(c.levels.flatMap((l) => l.topics.map((t) => t.id)));
  const mcq = examItems.filter((q) => topicIds.has(q.t)).length;
  const bankAll = bankItems.filter((q) => topicIds.has(q.t));
  const bankInterview = bankAll.filter((q) => q.g === "interview").length;
  const courseLessons = lessons.filter((l) => l.trackId === c.id && l.published);
  const STRANDS: { id: NonNullable<Lesson["strand"]>; ar: string }[] = [
    { id: "fundamentals", ar: "الأساسيات الهيدروليكية" },
    { id: "drinking", ar: "معالجة مياه الشرب" },
    { id: "wastewater", ar: "معالجة المياه العادمة" },
  ];
  const strandGroups = STRANDS.map((s) => ({
    ...s,
    items: courseLessons.filter((l) => l.strand === s.id),
  })).filter((g) => g.items.length > 0);
  const ungrouped = courseLessons.filter((l) => !l.strand);
  // Headings only earn their place when the course really spans more than one strand.
  const useGroups = strandGroups.length > 1;
  const prereqs = [...new Set(c.series.map((s) => s.prereq.trim()).filter(Boolean))];
  const topicsTotal = new Set(courses.flatMap((x) => x.levels.flatMap((l) => l.topics.map((t) => t.id)))).size;

  return (
    <article className="space-y-8">
      <header>
        <p className="eyebrow">
          <Link href="/courses/" className="hover:text-accent">
            الكورسات
          </Link>{" "}
          · مسار {ar(c.code)}
        </p>
        <h1 className="section-title mt-1">{c.ar}</h1>
        <p className="mt-0.5 font-mono text-[11px] tracking-wide text-muted" dir="ltr">
          {c.en}
        </p>
        <p className="mt-3 max-w-3xl text-sm leading-8 text-muted">{c.description}</p>
      </header>

      <EnrollButton courseId={c.id} courseName={c.ar} />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { key: "levels", n: c.levels.length, label: "مستوى في الكورس" },
          { key: "topics", n: c.topics, label: "موضوعًا مسجَّلًا" },
          { key: "units", n: c.units, label: "وحدة في المنهج" },
          { key: "mcq", n: mcq, label: "سؤال اختيار من متعدد" },
          { key: "linked", n: c.linkedUnits, label: "وحدة مربوطة بموضوع" },
        ].map((s) => (
          <div key={s.key} className="card p-4">
            <p className="num font-display text-3xl font-extrabold text-ink" data-stat={s.key}>
              {ar(s.n)}
            </p>
            <p className="mt-1 text-[11px] leading-5 text-muted">{s.label}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-display text-lg font-bold text-ink">مين يصلح له</h2>
          <p className="mt-2 text-[12px] leading-7 text-muted">{c.tagline}</p>
          <p className="mt-2 text-[11px] leading-7 text-muted">
            المستويات المسجَّلة: {ar(c.levels.length)} — من {ar(c.series.length)} سلسلة في المنهج،
            بمجموع {ar(c.units)} وحدة، وفيديو مقيس {formatSpan(c.videoSeconds)}{c.quizSeconds ? ` وتمارين ${formatSpan(c.quizSeconds)}` : ""}.
          </p>
        </div>
        <div className="card p-5">
          <h2 className="font-display text-lg font-bold text-ink">المتطلبات السابقة</h2>
          {prereqs.length ? (
            <ul className="mt-2 space-y-1 text-[11px] leading-7 text-muted">
              {prereqs.slice(0, 6).map((p) => (
                <li key={p}>· {p}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[11px] leading-7 text-muted">مفيش متطلب سابق مسجَّل.</p>
          )}
          {prereqs.length > 6 ? (
            <p className="mt-1 text-[10px] text-muted">و{ar(prereqs.length - 6)} غيرها في سلاسل الكورس تحت.</p>
          ) : null}
        </div>
      </section>

      {c.levels.length === 0 ? (
        <section className="card border-majra-orange/40 p-4">
          <h2 className="font-display text-lg font-bold text-ink">المستويات والمواضيع: لسه مش مربوطة</h2>
          <p className="mt-2 text-[12px] leading-7 text-muted">
            الكورس ده مسجَّل في المنهج بسلسلته ووحداته، ومفيش ولا مستوى ولا موضوع مربوط بيه في الهيكل
            لحد الآن — الرقم على الصفحة ({ar(c.levels.length)} مستوى، {ar(c.topics)} موضوعًا) هو الحقيقة
            الحالية مش تقدير. اللي بيتبني عليه: سلسلة «{c.series[0]?.ar}» بـ{ar(c.units)} وحدة. اللي
            ناقص: كتابة الوحدات، وربطها بمواضيع، وتوليد امتحان ليها. لما يتعمل، الأرقام دي بتتغيّر من
            نفس البيانات.
          </p>
        </section>
      ) : (
        <section className="space-y-3">
          <div>
            <h2 className="font-display text-xl font-bold text-ink">مستويات الكورس ومواضيعه</h2>
            <p className="text-[11px] text-muted">
              كل مستوى من هيكل المنهج، وتحته مواضيعه — كل موضوع بيفتح صفحته.
            </p>
          </div>
          {c.levels.map((l) => (
            <details key={l.id} className="card overflow-hidden p-0" open={c.levels.length <= 3}>
              <summary className="cursor-pointer list-none px-4 py-3">
                <div className="flex items-start gap-3">
                  <span
                    className="num mt-0.5 inline-flex h-8 w-10 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 font-mono text-[11px] font-bold text-accent-strong"
                    dir="ltr"
                  >
                    {l.id}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[14px] font-bold text-ink">{l.ar}</p>
                    <p className="mt-0.5 text-[11px] leading-6 text-muted">{l.sub}</p>
                  </div>
                  <span className="chip shrink-0">{ar(l.topics.length)} موضوعًا</span>
                </div>
              </summary>
              <ul className="grid gap-1.5 border-t border-line px-4 py-3 md:grid-cols-2">
                {l.topics.map((t) => (
                  <li key={t.id}>
                    {t.linkable === false ? (
                      <span className="text-[12px] font-semibold text-ink">
                        {t.ar}
                        <span className="ms-1 text-[10px] font-normal text-muted">· صفحته لسه مش مبنية</span>
                      </span>
                    ) : (
                      <Link
                        href={`/topic/${t.id}/`}
                        className="text-[12px] font-semibold text-ink hover:text-accent-strong"
                      >
                        {t.ar}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </section>
      )}

      <section className="grid gap-3 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-display text-lg font-bold text-ink">الدروس</h2>
          {courseLessons.length ? (
            <div className="mt-2 space-y-3">
              {useGroups && strandGroups.map((g) => (
                <div key={g.id}>
                  <h3 className="mb-1 border-b border-line pb-1 text-[11px] font-bold text-muted">
                    {g.ar}
                  </h3>
                  <ul className="space-y-1">
                    {g.items.map((l) => (
                      <li key={l.slug}>
                        <Link
                          href={`/lesson/${l.slug}/`}
                          className="text-[12px] font-semibold text-ink hover:text-accent-strong"
                        >
                          {l.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {!useGroups && courseLessons.length > 0 && (
                <ul className="space-y-1">
                  {courseLessons.map((l) => (
                    <li key={l.slug}>
                      <Link
                        href={`/lesson/${l.slug}/`}
                        className="text-[12px] font-semibold text-ink hover:text-accent-strong"
                      >
                        {l.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {useGroups && ungrouped.length > 0 && (
                <ul className="space-y-1">
                  {ungrouped.map((l) => (
                    <li key={l.slug}>
                      <Link
                        href={`/lesson/${l.slug}/`}
                        className="text-[12px] font-semibold text-ink hover:text-accent-strong"
                      >
                        {l.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <p className="mt-2 text-[11px] leading-7 text-muted">
              مفيش درس منشور في الكورس ده لحد الآن. الدروس المكتوبة بتظهر هنا أول ما تتنشر، والمواضيع
              المخططة مكتوب عليها إنها مخططة.
            </p>
          )}
        </div>
        <div className="card p-5">
          <h2 className="font-display text-lg font-bold text-ink">الامتحان</h2>
          <p className="mt-2 text-[12px] leading-7 text-muted">
            {ar(mcq)} سؤال اختيار من متعدد مربوط بمواضيع الكورس ده، من أصل{" "}
            {ar(examItems.length)} في امتحانات المنصة. و{ar(bankAll.length)} سؤال في بنك الأسئلة،
            منهم {ar(bankInterview)} سؤال مقابلة.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/exam/" className="btn-primary text-[12px]">
              امتحانات المنصة
            </Link>
            <Link href="/bank/" className="btn-ghost text-[12px]">
              بنك الأسئلة
            </Link>
          </div>
        </div>
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-line bg-surface-2 px-4 py-3">
          <h2 className="font-display text-lg font-bold text-ink">سلاسل الكورس في المنهج</h2>
          <p className="text-[11px] text-muted">
            {ar(c.series.length)} سلسلة · {ar(c.units)} وحدة · فيديو مقيس {formatSpan(c.videoSeconds)}{c.quizSeconds ? ` · تمارين ${formatSpan(c.quizSeconds)}` : ""}
          </p>
        </div>
        <ul className="divide-y divide-line/70">
          {c.series.map((s) => (
            <li key={s.n} className="px-4 py-3">
              <details className="group">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3">
                  <span
                    className="num inline-flex h-8 w-9 items-center justify-center rounded-lg bg-majra-navy font-mono text-[11px] font-bold text-majra-aqua"
                    dir="ltr"
                  >
                    {s.n}
                  </span>
                  <p className="min-w-[180px] flex-1 text-[13px] font-semibold text-ink">{s.ar}</p>
                  <p className="text-[11px] text-muted">{ar(s.units)} وحدة</p>
                  <p className="text-[11px] text-muted">{s.videoSeconds ? formatSpan(s.videoSeconds) : "—"}{s.quizSeconds ? ` + ${formatSpan(s.quizSeconds)}` : ""}</p>
                  <span className="chip text-[10px]">{ar(s.linkedUnits)} مربوطة</span>
                </summary>
                <ol className="mt-2 space-y-1 ps-2">
                  {s.unitList.map((u, k) => (
                    <li key={u.t} className="flex flex-wrap items-baseline gap-2 text-[12px] leading-7">
                      <span className="num w-6 shrink-0 font-mono text-[10px] text-muted" dir="ltr">
                        {ar(k + 1)}
                      </span>
                      {u.topicId ? (
                        <>
                          <Link
                            href={`/topic/${u.topicId}/`}
                            className="font-semibold text-accent-strong hover:underline"
                          >
                            {u.t}
                          </Link>
                          <span className="text-[10px] text-muted">→ {u.why}</span>
                        </>
                      ) : (
                        <span className="text-muted">{u.t}</span>
                      )}
                    </li>
                  ))}
                </ol>
              </details>
            </li>
          ))}
        </ul>
        <p className="border-t border-line px-4 py-3 text-[11px] leading-7 text-muted">
          {ar(c.linkedUnits)} من {ar(c.units)} وحدة مربوطة بموضوع من الـ{ar(topicsTotal)} موضوعًا.
          الوحدة اللي بدون رابط مالهاش موضوع في المنصة: موضوعات المنصة الـ{ar(topicsTotal)} كلها
          موضوعات مادة (مياه شرب، تحلية، جوفية، سيول، علوم مياه، تبطين وري)، والوحدات دي شغل مهني أو
          برامج أو منهج بحث — محور تاني. الربط مكتوب بمراجعة يدوية، والسكربت بيفشل لو معرّف موضوع مش
          موجود.
        </p>
      </section>

      <p className="text-[10px] leading-6 text-muted">
        المصادر: هيكل المستويات والمواضيع من <code dir="ltr">public/legacy/data/spine.js</code> ·
        السلاسل والوحدات من <code dir="ltr">src/data/curriculum.ts</code>، والمدد من <code dir="ltr">src/data/hours.json</code> · أسماء المسارات من{" "}
        <code dir="ltr">src/data/tracks.ts</code>. الأرقام محسوبة وقت البناء، وأي تعارض بيفشّل البناء.
      </p>
    </article>
  );
}
