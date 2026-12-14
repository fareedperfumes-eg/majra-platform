import type { Metadata } from "next";
import Link from "next/link";
import { libraryCards } from "@/data/library-cards";
import { sources } from "@/data/sources";
import { iso } from "@/lib/bidi";
import { ar } from "@/lib/ar";

export const metadata: Metadata = {
  title: "بطاقات المصادر الهندسية",
  description:
    "بطاقات مقتبسة من وثائق مفهرسة: كل بطاقة باقتباسها الحرفي ورقم صفحتها المطبوعة وحالة رقمها.",
};

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

const NUMBER_LABEL: Record<string, string> = {
  verified: "الرقم مكتوب في الصفحة",
  derived: "الرقم محسوب",
  none: "بلا رقم",
};

const sourceTitle = new Map(sources.map((s) => [s.srcId, s.title]));

const groups = (() => {
  const byCode = new Map<string, typeof libraryCards>();
  for (const c of libraryCards) {
    const list = byCode.get(c.code) ?? [];
    list.push(c);
    byCode.set(c.code, list);
  }
  return [...byCode.entries()].sort((a, b) => a[0].localeCompare(b[0], "en"));
})();

export default function LibraryCardsPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-bold text-ink">بطاقات المصادر الهندسية</h1>
      <p className="mt-2 text-[13px] leading-7 text-muted">
        {ar(libraryCards.length)} بطاقة مقتبسة من وثائق مفهرسة، في {ar(groups.length)} مصدر. كل بطاقة
        معاها اقتباسها الحرفي من الصفحة المطبوعة، ورقم الصفحة، وحالة رقمها: مكتوب في الصفحة، أو محسوب،
        أو بلا رقم.
      </p>
      <p className="mt-2 text-[12px] text-muted">
        <Link href={`${BASE}/library/`} className="hover:underline">
          ← رجوع لفهرس المكتبة
        </Link>
      </p>

      {groups.map(([code, cards]) => (
        <section key={code} className="mt-10">
          <h2 className="text-lg font-bold text-ink">
            كود {iso(code)}
            {sourceTitle.get(cards[0].srcId) ? (
              <span className="mr-2 text-[13px] font-normal text-muted">
                — {sourceTitle.get(cards[0].srcId)}
              </span>
            ) : null}
          </h2>
          <p className="mt-1 text-[12px] text-muted">{ar(cards.length)} بطاقة</p>

          <ol className="mt-4 space-y-4">
            {cards.map((c) => (
              <li key={c.id} className="rounded-lg border border-line bg-surface px-4 py-3">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                  <span className="font-mono">{c.id}</span>
                  <span>·</span>
                  <span>{c.srcId}</span>
                  {c.pages ? (
                    <>
                      <span>·</span>
                      <span>صفحة مطبوعة {iso(c.pages)}</span>
                    </>
                  ) : null}
                  {c.numberStatus ? (
                    <>
                      <span>·</span>
                      <span>{NUMBER_LABEL[c.numberStatus] ?? c.numberStatus}</span>
                    </>
                  ) : null}
                </div>

                <p className="mt-2 text-[14px] leading-7 text-ink">{c.text}</p>

                {c.quote ? (
                  <details
                    className="mt-2 rounded-lg border border-line bg-surface px-3 py-2 text-[12px] leading-6 text-muted"
                    data-original-quote="1"
                  >
                    <summary className="cursor-pointer font-bold text-ink">
                      الاقتباس الأصلي من المصدر
                    </summary>
                    <p className="mt-2 whitespace-pre-line border-r-2 border-amber-300 pr-2 text-[13px] leading-7 text-ink">
                      {iso(c.quote)}
                    </p>
                  </details>
                ) : null}

                {c.supersededBy ? (
                  <p className="mt-2 text-[12px] text-muted">
                    النسخة دي مُلغاة — الأحدث: {iso(c.supersededBy)}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </main>
  );
}
