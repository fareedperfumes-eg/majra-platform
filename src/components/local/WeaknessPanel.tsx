"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LocalBanner } from "./LocalBanner";
import { examHistory, weakness } from "@/lib/local";
import { formatDateTimeAr } from "@/lib/format";

import { MIN_TOPIC_QUESTIONS } from "@/lib/quiz";
import { ar } from "@/lib/ar";
const MIN = MIN_TOPIC_QUESTIONS;

export function WeaknessPanel() {
  const [data, setData] = useState<ReturnType<typeof weakness> | null>(null);
  const [rounds, setRounds] = useState<ReturnType<typeof examHistory>>([]);

  useEffect(() => {
    setData(weakness(MIN));
    setRounds(examHistory().slice(0, 8));
  }, []);

  if (!data) return <p className="text-[12px] text-muted">…</p>;

  if (!data.rounds) {
    return (
      <div className="space-y-4">
        <LocalBanner what="التحليل ده محسوب من نتائج الامتحانات المحفوظة على الجهاز." />
        <div className="card p-4">
          <p className="text-[13px] font-bold text-ink">مفيش نتائج لسه</p>
          <p className="mt-1 text-[12px] leading-7 text-muted">
            حل جولة امتحان واحدة على الأقل، والتحليل هيتحسب من إجاباتك: كل سؤال مربوط بموضوعه،
            والنتيجة بتتجمع على مستوى الموضوع. مفيش تقدير من غير أسئلة.
          </p>
          <Link href="/exam/" className="btn-primary mt-3 inline-block">
            ابدأ امتحان
          </Link>
        </div>
      </div>
    );
  }

  const pct = data.answered ? Math.round((data.correct / data.answered) * 100) : 0;

  return (
    <div className="space-y-4">
      <LocalBanner what="التحليل ده محسوب من نتائج الامتحانات المحفوظة على الجهاز." />

      <div className="grid gap-3 md:grid-cols-3">
        <div className="card p-4">
          <p className="text-[11px] text-muted">جولات محفوظة</p>
          <p className="num font-display text-2xl font-bold text-ink">{data.rounds}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] text-muted">أسئلة متجاوب عليها</p>
          <p className="num font-display text-2xl font-bold text-ink">{data.answered}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] text-muted">الإصابة الكلية</p>
          <p className="num font-display text-2xl font-bold text-ink">{pct}%</p>
        </div>
      </div>

      <section className="card p-4">
        <p className="text-[12px] font-bold text-ink">المواضيع مرتبة من الأضعف</p>
        <p className="mt-1 text-[11px] leading-6 text-muted">
          الموضوع محتاج {ar(MIN)} أسئلة على الأقل عشان يتحسب ضعيف أو قوي. الأقل من كده مكتوب عليه «محتاج
          أسئلة أكتر» بدل ما نخمّن.
        </p>
        <ul className="mt-3 space-y-2">
          {data.stats.map((s) => (
            <li key={s.t} className="rounded-md border border-line p-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/topic/${s.t}/`} className="text-[12px] font-bold text-ink hover:text-accent-strong">
                  {s.tt}
                </Link>
                <span className="text-[11px] text-muted">
                  <span className="num font-bold text-ink">{s.correct}</span>/<span className="num">{s.total}</span> ·{" "}
                  <span className="num">{s.pct}%</span> · {s.verdict}
                </span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                <span
                  className="block h-full bg-accent"
                  style={{ width: `${s.pct}%` }}
                  aria-hidden="true"
                />
              </div>
            </li>
          ))}
        </ul>
      </section>

      {data.stats.length > 0 && data.stats.every((s) => s.total < MIN) ? (
        <p className="rounded-md border border-accent/40 bg-accent-soft px-3 py-2 text-[11px] leading-6 text-ink">
          <span className="font-bold">اقرأ الرقم ده صح:</span> الإصابة {ar(pct)}% جاية من جولة واحدة، وكل
          موضوع فيها عليه سؤال واحد. الأسئلة دي مش كفاية تحكم على مستواك في أي موضوع، عشان كده كل
          موضوع مكتوب عليه «محتاج أسئلة أكتر» مش «ضعيف». حل جولتين تلاتة زيادة والتحليل يبقى له معنى.
        </p>
      ) : null}

      <section className="card p-4">
        <p className="text-[12px] font-bold text-ink">آخر الجولات</p>
        <ul className="mt-2 space-y-1 text-[11px] text-muted">
          {rounds.map((r) => (
            <li key={r.ts} className="flex flex-wrap justify-between gap-2">
              <span className="num">{formatDateTimeAr(r.ts)}</span>
              <span>
                <span className="num font-bold text-ink">{r.correct}</span>/<span className="num">{r.total}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
