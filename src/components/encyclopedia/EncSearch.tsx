"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ar } from "@/lib/ar";
import { iso } from "@/lib/bidi";
import counts from "@/data/counts.json";
import indexVersion from "@/data/search-index-version.json";

type Row = { v: number; c: string; id: string; y: string; t: string; d?: string; b: string; q?: string };

const TYPE_WEIGHT: Record<string, number> = { concept: 60, rule: 40, number: 20, example: 10, mistake: 5, check: 0, absence: 5 };

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const TYPE_AR: Record<string, string> = {
  concept: "مفهوم",
  rule: "قاعدة",
  number: "رقم",
  example: "مثال",
  mistake: "خطأ",
  check: "فحص",
  absence: "إثبات غياب",
  advisory: "إرشاد",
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
    fetch(`${BASE}/data/encyclopedia/search-index.json?v=${indexVersion.v}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setRows)
      .catch((e) => setErr(`تعذّر تحميل فهرس البحث (${e.message})`));
  }, []);

  const ready = useMemo(
    () => (rows ? rows.map((r) => ({ ...r, nt: norm(r.d || r.t), nb: norm(r.b) })) : []),
    [rows]
  );

  const hits = useMemo(() => {
    const needle = norm(q);
    if (!needle) return [];
    const words = needle.split(" ").filter(Boolean);
    const count = (h: string, w: string) => (w ? h.split(w).length - 1 : 0);
    const scored: { r: (typeof ready)[number]; s: number }[] = [];
    for (const r of ready) {
      if (vol !== "all" && r.v !== Number(vol)) continue;
      if (type !== "all" && r.y !== type) continue;
      if (!words.every((w) => r.nt.includes(w) || r.nb.includes(w))) continue;
      // بطاقة تعريفية: قاموس الفصل، أو مفهوم جسمه بيبدأ بالمصطلح بالحرف — دول فوق كل حاجة
      const isGloss = /قاموس/.test(r.d || r.t);
      const arabicTerm = norm((r.b.match(/المقابل العربي:\s*([^\n]{0,60})/) || [])[1] || "");
      const defLike =
        (isGloss && (arabicTerm.includes(needle) || r.nb.startsWith(needle))) ||
        (r.y === "concept" && r.nb.startsWith(needle));
      let s = 0;
      if (defLike) s += 3000;
      const nd = r.nt;
      if (nd === needle) s += 2000;
      else if (nd.includes(needle)) s += Math.round((1000 * needle.length) / Math.max(nd.length, 1));
      if (nd.startsWith(needle)) s += 150;
      s += TYPE_WEIGHT[r.y] ?? 0;
      for (const w of words) s += 4 * count(nd, w) + count(r.nb, w);
      scored.push({ r, s });
    }
    scored.sort(
      (a, b) =>
        b.s - a.s ||
        a.r.t.length - b.r.t.length ||
        a.r.v - b.r.v ||
        a.r.c.localeCompare(b.r.c) ||
        a.r.id.localeCompare(b.r.id)
    );
    return scored.slice(0, 200).map((x) => x.r);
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
        <p className="text-[12px] text-muted">اكتب كلمة، والبحث بيمشي على العنوان والجسم في المجلدات الـ{ar(counts.encyclopedia.volumes)}.</p>
      )}

      <ul className="space-y-2">
        {hits.map((r) => (
          <li key={`${r.v}-${r.c}-${r.id}`}>
            <Link href={`/encyclopedia/v${r.v}/${r.c}/#${r.id}`} className="card block p-3 hover:border-accent">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[13px] font-bold text-ink">{r.d || r.t}</span>
                <span className="text-[10px] text-muted">
                  المجلد {ar(r.v)} · <span dir="ltr">{r.c}</span> · {TYPE_AR[r.y] ?? r.y}
                </span>
              </div>
              {r.b ? <p className="mt-1 line-clamp-2 text-[12px] leading-7 text-muted">{r.b}</p> : null}
              {r.q ? (
                <div className="mt-2 rounded-lg border border-line bg-surface px-3 py-2" data-search-quote="1">
                  <span className="block text-[10px] font-bold text-ink">الاقتباس الأصلي من المصدر</span>
                  <p className="mt-1 whitespace-pre-line border-r-2 border-amber-300 pr-2 text-[12px] leading-7 text-ink">
                    {iso(r.q)}
                  </p>
                </div>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
