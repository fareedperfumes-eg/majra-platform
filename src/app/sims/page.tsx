import type { Metadata } from "next";
import Link from "next/link";
import { sims } from "@/data/sims";
import { ar } from "@/lib/ar";

export const metadata: Metadata = {
  title: "المحاكيات التفاعلية",
  description: `${ar(sims.length)} محاكاة هيدروليكية، كل واحدة صفحة مستقلة تحسب أمامك من المعادلة المعروضة عليها.`,
};

export default function SimsPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">المختبر · المحاكيات</p>
        <h1 className="section-title mt-1">{ar(sims.length)} محاكاة، كل واحدة تحسب أمامك</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          كل محاكاة صفحة مستقلة: تحرّك مدخلًا، فيتغيّر الرسم والأرقام من المعادلة المكتوبة على الصفحة نفسها.
          المحاكيات منقولة من النسخة القديمة بمحركها كما هو، مش معاد بناؤها.
        </p>
      </header>
      <ul className="grid gap-2 md:grid-cols-2">
        {sims.map((sim) => (
          <li key={sim.slug} className="card card-hover px-4 py-3">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-[10px] text-muted" dir="ltr">{sim.n}</span>
              <Link href={`/sims/${sim.slug}/`} className="font-display text-[14px] font-bold leading-7 text-ink hover:text-accent-strong">
                {sim.title}
              </Link>
            </div>
            <p className="mt-1 text-[11px] leading-6 text-muted">{sim.blurb}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
