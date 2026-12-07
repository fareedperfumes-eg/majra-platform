import type { Metadata } from "next";
import Link from "next/link";
import topics from "@/data/topics-index.json";
import specialties from "@/data/specialties.json";
import { ar } from "@/lib/ar";

export const metadata: Metadata = {
  title: "المشروعات والحالات",
  description: "كل فصل ينتهي بقرار مكتوب بأدوار محددة: من يقرر، وما يُسجَّل، وما يُرفض.",
};

type Topic = { id: string; track: string; ar: string; en: string; levels: number; questions: number };

export default function ProjectsPage() {
  const names = new Map(specialties.map((s) => [s.id, s.ar]));
  const withCase = (topics as Topic[]).filter((t) => t.levels >= 3);
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">المشروعات والحالات</p>
        <h1 className="section-title mt-1">كل فصل ينتهي بقرار</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          المستوى الثالث في كل موضوع هو حالة قرار: معطيات، وأدوار مسمّاة (من يقرر، وما يُسجَّل، وما
          يُرفض)، ومذكرة مطلوبة. ده الجزء الهندسي الحقيقي — مش تمرين حساب.
        </p>
        <p className="mt-1 text-[11px] text-muted">
          {ar(withCase.length)} موضوعًا فيها مستوى قرار من {ar((topics as Topic[]).length)}.
        </p>
      </header>

      <div className="card overflow-hidden">
        <div className="border-b border-line bg-surface-2 px-4 py-3">
          <h2 className="font-display text-lg font-bold text-ink">الحالات</h2>
          <p className="text-[11px] text-muted">الرابط بيوديك على مستوى القرار جوه الموضوع.</p>
        </div>
        <ul className="divide-y divide-line/70">
          {withCase.map((t, n) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="num w-8 shrink-0 font-mono text-[11px] text-muted">{ar(n + 1)}</span>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/topic/${t.id}/#level-3`}
                  className="text-[13px] font-bold text-ink hover:text-accent-strong"
                >
                  {t.ar}
                </Link>
                <p className="mt-0.5 text-[11px] text-muted">حالة قرار وأدوار ومذكرة مطلوبة</p>
              </div>
              <span className="chip shrink-0">{names.get(t.track) ?? t.track}</span>
              <span className="num shrink-0 text-[11px] text-muted">مستوى ٣</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-[11px] leading-6 text-muted">
        الحالة موجودة بنصها داخل صفحة الموضوع (المستوى الثالث). مفيش حالة مكتوبة هنا لوحدها، ومفيش
        حالة متكررة: كل سطر بيوصلك لنصه الأصلي.
      </p>
    </div>
  );
}
