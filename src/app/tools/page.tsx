import type { Metadata } from "next";
import Link from "next/link";
import { extraLegacy, tools } from "@/data/tools";
import { legacyViews } from "@/data/legacyViews";
import { ar } from "@/lib/ar";

export const metadata: Metadata = {
  title: "أدوات المنصة",
  description: "أدوات المنصة القديمة بمحركها كما هو كما هو: لوحة الطالب، الاستوديو، المعلم، الإدارة، التحليلات، البطاقات، بنك الأسئلة، الامتحانات، البحث.",
};

export default function ToolsPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">الأدوات</p>
        <h1 className="section-title mt-1">{ar(tools.length)} أداة، بمحركها القديم كما هو</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          كل أداة بتفتح جوه المنصة بمحركها الأصلي: حالتها وحساباتها وتخزينها في المتصفح زي ما كانت.
          المحتوى المحلي (تقدّمك، ملاحظاتك، بطاقاتك) محفوظ في متصفحك أنت، مش على سيرفر.
        </p>
        <p className="mt-2 max-w-3xl rounded-md border border-dashed px-3 py-2 text-[12px] leading-7 text-muted">
          بيانات الأسئلة جوّه الأدوات دي من النسخة القديمة للمنصة، ومش متزامنة مع الموسوعة اللي بتقراها فوق. الأداة شغالة على بياناتها الأصلية زي ما كانت.
        </p>
      </header>

      <ul className="grid gap-2 md:grid-cols-2">
        {tools.map((tool) => (
          <li key={tool.slug} className="card card-hover px-4 py-3">
            <Link href={tool.newPath ?? `/tools/${tool.slug}/`} className="font-display text-[14px] font-bold text-ink hover:text-accent-strong">
              {tool.title}
            </Link>
            {tool.newPath ? <span className="chip ms-2 text-[10px] text-accent-strong">الصفحة الجديدة</span> : null}
            <p className="mt-1 text-[11px] leading-6 text-muted">{tool.blurb}</p>
          </li>
        ))}
      </ul>

      <section className="card p-4">
        <h2 className="font-display text-[14px] font-bold text-ink">صفحات بتقرأ معرّفًا من الرابط</h2>
        <p className="mt-1 text-[11px] leading-6 text-muted">
          الصفحات دي بتفتح فاضية لو دخلت عليها من غير معرّف. من هنا بتفتح بالمعرّف الصح:
          {" "}{ar(legacyViews.reduce((n, v) => n + v.count, 0))} معرّفًا متحقَّقًا من بيانات النسخة القديمة نفسها.
        </p>
        <ul className="mt-2 grid gap-2 md:grid-cols-2">
          {legacyViews.map((view) => (
            <li key={view.kind}>
              <Link
                href={`/tools/view/${view.kind}/`}
                className="flex items-baseline justify-between gap-2 rounded-md border border-line px-3 py-2 transition-colors hover:border-line-strong hover:text-accent-strong"
              >
                <span className="text-[12px] font-bold text-ink">{view.label}</span>
                <span className="font-mono text-[10px] text-muted" dir="ltr">{view.count} · ?{view.param}=</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="card p-4">
        <h2 className="font-display text-[14px] font-bold text-ink">صفحات قديمة أخرى تعمل</h2>
        <p className="mt-1 text-[11px] text-muted">صفحات من النسخة القديمة بتفتح زي ما هي، بلا معرّف في الرابط.</p>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {extraLegacy.map((item) => (
            <li key={item.file}>
              <a href={`/legacy/${item.file}`} className="chip hover:border-line-strong hover:text-accent-strong">
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
