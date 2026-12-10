"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import { ar } from "@/lib/ar";
import { iso } from "@/lib/bidi";
import { SYNONYMS } from "@/data/synonyms";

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

/** «ال» التعريف بتتشال من الكلمة عشان «التعقيم» تلاقي «تعقيم» والعكس. */
function bare(s: string): string {
  return s
    .split(" ")
    .map((w) => w.replace(/^ال/, ""))
    .join(" ");
}

const KIND_ORDER = ["موضوع", "مجلد", "فصل", "صفحة", "مسرد", "منهج", "مرجع", "امتحان", "مسار", "درس"];

/** قاعدة الفهرس: مفيش أرقام جوّاه. لو الكلمة فيها رقم، مبنبحثش — بنقول كده وبنوّدي لصورة الصفحة. */
const HAS_DIGITS = /[0-9\u0660-\u0669\u06f0-\u06f9]/;

export default function SearchClient() {
  const [all, setAll] = useState<Item[] | null>(null);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<string>("الكل");
  const [err, setErr] = useState("");

  // الفهرس ٣ ميجا: بيتحمّل أول ما الطالب يبدأ يكتب أو يلمس الخانة، مش مع فتح الصفحة.
  const asked = useRef(false);
  const load = useCallback(() => {
    if (asked.current) return;
    asked.current = true;
    fetch(`${BASE}/data/search.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d) => setAll(d.items as Item[]))
      .catch((e) => setErr(`تعذّر تحميل الفهرس (${e.message})`));
  }, []);

  const kinds = useMemo(() => {
    const c = (all ?? []).reduce<Record<string, number>>((a, i) => ((a[i.kind] = (a[i.kind] || 0) + 1), a), {});
    return ["الكل", ...KIND_ORDER.filter((k) => c[k])].map((k) => ({ k, n: k === "الكل" ? (all?.length ?? 0) : c[k] }));
  }, [all]);

  // مرادفات مقترحة: بنقول للمستخدم «جرّب كذا كمان»، مش بندمج النتايج في صمت.
  const suggestions = useMemo(() => {
    const nq = bare(norm(q));
    if (!nq) return [];
    const out: string[] = [];
    for (const word of nq.split(" ").filter(Boolean)) {
      for (const alt of SYNONYMS[word] ?? []) if (!out.includes(alt)) out.push(alt);
    }
    return out.slice(0, 4);
  }, [q]);

  const hits = useMemo(() => {
    if (!all) return [];
    const nq = norm(q);
    if (HAS_DIGITS.test(q)) return [];
    const pool = kind === "الكل" ? all : all.filter((i) => i.kind === kind);
    if (!nq) return pool.slice(0, 40);
    const terms = bare(nq).split(" ").filter(Boolean);
    const scored: { i: Item; s: number }[] = [];
    for (const i of pool) {
      const t = norm(i.title);
      const tb = bare(t);
      const k = bare(norm(i.keys + " " + i.sub));
      let s = 0;
      let ok = true;
      for (const term of terms) {
        if (t.startsWith(term) || tb.startsWith(term)) s += 6;
        else if (t.includes(term) || tb.includes(term)) s += 4;
        else if (k.includes(term)) s += i.kind === "صفحة" ? 3 : 1;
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
          onFocus={load}
          onChange={(e) => {
            load();
            setQ(e.target.value);
          }}
          autoComplete="off"
          placeholder="مثال: مانينج، سحب، معايرة، SCADA…"
          className="w-full rounded-lg border border-line bg-surface px-3 py-3 text-base text-ink outline-none focus:border-accent"
        />
        {!all && !err ? (
          <p className="mt-2 text-[11px] text-muted">الفهرس بيتحمّل أول ما تبدأ تكتب.</p>
        ) : null}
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

      {all && HAS_DIGITS.test(q) && hits.length === 0 ? (
        <div className="card border-s-2 border-s-warn/60 p-4 text-[12px] leading-8 text-ink">
          <p className="font-bold">الأرقام مش مفهرسة بعد.</p>
          <p className="mt-1 text-muted">
            البحث بالنص شغال عادي، لكن الفهرس ما فيهوش أرقام صفحات ولا أرقام فصول ولا أرقام أسئلة.
            اكتب اسم الموضوع أو المصطلح بدل الرقم. ولو بتدوّر على صفحة بعينها، افتح المجلد من المكتبة
            أو من القارئ وروح للصفحة نفسها.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Link href="/library/" className="chip hover:text-accent">سجل المصادر</Link>
          </div>
        </div>
      ) : null}

      {suggestions.length && !HAS_DIGITS.test(q) ? (
        <div className="card border-s-2 border-s-accent/60 p-3 text-[12px] leading-8 text-ink">
          <p className="font-bold">جرّب كذا كمان</p>
          <p className="mt-0.5 text-muted">
            الكلمة اللي كتبتها مش بالضرورة هي اللي في الكتاب. دي كلمات قريبة منها:
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {suggestions.map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setQ(w)}
                className="chip hover:text-accent"
              >
                {w}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {all ? (
        <p className="text-[12px] text-muted">
          {q ? (
            HAS_DIGITS.test(q) && hits.length === 0 ? (
              "مفيش نتيجة رقمية — الفهرس للكلمات بس"
            ) : (
              <>
                <span className="num font-bold text-ink">{ar(hits.length)}</span> نتيجة
              </>
            )
          ) : (
            <>
              <span className="num font-bold text-ink">{ar(kind === "الكل" ? all.length : hits.length)}</span>{" "}
              مدخلًا — اكتب كلمة للبحث
            </>
          )}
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
                  <span className="block truncate text-sm font-bold text-ink">{iso(i.title)}</span>
                  <span className="mt-0.5 block truncate text-[11px] text-muted">
                    في قسم: {i.kind}
                    {i.sub ? ` · ${iso(i.sub)}` : ""}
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

      {all && q && hits.length === 0 && !HAS_DIGITS.test(q) ? (
        <p className="card p-4 text-sm text-muted">
          لا نتيجة لهذه الكلمة في الفهرس. جرّب كلمة واحدة أقصر، أو ابحث بالإنجليزية (المصطلح المسجّل
          بالإنجليزية في المسرد يظهر أيضًا).
        </p>
      ) : null}
    </div>
  );
}
