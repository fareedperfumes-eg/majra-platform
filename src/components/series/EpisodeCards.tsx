"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";

type Block =
  | { t: "h"; ar: string }
  | { t: "p"; ar: string }
  | { t: "ul"; items: string[] }
  | { t: "formula"; lines: string[]; note: string }
  | { t: "callout"; kind: string; title: string; ar: string };

type Props = {
  id: string;
  n: number;
  title: string;
  idea: string;
  minutes: number;
  seriesTitle: string;
  blocks: Block[];
};

const KEY = (id: string) => `majra:cards:${id}`;
const FONT_KEY = "majra:cards:font";

export function EpisodeCards({ id, n, title, idea, minutes, seriesTitle, blocks }: Props) {
  const cards = useMemo<Block[]>(() => (blocks.length ? blocks : [{ t: "p", ar: idea }]), [blocks, idea]);
  const [i, setI] = useState(0);
  const [dir, setDir] = useState<"next" | "prev">("next");
  const [font, setFont] = useState(1);
  const [reduced, setReduced] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);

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
  const progress = Math.round(((i + 1) / cards.length) * 100);
  const anim = reduced ? "" : dir === "next" ? "cards-in-next" : "cards-in-prev";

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

      <div
        className="cards-stage"
        onTouchStart={(e) => {
          const t = e.touches[0];
          touch.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const start = touch.current;
          if (!start) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          touch.current = null;
          if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
          go(dx < 0 ? 1 : -1);
        }}
      >
        <button
          type="button"
          className="cards-zone cards-zone-prev"
          onClick={() => go(-1)}
          disabled={i === 0}
          aria-label="البطاقة السابقة"
        />
        <article key={i} className={`cards-card ${anim}`} style={{ fontSize: `${font}rem` }}>
          {card.t === "h" ? <h2 className="cards-h">{card.ar}</h2> : null}
          {card.t === "p" ? <p className="cards-p">{card.ar}</p> : null}
          {card.t === "ul" ? (
            <ul className="cards-ul">
              {card.items.map((it, k) => (
                <li key={k}>{it}</li>
              ))}
            </ul>
          ) : null}
          {card.t === "formula" ? (
            <div className="cards-formula">
              {card.lines.map((l, k) => (
                <p key={k} dir="ltr" className="cards-formula-line">
                  {l}
                </p>
              ))}
              {card.note ? <p className="cards-note">{card.note}</p> : null}
            </div>
          ) : null}
          {card.t === "callout" ? (
            <div className="cards-callout">
              <p className="cards-callout-title">{card.title}</p>
              <p className="cards-p">{card.ar}</p>
            </div>
          ) : null}
        </article>
        <button
          type="button"
          className="cards-zone cards-zone-next"
          onClick={() => go(1)}
          disabled={i === cards.length - 1}
          aria-label="البطاقة التالية"
        />
      </div>

      <footer className="cards-foot">
        <button type="button" className="cards-nav" onClick={() => go(-1)} disabled={i === 0}>
          السابق
        </button>
        <p className="num text-[11px] text-muted" dir="rtl">
          {i + 1} / {cards.length} · دقايق {minutes}
        </p>
        <button type="button" className="cards-nav" onClick={() => go(1)} disabled={i === cards.length - 1}>
          التالي
        </button>
      </footer>
    </div>
  );
}
