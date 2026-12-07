import type { Claim } from "@/lib/types";
import { sources } from "@/data/sources";
import { EVIDENCE_LABEL } from "@/lib/types";
import { SrcChip, StatusBadge } from "@/components/ui/StatusBadge";
import { iso } from "@/lib/bidi";

export function ClaimsTable({ claims }: { claims: Claim[] }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-2 px-4 py-3">
        <h2 className="font-display text-base font-bold text-ink">سجل الادعاءات</h2>
        <p className="text-[11px] text-muted">
          كل سطر معلومة في الدرس له ادعاء ومصدر وحالة. مفيش ادعاء من غير SRC.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-right text-sm" data-mobile="cards">
          <thead>
            <tr className="border-b border-line text-[11px] font-bold text-muted">
              <th className="px-4 py-2 font-bold">المعرّف</th>
              <th className="px-4 py-2 font-bold">الادعاء</th>
              <th className="px-4 py-2 font-bold">المصدر</th>
              <th className="px-4 py-2 font-bold">الموضع والصفحات</th>
              <th className="px-4 py-2 font-bold">الدليل</th>
              <th className="px-4 py-2 font-bold">الحالة</th>
            </tr>
          </thead>
          <tbody>
            {claims.map((claim) => (
              <tr key={claim.id} className="border-b border-line/70 last:border-0">
                <td data-label="المعرّف" className="px-4 py-3 font-mono text-[11px] text-muted" dir="ltr">
                  {claim.id}
                </td>
                <td data-label="الادعاء" className="px-4 py-3 leading-6 text-ink">{iso(claim.text)}</td>
                <td data-label="المصدر" className="px-4 py-3">
                  <SrcChip srcId={claim.srcId} />
                </td>
                <td data-label="الموضع والصفحات" className="px-4 py-3 text-[11px] leading-5 text-muted">
                  {iso(claim.locator)}
                  {claim.pages ? <span className="num"> · ص {claim.pages}</span> : null}
                </td>
                <td data-label="الدليل" className="px-4 py-3 text-[11px] leading-5">
                  {(() => {
                    const src = sources.find((x) => x.srcId === claim.srcId);
                    const ev = src?.evidence;
                    if (claim.assumption || ev === "assumption") {
                      return (
                        <span className="rounded-full border border-warn/50 bg-surface-2 px-2 py-0.5 font-bold text-warn">
                          افتراضي
                        </span>
                      );
                    }
                    return <span className="text-muted">{ev ? EVIDENCE_LABEL[ev] : "غير مذكور"}</span>;
                  })()}
                </td>
                <td data-label="الحالة" className="px-4 py-3">
                  <StatusBadge status={claim.status} withHint />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
