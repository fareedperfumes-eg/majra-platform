import type { Metadata } from "next";
import Link from "next/link";
import topics from "@/data/topics-index.json";
import specialties from "@/data/specialties.json";
import { ar } from "@/lib/ar";
import { readTopic, stripTags } from "@/lib/topics";

export const metadata: Metadata = {
  title: "المشروعات والحالات",
  description: "كل فصل ينتهي بقرار مكتوب بأدوار محددة: من يقرر، وما يُسجَّل، وما يُرفض.",
};

type Topic = { id: string; track: string; ar: string; en: string; levels: number; questions: number };

export default function ProjectsPage() {
  const names = new Map(specialties.map((s) => [s.id, s.ar]));
  const rows = (topics as Topic[])
    .filter((t) => t.levels >= 3)
    .map((t) => {
      const full = readTopic(t.id);
      const lv = (full?.levels ?? []).find((l) => l.n === 3) ?? (full?.levels ?? [])[2];
      const goal = stripTags(lv?.goal?.ar ?? "").replace(/\s+/g, " ").trim();
      const intro = stripTags(lv?.lesson?.intro?.ar ?? "").replace(/\s+/g, " ").trim();
      return { ...t, trackAr: names.get(t.track) ?? t.track, caseText: (goal || intro).slice(0, 260) };
    })
    .sort((a, b) => a.trackAr.localeCompare(b.trackAr, "ar") || a.ar.localeCompare(b.ar, "ar"));

  // نص المستوى الثالث متكرر حرفيًا في معظم الموضوعات (زي المصدر)، فبنعرضه بس لما
  // يكون مميز للموضوع؛ غير كده بنعرض ملخص الموضوع نفسه — مفيش نص مخترع في الحالتين.
  const freq = new Map<string, number>();
  for (const r of rows) freq.set(r.caseText, (freq.get(r.caseText) ?? 0) + 1);
  for (const r of rows) {
    // نص المستوى الثالث متكرر حرفيًا في كتير من الموضوعات (زي المصدر). بدل ما نطبع
    // نفس الجملة عشرات المرات، السطر بيسمّي الموضوع — ومفيش نص مخترع في الحالتين.
    if ((freq.get(r.caseText) ?? 0) > 1) r.caseText = `المستوى الثالث في هذا الموضوع: ${r.ar}`;
  }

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
          {ar(rows.length)} حالة قرار من {ar((topics as Topic[]).length)} موضوعًا. كل سطر بيعرض وصف
          الحالة، والرابط بيوديك على مستواها في الموضوع.
        </p>
      </header>

      <div className="card overflow-hidden">
        <div className="border-b border-line bg-surface-2 px-4 py-3">
          <h2 className="font-display text-lg font-bold text-ink">الحالات</h2>
          <p className="text-[11px] text-muted">الرابط بيوديك على مستوى القرار جوه الموضوع.</p>
        </div>
        <ul className="divide-y divide-line/70">
          {rows.map((t, n) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="num w-8 shrink-0 font-mono text-[11px] text-muted">{ar(n + 1)}</span>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/topic/${t.id}/#level-3`}
                  className="text-[13px] font-bold text-ink hover:text-accent-strong"
                >
                  {t.ar}
                </Link>
                <p className="mt-0.5 text-[11px] leading-6 text-muted">{t.caseText}</p>
              </div>
              <span className="chip shrink-0">{t.trackAr}</span>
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
