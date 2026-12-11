"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ar } from "@/lib/ar";
import { dirSign } from "@/lib/bidi";
import type { UnitCard } from "@/data/cards";

const TYPE_AR: Record<string, string> = {
  concept: "فكرة",
  rule: "قاعدة",
  number: "رقم",
  example: "مثال",
  mistake: "غلط شائع",
  check: "اختبر نفسك",
  advisory: "إرشاد",
};

const KEY = (code: string) => `majra:unit:${code}`;
const TAP_MAX = 10;
const SWIPE_MIN = 56;
const MAX_TILT = 6;

export function UnitCards({ code, cards }: { code: string; cards: UnitCard[] }) {
  const [i, setI] = useState(0);
  const [dir, setDir] = useState<"next" | "prev">("next");
  const [reduced, setReduced] = useState(false);
  const [drag, setDrag] = useState({ dx: 0, tilt: 0, on: false });
  const start = useRef<{ x: number; y: number; t: number } | null>(null);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(KEY(code)) || "0");
      if (Number.isFinite(saved) && saved > 0 && saved < cards.length) setI(saved);
    } catch {
      /* التخزين مش متاح */
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [code, cards.length]);

  const go = useCallback(
    (step: number) => {
      setI((cur) => {
        const next = Math.min(cards.length - 1, Math.max(0, cur + step));
        if (next !== cur) {
          setDir(step > 0 ? "next" : "prev");
          try {
            localStorage.setItem(KEY(code), String(next));
          } catch {
            /* تجاهل */
          }
        }
        return next;
      });
    },
    [cards.length, code]
  );

  const first = useCallback(() => {
    setDir("prev");
    setI(0);
    try {
      localStorage.setItem(KEY(code), "0");
    } catch {
      /* تجاهل */
    }
  }, [code]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowLeft" || e.key === " " || e.key === "PageDown") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowRight" || e.key === "PageUp") {
        e.preventDefault();
        go(-1);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const card = cards[i];
  if (!card) return null;
  const last = i === cards.length - 1;
  const anim = reduced ? "" : dir === "next" ? "cards-slide-next" : "cards-slide-prev";

  function onDown(e: React.PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    start.current = { x: e.clientX, y: e.clientY, t: Date.now() };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  }

  function onMove(e: React.PointerEvent) {
    const s = start.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 16) return;
    if (reduced) return;
    const damped = Math.max(-260, Math.min(260, dx));
    setDrag({ dx: damped, tilt: (damped / 260) * MAX_TILT, on: true });
  }

  function onUp(e: React.PointerEvent) {
    const s = start.current;
    start.current = null;
    setDrag({ dx: 0, tilt: 0, on: false });
    if (!s) return;
    const dx = e.clientX - s.x;
    const dt = Date.now() - s.t;
    if (Math.abs(dx) >= SWIPE_MIN) {
      go(dirSign() * (dx < 0 ? 1 : -1));
      return;
    }
    if (Math.abs(dx) <= TAP_MAX && dt <= 600) go(1);
  }

  return (
    <div className="space-y-3">
      <div
        role="group"
        aria-label="بطاقات الوحدة"
        tabIndex={0}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => {
          start.current = null;
          setDrag({ dx: 0, tilt: 0, on: false });
        }}
        className="card relative min-h-[20rem] touch-pan-y select-none overflow-hidden p-6 outline-none focus-visible:ring-2 focus-visible:ring-accent"
        style={{
          transform: drag.on ? `translateX(${drag.dx}px) rotate(${drag.tilt}deg)` : undefined,
          transition: drag.on || reduced ? "none" : "transform 300ms ease",
        }}
      >
        <div key={card.id} className={`flex min-h-[16rem] flex-col justify-center ${anim}`}>
          <span className="chip w-fit text-[10px] font-bold text-accent-strong">{TYPE_AR[card.type] ?? card.type}</span>
          <h3 className="mt-3 font-display text-[17px] font-extrabold leading-8 text-ink">{card.title}</h3>
          <p className="mt-3 whitespace-pre-wrap text-[14px] leading-9 text-muted">{card.body}</p>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <span className="num text-[11px] font-bold text-muted">
            {ar(i + 1)} من {ar(cards.length)}
          </span>
          <span className="h-1 w-24 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <span
              className="block h-full rounded-full bg-accent"
              style={{ width: `${Math.round(((i + 1) / cards.length) * 100)}%` }}
            />
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => go(-1)} disabled={i === 0} className="btn btn-ghost disabled:opacity-40">
          السابق
        </button>
        <button type="button" onClick={() => go(1)} disabled={last} className="btn-primary disabled:opacity-40">
          التالي
        </button>
        {last ? (
          <button type="button" onClick={first} className="btn btn-ghost">
            رجوع للأول
          </button>
        ) : null}
        <span className="text-[11px] text-muted">اسحب أو اضغط على البطاقة، أو استخدم أسهم الكيبورد.</span>
      </div>
    </div>
  );
}
