"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ar } from "@/lib/ar";

/**
 * مراجعة بالتكرار المتباعد — كل بطاقة أصلها بطاقة موسوعة بدليلها ومرجع صفحتها،
 * والجدولة تتخزن على الجهاز زي بقية أسطح الوضع المحلي.
 *
 * الجدولة مبسّطة ومعلنة: تلات اختيارات (تاني · صعب · سهل) وفاصل زمني بيكبر
 * بقاعدة ثابتة (١ · ٣ · ٧ · ١٦ · ٣٥ · ٧٥ يوم)، وأي «تاني» بيرجّع البطاقة للدور
 * من أول. مفيش خوارزمية مخفية ولا رقم سحري.
 */
type Item = {
  id: string;
  vol: string;
  chapter: string;
  type: string;
  front: string;
  back: string;
  evidence_kind: "quote" | "visual";
  evidence: string;
  source_ref: string;
  href: string;
};

type State = { box: number; due: number; seen: number };
const KEY = "majra-review-v1";
const STEPS = [1, 3, 7, 16, 35, 75];
const DAY = 86400000;

function load(): Record<string, State> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}
function save(s: Record<string, State>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* الوضع المحلي: لو التخزين مش متاح، الجلسة تكمل بلا حفظ */
  }
}

export default function ReviewRunner({ items }: { items: Item[] }) {
  const [store, setStore] = useState<Record<string, State>>({});
  const [ready, setReady] = useState(false);
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(0);

  useEffect(() => {
    setStore(load());
    setReady(true);
  }, []);

  const now = Date.now();
  const queue = useMemo(() => {
    if (!ready) return [] as Item[];
    return items
      .filter((it) => {
        const st = store[it.id];
        return !st || st.due <= now;
      })
      .slice(0, 40);
  }, [items, store, ready, now]);

  const bump = useCallback(
    (id: string, how: "again" | "hard" | "easy") => {
      setStore((prev) => {
        const cur = prev[id] || { box: 0, due: 0, seen: 0 };
        const next: State =
          how === "again"
            ? { box: 0, due: Date.now() + STEPS[0] * DAY * 0.25, seen: cur.seen + 1 }
            : {
                box: Math.min(STEPS.length - 1, cur.box + (how === "easy" ? 1 : 0.5)),
                due: Date.now() + STEPS[Math.min(STEPS.length - 1, Math.floor(cur.box + (how === "easy" ? 1 : 0)))] * DAY,
                seen: cur.seen + 1,
              };
        const merged = { ...prev, [id]: next };
        save(merged);
        return merged;
      });
      setOpen(false);
      setDone((d) => d + 1);
      setI((x) => x + 1);
    },
    [],
  );

  if (!ready) return <p className="text-[12px] text-muted">بيقرا جدول مراجعتك من الجهاز…</p>;

  const total = items.length;
  const scheduled = Object.keys(store).length;

  if (!queue.length) {
    return (
      <div className="card p-5">
        <p className="font-display text-[15px] font-bold text-ink">
          {scheduled ? "مفيش بطاقة مستحقة النهاردة" : "الطابور فاضي"}
        </p>
        <p className="mt-2 text-[12px] leading-8 text-muted">
          البطاقات المستحقة بتظهر هنا لوحدها. راجعت <span className="num font-bold text-ink">{ar(done)}</span> بطاقة
          في الجلسة دي، وعندك <span className="num font-bold text-ink">{ar(scheduled)}</span> بطاقة مضمومة للجدول
          على الجهاز من أصل <span className="num font-bold text-ink">{ar(total)}</span> بطاقة مراجعة.
        </p>
        <button
          type="button"
          className="btn mt-3"
          onClick={() => {
            const cleared = { ...store };
            for (const k of Object.keys(cleared)) cleared[k] = { ...cleared[k], due: Date.now() };
            save(cleared);
            setStore(cleared);
            setI(0);
          }}
        >
          راجع كل اللي في الجدول دلوقتي
        </button>
      </div>
    );
  }

  const it = queue[i % queue.length];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted">
        <span>
          مستحق: <span className="num font-bold text-ink">{ar(queue.length)}</span>
        </span>
        <span>
          راجعت في الجلسة: <span className="num font-bold text-ink">{ar(done)}</span>
        </span>
        <span>
          في الجدول: <span className="num font-bold text-ink">{ar(scheduled)}</span> من{" "}
          <span className="num font-bold text-ink">{ar(total)}</span>
        </span>
      </div>

      <article className="card p-5">
        <p className="text-[10px] uppercase tracking-wide text-muted" dir="ltr">
          {it.id} · {it.vol}/{it.chapter} · {it.type}
        </p>
        <h2 className="mt-2 font-display text-lg font-bold leading-snug text-ink">{it.front}</h2>

        {open ? (
          <>
            <p className="mt-3 text-[13px] leading-8 text-ink">{it.back}</p>
            <blockquote className="mt-3 border-s-2 border-line ps-3 text-[12px] leading-7 text-muted">
              <span className="font-bold text-ink">
                {it.evidence_kind === "quote" ? "الاقتباس" : "المراجعة البصرية"}:
              </span>{" "}
              {it.evidence}
              <br />
              <span className="text-[11px]">{it.source_ref}</span>
            </blockquote>
            <a
              href={it.href}
              className="mt-2 inline-block text-[11px] font-bold text-accent-strong hover:underline"
            >
              أصل البطاقة في الموسوعة ←
            </a>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn" onClick={() => bump(it.id, "again")}>
                تاني (بعد {ar(6)} ساعات)
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => bump(it.id, "hard")}>
                صعب
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => bump(it.id, "easy")}>
                سهل
              </button>
            </div>
          </>
        ) : (
          <button type="button" className="btn mt-4" onClick={() => setOpen(true)}>
            اظهر الإجابة والدليل
          </button>
        )}
      </article>

      <p className="text-[11px] leading-7 text-muted">
        الجدولة معلنة: «تاني» بترجّع البطاقة لبعد {ar(6)} ساعات، و«صعب» بتقدّم نص خانة، و«سهل» خانة كاملة،
        والفاصل بيكبر {STEPS.map((d) => ar(d)).join(" · ")} يوم. مفيش بطاقة بتدخل المراجعة من غير اقتباس أو
        مراجعة بصرية ومرجع صفحة.
      </p>
    </div>
  );
}
