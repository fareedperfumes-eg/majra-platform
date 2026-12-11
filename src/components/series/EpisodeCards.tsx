"use client";

import { richText } from "@/components/series/RichText";
import { ar } from "@/lib/ar";
import { dirSign } from "@/lib/bidi";
import { formatClock } from "@/lib/format";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

type Block =
  | { t: "h"; ar: string }
  | { t: "p"; ar: string }
  | { t: "ul"; items: string[] }
  | { t: "formula"; lines: string[]; note: string }
  | { t: "callout"; kind: string; title: string; ar: string };

type CardItem = { head?: string; body: Block };

type Props = {
  id: string;
  n: number;
  title: string;
  idea: string;
  durationS: number;
  seriesTitle: string;
  blocks: Block[];
};

const KEY = (id: string) => `majra:cards:${id}`;
const FONT_KEY = "majra:cards:font";
const TAP_MAX = 10;
const SWIPE_MIN = 56;
const MAX_TILT = 6;

export function EpisodeCards({ id, n, title, idea, durationS, seriesTitle, blocks }: Props) {
  const cards = useMemo<CardItem[]>(() => {
    const list: Block[] = blocks.length ? blocks : [{ t: "p", ar: idea }];
    const out: CardItem[] = [];
    const pushBody = (b: Block, head?: string) => {
      if (b.t === "ul") {
        for (const item of b.items) out.push({ head, body: { t: "p", ar: item } });
        return;
      }
      out.push({ head, body: b });
    };
    for (let k = 0; k < list.length; k++) {
      const b = list[k];
      if (b.t === "h") {
        const next = list[k + 1];
        if (next && next.t !== "h") {
          pushBody(next, b.ar);
          k++;
        }
        continue;
      }
      pushBody(b);
    }
    return out.length ? out : [{ body: { t: "p", ar: idea } }];
  }, [blocks, idea]);
  const [i, setI] = useState(0);
  const [dir, setDir] = useState<"next" | "prev">("next");
  const [font, setFont] = useState(1);
  const [reduced, setReduced] = useState(false);
  const [drag, setDrag] = useState<{ dx: number; tilt: number; on: boolean }>({ dx: 0, tilt: 0, on: false });
  const start = useRef<{ x: number; y: number; t: number } | null>(null);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(KEY(id)) || "0");
      if (Number.isFinite(saved) && saved > 0 && saved < cards.length) setI(saved);
      const f = Number(localStorage.getItem(FONT_KEY) || "1");
      if (f >= 0.9 && f <= 1.6) setFont(f);
    } catch {
      /* التخزين مش متاح */
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [id, cards.length]);

  const go = useCallback(
    (step: number) => {
      setI((cur) => {
        const next = Math.min(cards.length - 1, Math.max(0, cur + step));
        if (next !== cur) {
          setDir(step > 0 ? "next" : "prev");
          try {
            localStorage.setItem(KEY(id), String(next));
          } catch {
            /* تجاهل */
          }
        }
        return next;
      });
    },
    [cards.length, id]
  );

  const first = useCallback(() => {
    setDir("prev");
    setI(0);
    try {
      localStorage.setItem(KEY(id), "0");
    } catch {
      /* تجاهل */
    }
  }, [id]);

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

  function setSize(next: number) {
    const v = Math.min(1.6, Math.max(0.9, Math.round(next * 10) / 10));
    setFont(v);
    try {
      localStorage.setItem(FONT_KEY, String(v));
    } catch {
      /* تجاهل */
    }
  }

  const card = cards[i];
  const last = i === cards.length - 1;
  const progress = Math.round(((i + 1) / cards.length) * 100);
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
    const wasDrag = drag.on;
    setDrag({ dx: 0, tilt: 0, on: false });
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    const dt = Date.now() - s.t;
    if (Math.abs(dx) >= SWIPE_MIN && Math.abs(dx) > Math.abs(dy)) {
      go(dirSign() * (dx < 0 ? 1 : -1));
      return;
    }
    if (!wasDrag && Math.abs(dx) < TAP_MAX && Math.abs(dy) < TAP_MAX && dt < 600 && !last) go(1);
  }

  return (
    <div className="cards-shell">
      <header className="cards-head">
        <div className="min-w-0">
          <p className="eyebrow truncate">بطاقات · {seriesTitle} · الحلقة {n}</p>
          <h1 className="mt-1 truncate font-display text-[15px] font-bold text-ink">{title}</h1>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" className="cards-btn" onClick={() => setSize(font - 0.1)} aria-label="خط أصغر">
            أ−
          </button>
          <button type="button" className="cards-btn" onClick={() => setSize(font + 0.1)} aria-label="خط أكبر">
            أ+
          </button>
          <Link className="cards-btn" href={`/series/${id}/`} aria-label="رجوع لصفحة الحلقة">
            رجوع
          </Link>
        </div>
      </header>

      <div className="cards-progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${progress}%` }} />
      </div>

      <div className="cards-stage" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div
          className="cards-swipe"
          style={
            drag.on && !reduced
              ? { transform: `translateX(${drag.dx}px) rotate(${drag.tilt}deg)`, transition: "none" }
              : { transform: "none", transition: reduced ? "none" : "transform 300ms cubic-bezier(0.22, 0.61, 0.36, 1)" }
          }
        >
          <div key={i} className={`cards-slide ${anim}`}>
            <article className="cards-card" style={{ fontSize: `${font}rem` }}>
              <div className="cards-brand">
                <span className="cards-brand-mark">مَجْرَى</span>
                <span className="cards-brand-meta">{seriesTitle}</span>
              </div>
              {card.head ? <p className="cards-card-head">{card.head}</p> : null}
              {card.body.t === "p" ? <p className="cards-p">{richText(card.body.ar)}</p> : null}
              {card.body.t === "ul" ? (
                <ul className="cards-ul">
                  {card.body.items.map((it, k) => (
                    <li key={k}>{richText(it)}</li>
                  ))}
                </ul>
              ) : null}
              {card.body.t === "formula" ? (
                <div className="cards-formula">
                  {card.body.lines.map((l, k) => (
                    <p key={k} dir="ltr" className="cards-formula-line">
                      {l}
                    </p>
                  ))}
                  {card.body.note ? <p className="cards-note">{card.body.note}</p> : null}
                </div>
              ) : null}
              {card.body.t === "callout" ? (
                <div className="cards-callout">
                  <p className="cards-callout-title">{card.body.title}</p>
                  <p className="cards-p">{card.body.ar}</p>
                </div>
              ) : null}
            </article>
            <div className="cards-meta">
              <p className="num text-[11px] text-muted" dir="rtl">
                {ar(i + 1)} / {ar(cards.length)} · {ar(formatClock(durationS))}
              </p>
              {last ? (
                <button type="button" className="cards-first" onClick={first}>
                  رجوع للأول
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <footer className="cards-foot">
        <button type="button" className="cards-nav" onClick={() => go(-1)} disabled={i === 0}>
          السابق
        </button>
        {last ? (
          <span className="text-[11px] text-muted">آخر بطاقة</span>
        ) : (
          <button type="button" className="cards-nav" onClick={() => go(1)}>
            التالي
          </button>
        )}
      </footer>
    </div>
  );
}
