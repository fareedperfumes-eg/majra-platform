import type { Metadata } from "next";
import { references } from "@/lib/references";
import { ar } from "@/lib/ar";

export const metadata: Metadata = {
  title: "المراجع",
  description: "سجل مراجع مَجْرَى: ٤٣٣ مرجعًا بتخصصها ونوعها ولغتها ورخصتها ورابط مصدرها.",
};

export default function ReferencesPage() {
  const items = references();
  const langs = items.reduce<Record<string, number>>((a, r) => {
    const k = r.lang || "—";
    a[k] = (a[k] || 0) + 1;
    return a;
  }, {});
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">المكتبة الهندسية</p>
        <h1 className="section-title mt-1">المراجع</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          {ar(items.length)} مرجعًا مسجّلًا بتخصصه ونوعه ولغته ورخصته ورابط مصدره. الرخصة والحقوق مكتوبة
          زي ما هي في السجل، والتحقق من الحقوق قبل أي إعادة نشر مسؤولية المحرر.
        </p>
        <p className="mt-2 max-w-3xl text-[11px] leading-7 text-warn">
          كل صف معلَّم «غير متحقق»: العنوان والنوع والرخصة والرابط منقولين من سجل المصدر كما هم، ومحدش
          راجع المصدر نفسه ولا صحّة أرقام الصفحات والطبعات. العلامة دي جزء من السجل مش زينة — أي مرجع
          يتراجع فعليًا تتغيّر علامته.
        </p>
        <p className="mt-1 text-[11px] text-muted">
          {Object.entries(langs).map(([k, v]) => `${k}: ${ar(v)}`).join(" · ")}
        </p>
      </header>
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1020px] text-right text-[12px]" data-mobile="cards">
            <thead>
              <tr className="border-b border-line bg-surface-2 text-[11px] font-bold text-muted">
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">العنوان</th>
                <th className="px-3 py-2">التخصص</th>
                <th className="px-3 py-2">النوع</th>
                <th className="px-3 py-2">اللغة</th>
                <th className="px-3 py-2">الرخصة</th>
                <th className="px-3 py-2">المصدر</th>
                <th className="px-3 py-2">التحقق</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r, i) => (
                <tr key={i} className="border-b border-line/70 last:border-0">
                  <td className="num px-3 py-2 font-mono text-[10px] text-muted" data-label="م">{ar(i + 1)}</td>
                  <td className="px-3 py-2" data-label="العنوان">
                    <p className="font-semibold text-ink">{r.t}</p>
                    {r.au ? <p className="text-[10px] text-muted">{r.au}</p> : null}
                  </td>
                  <td className="px-3 py-2 text-muted" data-label="التخصص">{r.sp ?? "—"}</td>
                  <td className="px-3 py-2 text-muted" data-label="النوع">{r.ty ?? "—"}</td>
                  <td className="px-3 py-2 text-muted" data-label="اللغة">{r.lang ?? "—"}</td>
                  <td className="px-3 py-2 text-muted" data-label="الرخصة">{r.lic ?? "—"}</td>
                  <td className="px-3 py-2" data-label="المصدر">
                    {r.src ? (
                      <a
                        href={r.src}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-accent-strong hover:underline"
                        dir="ltr"
                      >
                        {r.host ?? "link"}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-3 py-2" data-label="التحقق">
                    <span className="whitespace-nowrap rounded border border-majra-gold/50 px-1.5 py-0.5 text-[10px] font-bold text-muted">
                      غير متحقق
                    </span>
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
