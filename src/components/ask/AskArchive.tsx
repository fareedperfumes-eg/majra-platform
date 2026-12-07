"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ASK_SUBJECT, OWNER_EMAIL } from "@/data/site";
import { ar } from "@/lib/ar";

interface Item {
  i: string;
  t: string;
  g: string;
  q: string;
  e: string;
  n: string;
}

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const PAGE = 24;

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

/** ترتيب الأرشيف: سؤال من كل موضوع بالتبادل، بدل ما أول صفحة تبقى كلها موضوع واحد. */
function interleave(list: Item[]): Item[] {
  const buckets = new Map<string, Item[]>();
  for (const it of list) {
    const b = buckets.get(it.t);
    if (b) b.push(it);
    else buckets.set(it.t, [it]);
  }
  const groups = [...buckets.values()];
  const longest = Math.max(0, ...groups.map((g) => g.length));
  const out: Item[] = [];
  for (let i = 0; i < longest; i += 1) {
    for (const g of groups) if (g[i]) out.push(g[i]);
  }
  return out;
}

/** إجابة مختصرة: أول جملتين من إجابة البنك، من غير ما نقطع كلمة في نصها. */
function shortAnswer(text: string): string {
  const clean = String(text || "").trim();
  const parts = clean.split(/(?<=[.!؟])\s+/);
  let out = parts.slice(0, 2).join(" ");
  if (out.length > 320) out = out.slice(0, 320);
  return out.trim();
}

export default function AskArchive() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [topics, setTopics] = useState<Record<string, { n: number; ar: string }>>({});
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [topic, setTopic] = useState("all");
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    fetch(`${BASE}/data/bank.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => {
        setItems((d.items as Item[]).filter((it) => it.g === "interview"));
        setTopics(d.topics ?? {});
      })
      .catch((e) => setErr(`تعذّر تحميل الأرشيف (${e.message})`));
  }, []);

  const hits = useMemo(() => {
    if (!items) return [];
    const terms = norm(q).split(" ").filter(Boolean);
    const filtered = items.filter((it) => {
      if (topic !== "all" && it.t !== topic) return false;
      if (!terms.length) return true;
      const hay = norm(it.q + " " + it.n);
      return terms.every((t) => hay.includes(t));
    });
    return interleave(filtered);
  }, [items, q, topic]);

  const topicOptions = useMemo(
    () =>
      Object.entries(topics)
        .filter(([id]) => (items ?? []).some((it) => it.t === id))
        .sort((a, b) => b[1].n - a[1].n),
    [topics, items]
  );

  return (
    <div className="space-y-5">
      <div className="card p-4">
        <label htmlFor="ask-q" className="text-[11px] font-bold text-ink">
          دوّر في الأرشيف
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="ask-q"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setShown(PAGE);
            }}
            placeholder="كلمة من السؤال أو من الإجابة — مثلًا: تسرب، منسوب، طلمبة"
            className="flex-1 rounded-md border border-line bg-surface px-3 py-2 text-[13px] text-ink placeholder:text-muted/70"
          />
          <select
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value);
              setShown(PAGE);
            }}
            className="rounded-md border border-line bg-surface px-3 py-2 text-[13px] text-ink"
            aria-label="الموضوع"
          >
            <option value="all">كل الموضوعات</option>
            {topicOptions.map(([id, t]) => (
              <option key={id} value={id}>
                {t.ar}
              </option>
            ))}
          </select>
        </div>
        <p className="mt-2 text-[11px] text-muted">
          {items === null
            ? "بيتحمّل الأرشيف…"
            : `${ar(hits.length)} سؤالًا من ${ar(items.length)} في أرشيف المقابلات${
                q || topic !== "all" ? " بعد الفلترة" : ""
              }.`}
        </p>
        {err ? <p className="mt-2 text-[11px] font-bold text-majra-orange">{err}</p> : null}
      </div>

      <ul className="space-y-2">
        {hits.slice(0, shown).map((it) => (
          <li key={it.i} className="card p-4">
            <p className="font-display text-[14px] font-bold leading-7 text-ink">{it.q}</p>
            <p className="mt-1 text-[12px] leading-7 text-muted">{shortAnswer(it.n)}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px]">
              <Link
                href={`/topic/${it.t}/`}
                className="font-bold text-accent-strong hover:underline"
              >
                الموضوع: {topics[it.t]?.ar ?? it.t} ←
              </Link>
              <Link href="/bank/" className="text-muted hover:text-accent-strong">
                السؤال كامل وإجابة المصدر في بنك الأسئلة
              </Link>
            </div>
          </li>
        ))}
      </ul>

      {hits.length > shown ? (
        <button
          type="button"
          onClick={() => setShown((v) => v + PAGE)}
          className="btn-ghost text-[12px]"
        >
          اعرض {ar(Math.min(PAGE, hits.length - shown))} كمان (فاضل {ar(hits.length - shown)})
        </button>
      ) : null}

      {items !== null && hits.length === 0 ? (
        <p className="card p-4 text-[12px] leading-7 text-muted">
          مفيش سؤال في الأرشيف فيه الكلمة دي. جرّب كلمة أعم، أو ابعت سؤالك على البريد تحت.
        </p>
      ) : null}

      <div className="card border-majra-blue/30 p-4">
        <p className="font-display text-[15px] font-bold text-ink">ابعت سؤالك</p>
        <p className="mt-1 text-[12px] leading-7 text-muted">
          الأسئلة بتوصل على البريد، والرد بيظهر هنا في الأرشيف.
        </p>
        <a
          href={`mailto:${OWNER_EMAIL}?subject=${encodeURIComponent(ASK_SUBJECT)}`}
          className="btn-primary mt-3 text-[12px]"
        >
          ابعت سؤالك على البريد
        </a>
        <p className="mt-2 text-[10px] leading-6 text-muted" dir="ltr">
          {OWNER_EMAIL}
        </p>
      </div>
    </div>
  );
}
