import type { Metadata } from "next";
import Link from "next/link";
import { iso } from "@/lib/bidi";
import index from "@/data/topics-index.json";
import { ar } from "@/lib/ar";

export const metadata: Metadata = {
  title: "الموضوعات",
  description: "موضوعات مَجْرَى: لكل موضوع نصه وهدفه وخريطته وأسئلته، ومعظمه منقول من فهرس المنهج، وفيه فصول مكتوبة على المنصة ومعلّمة بذلك.",
};

const AR = "٠١٢٣٤٥٦٧٨٩";
const arNum = (n: number) => String(n).split("").map((c) => (/[0-9]/.test(c) ? AR[Number(c)] : c)).join("");

type Row = { id: string; track: string; ar: string; en: string; summary: string; levels: number; questions: number };

export default function TopicsPage() {
  const rows = index as Row[];
  const tracks = [...new Set(rows.map((r) => r.track))].filter(Boolean);
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">الموضوعات</p>
        <h1 className="section-title mt-1">{arNum(rows.length)} موضوعًا، كل واحد بصفحته</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          كل موضوع فيه هدفه، وشرحه، ووحداته، وأسئلته. المحتوى منقول من فهرس المنهج كما هو، والفصول المكتوبة على المنصة معلّمة على صفحتها بإنها بلا مصدر مكتبي.
        </p>
      </header>
      <div className="flex flex-wrap gap-1.5">
        {tracks.map((t) => (<span key={t} className="chip font-mono text-[10px]" dir="ltr">{t}</span>))}
      </div>
      <ul className="grid gap-2 md:grid-cols-2">
        {rows.map((r) => (
          <li key={r.id} className="card px-4 py-3">
            <Link href={`/topic/${r.id}/`} className="font-display text-[14px] font-bold text-ink hover:text-accent-strong">
              {r.ar}
            </Link>
            <p className="mt-0.5 text-[11px] text-muted">
              <span className="font-mono" dir="ltr">{r.track}</span> · {ar(r.levels)} مستويات · {ar(r.questions)} سؤالًا
            </p>
            {r.summary ? <p className="mt-1 line-clamp-2 text-[11px] leading-6 text-muted">{iso(r.summary)}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
