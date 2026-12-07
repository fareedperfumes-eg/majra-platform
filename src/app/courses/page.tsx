import type { Metadata } from "next";
import Link from "next/link";
import { courses, capstone } from "@/data/courses";
import { ar } from "@/lib/ar";

export const metadata: Metadata = {
  title: "الكورسات",
  description:
    "سبعة كورسات: التأسيس والجامعي والمهني والبرمجيات والموقع والمكتب الفني والبحث المتقدم والبرامج والأدوات الهندسية — كل كورس بمستوياته ومواضيعه وامتحانه.",
};

export default function CoursesPage() {
  const totalTopics = courses.reduce((a, c) => a + c.topics, 0);
  const seenSeries = new Set<string>();
  const totalUnits = courses.reduce((a, c) => {
    let n = 0;
    for (const s of c.series) {
      if (seenSeries.has(s.n)) continue;
      seenSeries.add(s.n);
      n += s.units;
    }
    return a + n;
  }, 0);
  const spineLevels = (c: (typeof courses)[number]) =>
    c.levels.filter((l) => l.id !== "LIB" && l.id !== "TOOLS").length;
  const spineLevelSum = courses.reduce((a, c) => a + spineLevels(c), 0);
  const allLevels = courses.reduce((a, c) => a + c.levels.length, 0);
  const libTopics = courses.reduce(
    (a, c) => a + c.levels.filter((l) => l.id === "LIB").reduce((b, l) => b + l.topics.length, 0),
    0,
  );
  const axisTopics = courses.reduce(
    (a, c) => a + c.levels.filter((l) => l.id === "TOOLS").reduce((b, l) => b + l.topics.length, 0),
    0,
  );
  const spineTopics = totalTopics - libTopics - axisTopics;

  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow">الكورسات</p>
        <h1 className="section-title mt-1">سبعة كورسات، كل واحد بمستوياته ومواضيعه وامتحانه</h1>
        <p className="mt-3 max-w-3xl text-sm leading-8 text-muted">
          الكورس هنا مسار تعليمي مركّب من اللي عندنا فعلًا: مسار ← مستوياته ← مواضيعه ← دروسه ←
          امتحانه. مفيش اسم كورس مخترع، ومفيش محتوى موعود مكانه فاضي: كل رقم في الصفحة دي محسوب من
          بيانات المنهج والموضوعات وقت البناء.
        </p>
        <p className="mt-2 max-w-3xl text-[12px] leading-7 text-muted">
          المجموع: {ar(allLevels)} مستوى، و{ar(totalTopics)} موضوعًا، و{ar(totalUnits)} وحدة في{" "}
          {ar(courses.length)} كورسات.
        </p>
        <p className="mt-2 max-w-3xl text-[12px] leading-7 text-muted">
          الموضوعات: {ar(spineTopics)} من العمود الفقري، و{ar(libTopics)} فصل مكتبة مكتوب على المنصة،
          و{ar(axisTopics)} موضوع في محور البرامج والأدوات ليهم صفحات لسه مش مبنية ومكتوب ده عليهم في
          كورسهم.
        </p>
      </header>

      <ul className="grid gap-3 md:grid-cols-2">
        {courses.map((c) => (
          <li key={c.id} className="card card-hover overflow-hidden">
            <Link href={`/courses/${c.id}/`} className="block p-5">
              <div className="flex items-start gap-3">
                <span
                  className="num mt-0.5 inline-flex h-9 w-11 shrink-0 items-center justify-center rounded-lg bg-majra-navy font-mono text-[12px] font-bold text-majra-aqua"
                  dir="ltr"
                >
                  {c.code}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-lg font-bold text-ink">{c.ar}</h2>
                  <p className="mt-0.5 font-mono text-[10px] tracking-wide text-muted" dir="ltr">
                    {c.en}
                  </p>
                  <p className="mt-2 text-[12px] leading-7 text-muted">{c.tagline}</p>
                  <p className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
                    <span className="chip">{ar(c.levels.length)} مستوى</span>
                    <span className="chip">{ar(c.topics)} موضوعًا</span>
                    <span className="chip">{ar(c.units)} وحدة</span>
                    <span className="chip">
                      {ar(c.hoursMin)}–{ar(c.hoursMax)} ساعة
                    </span>
                  </p>
                  <p className="mt-3 text-[11px] font-bold text-accent-strong">
                    السعر يُحدَّد · افتح الكورس ←
                  </p>
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <p className="text-[11px] leading-7 text-muted">
        الساعات المكتوبة على كل كورس هي مجموع ساعات سلاسله في المنهج، مش مدة محاضرات: كورس المهني فيه{" "}
        {ar(courses.find((c) => c.id === "professional")!.series.length)} سلسلة تخصصية، فمجموع ساعاتها
        بيطلع كبير. عدد الساعات الفعلي لأي محتوى بيتحسب من الدروس المنشورة، مش من المنهج.
      </p>

      <section className="card p-4 text-[11px] leading-7 text-muted">
        <p className="font-bold text-ink">السعر</p>
        <p className="mt-1">
          السعر يُحدَّد. مفيش رقم سعر مكتوب على أي كورس في المنصة لحد ما يتقرر، والدفع مش مفعّل.
        </p>
        <p className="mt-3 font-bold text-ink">مشروع التخرج</p>
        <p className="mt-1">
          سلسلة «{capstone.ar}» ({capstone.hours}) واقفة فوق السبعة: بتاخد سلسلة أو أكتر من
          التخصصات المرتبطة، و{ar(capstone.units)} وحدة مسجّلة فيها لحد الآن.
        </p>
        <p className="mt-3 font-bold text-ink">حالة المستويات</p>
        <p className="mt-1">
          المستويات السبعة عشر كلها من الهيكل المسجَّل: {ar(spineLevelSum)} منهم موزّعين على الكورسات
          السبعة. وفوقهم مستويين مضافين جوه الكورسات: «فصول المكتبة المكتوبة» في كورس الجامعي، ومستوى
          محور البرامج والأدوات في كورسه — فالمجموع اللي فوق {ar(allLevels)} مستوى. الكورسات اللي مستوياتها صفر ({ar(courses.filter((c) => spineLevels(c) === 0).length)}{" "}
          كورسات) ليها سلاسلها ووحداتها في المنهج، بس مواضيعها وامتحاناتها لسه مش مربوطة في الهيكل —
          وده مكتوب على صفحة كل واحد منهم بالرقم.
        </p>
      </section>
    </div>
  );
}
