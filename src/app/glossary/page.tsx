import { ar } from "@/lib/ar";
import type { Metadata } from "next";
import { glossary, glossaryStats } from "@/data/glossary";

export const metadata: Metadata = {
  title: "المسرد",
  description: "مسرد مَجْرَى ثنائي اللغة: المصطلح الإنجليزي وصيغه العربية، وكل مصطلح مربوط بالموضوعات اللي بيظهر فيها.",
};

export default function GlossaryPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">المسرد</p>
        <h1 className="section-title mt-1">المسرد ثنائي اللغة</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          {ar(glossaryStats.terms)} مصطلحًا، منها {ar(glossaryStats.linked)} مربوط بموضعه في {ar(glossaryStats.topics)} موضوعًا.
        </p>
      </header>
      <ul className="grid gap-2 md:grid-cols-2">
        {glossary.map((term) => (
          <li key={term.en} className="card px-4 py-3">
            <div className="flex flex-wrap items-baseline gap-2">
              <p className="font-mono text-[13px] font-bold text-ink" dir="ltr">{term.en}</p>
              <p className="text-[12px] text-muted">{term.ar.join(" · ")}</p>
            </div>
            {term.topics.length ? (
              <ul className="mt-1.5 flex flex-wrap gap-1">
                {term.topics.slice(0, 3).map((t) => (<li key={t.id} className="chip text-[10px]">{t.ar}</li>))}
                {term.topics.length > 3 ? (<li className="chip text-[10px]">+{term.topics.length - 3}</li>) : null}
              </ul>
            ) : (<p className="mt-1 text-[10px] text-muted">لسه مش مربوط بموضوع</p>)}
          </li>
        ))}
      </ul>
    </div>
  );
}
