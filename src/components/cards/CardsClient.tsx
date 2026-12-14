"use client";

import { useEffect, useMemo, useState } from "react";
import { ar } from "@/lib/ar";
import { iso } from "@/lib/bidi";

interface Card {
  i: string;
  t: string;
  s: string;
  f: string;
  b: string;
}

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const SRC_AR: Record<string, string> = { bank: "بنك الأسئلة", terms: "مصطلح", map: "خريطة", formula: "معادلة" };
// الأنواع اللي عندها بطاقات فعلية بس؛ أي نوع بعدّاد صفر أو نوع تقني (skipped) مش بيتعرض.
const shownSources = (counts: Record<string, number>) =>
  Object.entries(counts).filter(([k, n]) => n > 0 && k !== "skipped");

export default function CardsClient() {
  const [data, setData] = useState<{ cards: Card[]; topics: Record<string, string>; counts: Record<string, number> } | null>(null);
  const [err, setErr] = useState("");
  const [src, setSrc] = useState("all");
  const [topic, setTopic] = useState("all");
  const [at, setAt] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    fetch(`${BASE}/data/cards.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setData)
      .catch((e) => setErr(`تعذّر تحميل البطاقات (${e.message})`));
  }, []);

  const deck = useMemo(() => {
    if (!data) return [];
    return data.cards.filter((c) => (src === "all" || c.s === src) && (topic === "all" || c.t === topic));
  }, [data, src, topic]);

  useEffect(() => {
    setAt(0);
    setFlipped(false);
  }, [src, topic]);

  if (err) return <p className="text-sm text-warn">{err}</p>;
  // الرقم مش مكتوب بالإيد: بنقول «جارٍ التحميل» لحد ما البيانات توصل، والعدد يظهر منها.
  if (!data) return <p className="text-sm text-muted">جارٍ تحميل البطاقات…</p>;

  const card = deck[at];
  const go = (d: number) => {
    setFlipped(false);
    setAt((v) => (deck.length ? (v + d + deck.length) % deck.length : 0));
  };

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => setSrc("all")} className={`chip ${src === "all" ? "border-accent text-accent-strong" : ""}`}>
            الكل <span className="num opacity-70">{ar(data.cards.length)}</span>
          </button>
          {shownSources(data.counts).map(([k, n]) => (
            <button key={k} type="button" onClick={() => setSrc(k)} className={`chip ${src === k ? "border-accent text-accent-strong" : ""}`}>
              {SRC_AR[k] ?? k} <span className="num opacity-70">{ar(n)}</span>
            </button>
          ))}
        </div>
        <div className="mt-3">
          <label htmlFor="ct" className="mb-1 block text-[11px] font-bold text-muted">
            الموضوع
          </label>
          <select
            id="ct"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink outline-none focus:border-accent"
          >
            <option value="all">كل الموضوعات</option>
            {Object.entries(data.topics)
              .sort((a, b) => a[1].localeCompare(b[1], "ar"))
              .map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
          </select>
        </div>
      </div>

      <p className="text-[12px] text-muted">
        {ar(deck.length)} بطاقة في المجموعة — بتشوف {ar(deck.length ? at + 1 : 0)} من {ar(deck.length)}
      </p>

      {card ? (
        <div className="card min-h-[260px] p-6">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted">
            {SRC_AR[card.s] ?? card.s} · {data.topics[card.t] ?? card.t}
          </p>
          <p className="mt-4 whitespace-pre-wrap text-[15px] font-bold leading-9 text-ink">{iso(card.f)}</p>
          {flipped ? (
            <p className="mt-4 whitespace-pre-wrap border-t border-line pt-4 text-[13px] leading-8 text-muted">{iso(card.b)}</p>
          ) : null}
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" onClick={() => setFlipped((v) => !v)} className="btn-primary">
              {flipped ? "اقلب للسؤال" : "اقلب للإجابة"}
            </button>
            <button type="button" onClick={() => go(-1)} className="btn btn-ghost">
              السابق
            </button>
            <button type="button" onClick={() => go(1)} className="btn btn-ghost">
              التالي
            </button>
            <button
              type="button"
              onClick={() => {
                setFlipped(false);
                setAt(Math.floor(Math.random() * deck.length));
              }}
              className="btn btn-ghost"
            >
              بطاقة عشوائية
            </button>
          </div>
        </div>
      ) : (
        <p className="card p-4 text-sm text-muted">مفيش بطاقات في المجموعة دي.</p>
      )}
    </div>
  );
}
