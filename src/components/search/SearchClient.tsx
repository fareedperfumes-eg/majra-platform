"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ar } from "@/lib/ar";

interface Item {
  title: string;
  sub: string;
  url: string;
  kind: string;
  keys: string;
}

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";

/** تطبيع عربي: بلا تشكيل ولا تطويل، وهمزات وألف مقصورة موحّدة. */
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

const KIND_ORDER = ["موضوع", "مسرد", "منهج", "مجلد", "مرجع", "امتحان", "مسار", "درس"];

export default function SearchClient() {
  const [all, setAll] = useState<Item[] | null>(null);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<string>("الكل");
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch(`${BASE}/data/search.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => setAll(d.items as Item[]))
      .catch((e) => setErr(`تعذّر تحميل الفهرس (${e.message})`));
  }, []);

  const kinds = useMemo(() => {
    const c = (all ?? []).reduce<Record<string, number>>((a, i) => ((a[i.kind] = (a[i.kind] || 0) + 1), a), {});
    return ["الكل", ...KIND_ORDER.filter((k) => c[k])].map((k) => ({ k, n: k === "الكل" ? (all?.length ?? 0) : c[k] }));
  }, [all]);

  const hits = useMemo(() => {
    if (!all) return [];
    const nq = norm(q);
    const pool = kind === "الكل" ? all : all.filter((i) => i.kind === kind);
    if (!nq) return pool.slice(0, 40);
    const terms = nq.split(" ").filter(Boolean);
    const scored: { i: Item; s: number }[] = [];
    for (const i of pool) {
      const t = norm(i.title);
      const k = norm(i.keys + " " + i.sub);
      let s = 0;
      let ok = true;
      for (const term of terms) {
        if (t.startsWith(term)) s += 6;
        else if (t.includes(term)) s += 4;
        else if (k.includes(term)) s += 1;
        else {
          ok = false;
          break;
        }
      }
      if (ok) scored.push({ i, s });
    }
    return scored.sort((a, b) => b.s - a.s).slice(0, 60).map((x) => x.i);
  }, [all, q, kind]);

  return (
    <div className="space-y-5">
      <div className="card p-4">
        <label htmlFor="q" className="mb-2 block text-[12px] font-bold text-muted">
          ابحث في الموضوعات والمسرد والمنهج والمجلدات والمراجع وبنك الأسئلة
        </label>
        <input
          id="q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoComplete="off"
          placeholder="مثال: مانينج، سحب، معايرة، SCADA…"
          className="w-full rounded-lg border border-line bg-surface px-3 py-3 text-base text-ink outline-none focus:border-accent"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {kinds.map(({ k, n }) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`rounded-full border px-3 py-1 text-[11px] font-bold transition-colors ${
                kind === k ? "border-accent bg-accent-soft text-accent-strong" : "border-line text-muted hover:border-accent"
              }`}
            >
              {k} <span className="num opacity-70">{ar(n)}</span>
            </button>
          ))}
        </div>
      </div>

      {err ? <p className="text-sm text-warn">{err}</p> : null}
      {!all && !err ? <p className="text-sm text-muted">جارٍ تحميل الفهرس…</p> : null}

      {all ? (
        <p className="text-[12px] text-muted">
          {q ? `${ar(hits.length)} نتيجة` : `${ar(kind === "الكل" ? all.length : hits.length)} مدخلًا — اكتب كلمة للبحث`}
        </p>
      ) : null}

      <ul className="space-y-2">
        {hits.map((i, n) => (
          <li key={`${i.url}-${n}`}>
            <Link
              href={i.url}
              className="card flex items-start justify-between gap-3 p-3 transition-colors hover:border-accent"
            >
              <span className="flex min-w-0 items-start gap-2">
                <span className="num mt-0.5 shrink-0 font-mono text-[10px] text-muted">{ar(n + 1)}</span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-ink">{i.title}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted">
                    في قسم: {i.kind}
                    {i.sub ? ` · ${i.sub}` : ""}
                  </span>
                </span>
              </span>
              <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[10px] font-bold text-muted">
                {i.kind}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {all && q && hits.length === 0 ? (
        <p className="card p-4 text-sm text-muted">
          لا نتيجة لهذه الكلمة في الفهرس. جرّب كلمة واحدة أقصر، أو ابحث بالإنجليزية (المصطلح المسجّل
          بالإنجليزية في المسرد يظهر أيضًا).
        </p>
      ) : null}
    </div>
  );
}
