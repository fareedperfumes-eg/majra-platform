"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ar } from "@/lib/ar";
import { iso } from "@/lib/bidi";

interface Item {
  i: string;
  t: string;
  g: string;
  q: string;
  e: string;
  n: string;
  h: string;
}

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const GROUP_AR: Record<string, string> = {
  concept: "مفهوم",
  calc: "حساب",
  field: "ميدان",
  interview: "مقابلة",
  decision: "قرار",
};
const PAGE = 20;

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

export default function BankClient({ total }: { total: number }) {
  const [data, setData] = useState<{ items: Item[]; topics: Record<string, { n: number; ar: string }>; groups: Record<string, number>; count: number } | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("all");
  const [topic, setTopic] = useState("all");
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    fetch(`${BASE}/data/bank.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setData)
      .catch((e) => setErr(`تعذّر تحميل بنك الأسئلة (${e.message})`));
  }, []);

  const topics = useMemo(
    () => Object.entries(data?.topics ?? {}).sort((a, b) => b[1].n - a[1].n),
    [data]
  );

  const hits = useMemo(() => {
    if (!data) return [];
    const nq = norm(q);
    const terms = nq.split(" ").filter(Boolean);
    return data.items.filter((it) => {
      if (group !== "all" && it.g !== group) return false;
      if (topic !== "all" && it.t !== topic) return false;
      if (!terms.length) return true;
      const hay = norm(it.q + " " + it.n);
      return terms.every((t) => hay.includes(t));
    });
  }, [data, q, group, topic]);

  useEffect(() => setShown(PAGE), [q, group, topic]);

  if (err) return <p className="text-sm text-warn">{err}</p>;
  if (!data) return <p className="text-sm text-muted">جارٍ تحميل {ar(total)} سؤالًا…</p>;

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <label htmlFor="bq" className="mb-2 block text-[12px] font-bold text-muted">
          ابحث في نص السؤال ونص الإجابة
        </label>
        <input
          id="bq"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="مثال: تصرف، معايرة، عكارة…"
          className="w-full rounded-lg border border-line bg-surface px-3 py-3 text-base text-ink outline-none focus:border-accent"
        />
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setGroup("all")}
            className={`chip ${group === "all" ? "border-accent text-accent-strong" : ""}`}
          >
            كل الأنواع <span className="num opacity-70">{ar(data.count)}</span>
          </button>
          {Object.entries(data.groups).map(([g, n]) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroup(g)}
              className={`chip ${group === g ? "border-accent text-accent-strong" : ""}`}
            >
              {GROUP_AR[g] ?? g} <span className="num opacity-70">{ar(n)}</span>
            </button>
          ))}
        </div>
        <div className="mt-3">
          <label htmlFor="bt" className="mb-1 block text-[11px] font-bold text-muted">
            الموضوع
          </label>
          <select
            id="bt"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink outline-none focus:border-accent"
          >
            <option value="all">كل الموضوعات ({ar(topics.length)})</option>
            {topics.map(([id, t]) => (
              <option key={id} value={id}>
                {t.ar} — {ar(t.n)} سؤالًا
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-[12px] text-muted">
        {ar(hits.length)} سؤالًا
        {q || group !== "all" || topic !== "all" ? " مطابق للفلاتر" : " في البنك"} — بيظهر{" "}
        {ar(Math.min(shown, hits.length))}
      </p>

      <ol className="space-y-2">
        {hits.slice(0, shown).map((it, n) => (
          <li key={it.i} className="card p-4">
            <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted">
              <span className="num font-mono">{ar(n + 1)}</span>
              <span className="chip">{GROUP_AR[it.g] ?? it.g}</span>
              <Link href={`/topic/${it.t}/`} className="hover:underline">
                {data.topics[it.t]?.ar ?? it.t}
              </Link>
            </div>
            <p className="mt-2 text-[13px] font-bold leading-7 text-ink">{iso(it.q)}</p>
            {it.e ? (
              <p className="mt-1 text-[11px] leading-6 text-muted" dir="ltr">
                {it.e}
              </p>
            ) : null}
            <details className="mt-2">
              <summary className="cursor-pointer text-[11px] font-bold text-accent-strong">
                الإجابة النموذجية
              </summary>
              <p className="mt-2 text-[12px] leading-8 text-ink">{iso(it.n)}</p>
              {it.h ? (
                <p className="mt-2 rounded-md bg-surface-2 p-2 text-[11px] leading-6 text-muted">
                  معايير التقييم: {iso(it.h)}
                </p>
              ) : null}
            </details>
          </li>
        ))}
      </ol>

      {shown < hits.length ? (
        <button type="button" onClick={() => setShown((s) => s + PAGE * 3)} className="btn btn-ghost">
          المزيد ({ar(hits.length - shown)} متبقي)
        </button>
      ) : null}
      {hits.length === 0 ? (
        <p className="card p-4 text-sm text-muted">مفيش سؤال مطابق. جرّب كلمة أقصر أو شيل فلتر النوع.</p>
      ) : null}
    </div>
  );
}
