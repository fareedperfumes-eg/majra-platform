import type { Metadata } from "next";
import Link from "next/link";
import CardsClient from "@/components/cards/CardsClient";
import countsRaw from "@/data/cards-counts.json";
import { ar } from "@/lib/ar";

const counts = countsRaw as unknown as { count: number; counts: Record<string, number>; topics: number };
const sum = Object.entries(counts.counts)
  .filter(([k]) => k !== "skipped")
  .reduce((a, [, n]) => a + n, 0);
if (sum !== counts.count) throw new Error(`أعداد البطاقات ${sum} لا تساوي الإجمالي ${counts.count}`);

export const metadata: Metadata = {
  title: "الكروت",
  description: "بطاقات مراجعة: أسئلة بنك الأسئلة والمصطلحات والمعادلات والخرائط، بظهرها.",
};

export default function CardsPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">المراجعة</p>
        <h1 className="section-title mt-1">الكروت</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          {ar(counts.count)} بطاقة على {ar(counts.topics)} موضوعًا: {ar(counts.counts.bank ?? 0)} سؤالًا
          من بنك الأسئلة، و{ar(counts.counts.formula ?? 0)} معادلة، و{ar(counts.counts.map ?? 0)} عقدة
          خريطة، و{ar(counts.counts.terms ?? 0)} مصطلحًا. قدامك السؤال، ووراه الإجابة — بتقلب، بتتنقل،
          وبتختار الموضوع أو نوع البطاقة.
        </p>
        <p className="mt-1 text-[11px] text-muted">
          الأعداد دي محسوبة من ملف البطاقات نفسه وقت البناء (ومجموعها {ar(sum)} = الإجمالي)، مش مكتوبة
          في القالب.
        </p>
      </header>
      <CardsClient />
      <p className="text-[11px] leading-6 text-muted">
        نفس الأسئلة بنصوصها الكاملة في{" "}
        <Link href="/bank/" className="font-bold text-accent-strong hover:underline">
          بنك الأسئلة
        </Link>
        . البطاقة اختصار للمراجعة، والبنك مرجعها.
      </p>
      <div className="card p-3 text-[11px] leading-7 text-muted">
        <p className="font-bold text-ink">سجل المصدر</p>
        <ul className="mt-1 space-y-0.5">
          <li>
            البيانات: <code dir="ltr">public/data/cards.json</code> — منقولة من{" "}
            <code dir="ltr">rafid/data/flash-cards.js</code> (built 2026-12-06)
          </li>
          <li>
            البناء: <code dir="ltr">node scripts/build-shelf-cards.mjs</code>
          </li>
        </ul>
      </div>
    </div>
  );
}
