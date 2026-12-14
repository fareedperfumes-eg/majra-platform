"use client";

import { useCallback, useRef, useState } from "react";
import { ar } from "@/lib/ar";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

type Meta = [string, string, string, string, string]; // id, volume, chapter, title, source_ref
type AskIndex = { total: number; meta: Meta[]; post: Record<string, number[]>; tk: Record<string, number[]> };

const DIACRITICS = /[\u064B-\u0652\u0670\u0640]/g;
const STOP = new Set(
  "ما ماذا لماذا كيف متى اين أين كم من عن في على الى إلى مع او أو و ثم هذا هذه ذلك تلك التي الذي هو هي هم كان كانت يكون تكون قد لقد لكن لكنه لان لأن اذا إذا كل بعض غير بين عند حتى لا لم لن هل أى اي أي كيفيه كيفية يعني".split(/\s+/)
);

function norm(s: string): string {
  return String(s || "")
    .replace(DIACRITICS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\w\u0621-\u064A]+/g, " ")
    .toLowerCase()
    .trim();
}
function tokens(s: string): string[] {
  return norm(s).split(/\s+/).filter((t) => t.length >= 3 && !STOP.has(t));
}

/** حد القبول: لازم نص كلمات السؤال يلاقي بطاقة، ونص وزن السؤال يتحقق. */
const MIN_COVERAGE = 0.6;
const MIN_MASS = 0.5;

type Answer = {
  id: string;
  title: string;
  source: string;
  body: string;
  score: number;
  others: { id: string; title: string }[];
};

export default function AskEngine() {
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [missed, setMissed] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const idx = useRef<AskIndex | null>(null);
  const chapterCache = useRef<Map<string, any>>(new Map());

  const load = useCallback(async (): Promise<AskIndex> => {
    if (idx.current) return idx.current;
    const r = await fetch(`${BASE}/data/ask-index.json`);
    if (!r.ok) throw new Error("فهرس الأسئلة مش محمّل");
    idx.current = (await r.json()) as AskIndex;
    return idx.current;
  }, []);

  const bodyOf = useCallback(async (vol: string, ch: string, id: string): Promise<string> => {
    const key = `${vol}/${ch}`;
    let doc = chapterCache.current.get(key);
    if (!doc) {
      const r = await fetch(`${BASE}/data/encyclopedia/${vol}/${ch}.json`);
      if (!r.ok) return "";
      doc = await r.json();
      chapterCache.current.set(key, doc);
    }
    const card = (doc.cards || []).find((c: any) => String(c.id) === id);
    return card ? String(card.body || "") : "";
  }, []);

  const ask = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const text = q.trim();
      if (!text) return;
      setBusy(true);
      setError("");
      setAnswer(null);
      setMissed(null);
      try {
        const ix = await load();
        const terms = tokens(text);
        if (!terms.length) {
          setMissed([]);
          setBusy(false);
          return;
        }
        const N = ix.total;
        const idf = (t: string) => {
          const df = (ix.post[t] || []).length;
          return df ? Math.log(1 + N / df) : 0;
        };
        const mass = terms.reduce((a, t) => a + idf(t), 0);
        const scores = new Map<number, number>();
        let matched = 0;
        for (const t of terms) {
          const hits = ix.post[t];
          if (!hits) continue;
          matched += 1;
          const w = idf(t);
          const inTitle = new Set(ix.tk[t] || []);
          for (const i of hits) scores.set(i, (scores.get(i) || 0) + w * (inTitle.has(i) ? 2.5 : 1));
        }
        const coverage = matched / terms.length;
        const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
        const top = ranked[0];
        if (!top || coverage < MIN_COVERAGE || top[1] < MIN_MASS * mass) {
          setMissed(ranked.slice(0, 3).map(([i]) => ix.meta[i][3]));
          setBusy(false);
          return;
        }
        const [id, vol, ch, title, source] = ix.meta[top[0]];
        const body = await bodyOf(vol, ch, id);
        setAnswer({
          id,
          title,
          source,
          body,
          score: top[1],
          others: ranked.slice(1).map(([i]) => ({ id: ix.meta[i][0], title: ix.meta[i][3] })),
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "حصل خطأ");
      } finally {
        setBusy(false);
      }
    },
    [q, load, bodyOf]
  );

  return (
    <section className="rounded-2xl border border-line bg-surface p-4 sm:p-6">
      <form onSubmit={ask} className="flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="ask-q">
          سؤالك
        </label>
        <input
          id="ask-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="اسأل بالعربي: يعني إيه سيفون؟ إزاي أحسب عمق السد التحققي؟"
          className="min-h-12 flex-1 rounded-xl border border-line bg-canvas px-4 py-3 text-base"
          dir="rtl"
        />
        <button
          type="submit"
          disabled={busy}
          className="min-h-12 rounded-xl bg-accent-strong px-6 py-3 text-base font-bold text-white disabled:opacity-60"
        >
          {busy ? "بيدوّر…" : "اسأل"}
        </button>
      </form>

      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}

      {answer ? (
        <article className="mt-5 rounded-xl border border-line bg-canvas p-4">
          <h3 className="text-base font-bold">{answer.title}</h3>
          <p className="mt-2 text-[15px] leading-8">{answer.body || "البطاقة موجودة، ومتنها على صفحتها."}</p>
          <p className="mt-3 text-[12px] leading-6 text-muted">
            المصدر: <code dir="ltr">{answer.id}</code> · {answer.source || "بلا إسناد مطبوع"}
          </p>
          <a
            href={`${BASE}/encyclopedia/${answer.id.split(".")[0].toLowerCase()}/${answer.id.split(".")[1].toLowerCase()}/`}
            className="mt-2 inline-block text-[12px] font-bold text-accent-strong hover:underline"
          >
            البطاقة كاملة في الموسوعة ←
          </a>
          {answer.others.length ? (
            <p className="mt-3 text-[11px] leading-6 text-muted">
              بطاقات قريبة: {answer.others.map((o) => `${o.title} (${o.id})`).join(" · ")}
            </p>
          ) : null}
        </article>
      ) : null}

      {missed ? (
        <div className="mt-5 rounded-xl border border-line bg-canvas p-4">
          <p className="text-base font-bold">مش عندي في الموسوعة.</p>
          <p className="mt-1 text-[13px] leading-7 text-muted">
            مفيش بطاقة في الموسوعة بتجاوب على السؤال ده بالكلمات اللي فيه. المحرك بيعرض إجابة من بطاقة
            موجودة بس — ومش بيألّف.
          </p>
          {missed.length ? (
            <p className="mt-2 text-[11px] leading-6 text-muted">
              أقرب بطاقات: {missed.join(" · ")} — لو واحدة منهم هي المقصودة، اكتب كلماتها.
            </p>
          ) : null}
        </div>
      ) : null}

      <p className="mt-4 text-[10px] leading-6 text-muted">
        المحرك محلي بالكامل: بيحمّل فهرس بطاقات الموسوعة ويدوّر فيه في متصفحك. صفر طلبات لمزوّد خارجي،
        وصفر تكلفة. الإجابة مقتطف حرفي من متن البطاقة، ومصدرها مكتوب معاها.
      </p>
    </section>
  );
}
