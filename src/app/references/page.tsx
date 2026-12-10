import type { Metadata } from "next";
import { ownReferences } from "@/lib/references";
import { ar } from "@/lib/ar";

export const metadata: Metadata = {
  title: "المصادر",
  description: "مواد مَجْرَى: كل مادة بعنوانها وتخصصها ونوعها وعدد أجزائها.",
};

const TYPE_LABEL: Record<string, string> = {
  book: "كتاب",
  drawing: "لوحة ورسومات",
  course: "كورس",
  video: "فيديو",
  report: "تقرير",
  standard: "دليل",
  paper: "بحث",
  data: "بيانات",
};

export default function ReferencesPage() {
  const items = ownReferences();
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">المكتبة الهندسية</p>
        <h1 className="section-title mt-1">المصادر</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          <span data-count="references">{ar(items.length)}</span> مادة من مواد المنصة، مرتبة بتخصصها: كتاب، لوحة، كورس، فيديو، أو تقرير.
          كل مادة بموضوعها، وبتفتح من مكانها في الموضوع اللي بتخدمه.
        </p>
      </header>
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-right text-[12px]" data-mobile="cards">
            <thead>
              <tr className="border-b border-line bg-surface-2 text-[11px] font-bold text-muted">
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">العنوان</th>
                <th className="px-3 py-2">التخصص</th>
                <th className="px-3 py-2">النوع</th>
                <th className="px-3 py-2">الأجزاء</th>
                <th className="px-3 py-2">الحجم</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r, i) => (
                <tr key={i} className="border-b border-line/70 last:border-0">
                  <td className="num px-3 py-2 font-mono text-[10px] text-muted" data-label="م">
                    {ar(i + 1)}
                  </td>
                  <td className="px-3 py-2" data-label="العنوان">
                    <p className="font-semibold text-ink">{r.t}</p>
                    {r.au ? <p className="text-[10px] text-muted">{r.au}</p> : null}
                  </td>
                  <td className="px-3 py-2 text-muted" data-label="التخصص">
                    {r.sp ?? "—"}
                  </td>
                  <td className="px-3 py-2 text-muted" data-label="النوع">
                    {TYPE_LABEL[r.ty ?? ""] ?? r.ty ?? "—"}
                  </td>
                  <td className="num px-3 py-2 text-muted" data-label="الأجزاء">
                    {r.parts ? ar(r.parts) : "—"}
                  </td>
                  <td className="num px-3 py-2 text-muted" data-label="الحجم">
                    {r.mb ? `${ar(r.mb)} م.ب` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
