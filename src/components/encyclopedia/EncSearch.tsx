"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ar } from "@/lib/ar";

type Row = { v: number; c: string; id: string; y: string; t: string; b: string };

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const TYPE_AR: Record<string, string> = {
  concept: "مفهوم",
  rule: "قاعدة",
  number: "رقم",
  example: "مثال",
  mistake: "خطأ",
  check: "فحص",
};

function norm(s: string): string {
  return s
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
}

export function EncSearch() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [vol, setVol] = useState("all");
  const [type, setType] = useState("all");

  useEffect(() => {
    fetch(`${BASE}/data/encyclopedia/search-index.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setRows)
      .catch((e) => setErr(`تعذّر تحميل فهرس البحث (${e.message})`));
  }, []);

  const ready = useMemo(() => (rows ? rows.map((r) => ({ ...r, n: norm(`${r.t} ${r.b}`) })) : []), [rows]);

  const hits = useMemo(() => {
    const needle = norm(q);
    if (!needle) return [];
    const words = needle.split(" ").filter(Boolean);
    return ready
      .filter((r) => (vol === "all" || r.v === Number(vol)) && (type === "all" || r.y === type))
      .filter((r) => words.every((w) => r.n.includes(w)))
      .slice(0, 200);
  }, [ready, q, vol, type]);

  if (err) return <p className="text-sm text-warn">{err}</p>;
  if (!rows) return <p className="text-sm text-muted">جارٍ تحميل فهرس الموسوعة…</p>;

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <label htmlFor="encq" className="mb-1 block text-[11px] font-bold text-muted">
          ابحث في {ar(rows.length)} بطاقة
        </label>
        <input
          id="encq"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="مثال: زمن التركيز، معامل الجريان، HEC-HMS"
          className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[14px] text-ink outline-none focus:border-accent"
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <select
            value={vol}
            onChange={(e) => setVol(e.target.value)}
            className="rounded-lg border border-line bg-surface px-2 py-1.5 text-[12px] text-ink outline-none focus:border-accent"
          >
            <option value="all">كل المجلدات</option>
            {Array.from({ length: 8 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                المجلد {ar(n)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setType("all")}
            className={`chip ${type === "all" ? "border-accent text-accent-strong" : ""}`}
          >
            كل الأنواع
          </button>
          {Object.entries(TYPE_AR).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setType(k)}
              className={`chip ${type === k ? "border-accent text-accent-strong" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {q ? (
        <p className="text-[12px] text-muted">
          {ar(hits.length)} نتيجة{q && hits.length === 200 ? " (أول ٢٠٠)" : ""}
        </p>
      ) : (
        <p className="text-[12px] text-muted">اكتب كلمة، والبحث بيمشي على العنوان والجسم في المجلدات الثمانية.</p>
      )}

      <ul className="space-y-2">
        {hits.map((r) => (
          <li key={`${r.v}-${r.c}-${r.id}`}>
            <Link href={`/encyclopedia/v${r.v}/${r.c}/#${r.id}`} className="card block p-3 hover:border-accent">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[13px] font-bold text-ink">{r.t}</span>
                <span className="text-[10px] text-muted">
                  المجلد {ar(r.v)} · <span dir="ltr">{r.c}</span> · {TYPE_AR[r.y] ?? r.y}
                </span>
              </div>
              {r.b ? <p className="mt-1 line-clamp-2 text-[12px] leading-7 text-muted">{r.b}</p> : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
