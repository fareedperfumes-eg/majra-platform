"use client";
import { useEffect, useState, type ReactNode } from "react";
import { ar } from "@/lib/ar";
import { coverage } from "@/lib/selfcheck";

/**
 * مقارنة ذاتية لسؤال مفتوح: الطالب يكتب الأول، وبعدين يشوف الإجابة النموذجية،
 * وبعده يحكم هو على نفسه. مفيش درجة ولا نسبة — والحكم بيتحفظ على الجهاز.
 */
type Verdict = "correct" | "partial" | "wrong";
const KEY = "majra-selfcheck-v1";

function loadVerdicts(): Record<string, Verdict> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
}

export default function SelfCheck({
  id,
  model,
  modelText,
  hint,
}: {
  id: string;
  /** النص المعروض (ممكن يكون معزول اتجاهيًا) */
  model: ReactNode;
  /** النص الخام اللي منه بتتحسب كلمات التذكّر */
  modelText: string;
  hint?: ReactNode;
}) {
  const [draft, setDraft] = useState("");
  const [revealed, setRevealed] = useState(false);
  const [verdict, setVerdict] = useState<Verdict | null>(null);

  useEffect(() => {
    const v = loadVerdicts()[id];
    if (v) setVerdict(v);
  }, [id]);

  const pick = (v: Verdict) => {
    setVerdict(v);
    try {
      const all = loadVerdicts();
      all[id] = v;
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      /* التخزين مش متاح: الحكم يفضل في الجلسة بس */
    }
  };

  const cov = revealed ? coverage(draft, modelText) : null;

  return (
    <div className="mt-2 rounded-md border border-line p-3">
      <label className="text-[11px] font-bold text-ink" htmlFor={`ans-${id}`}>
        اكتب إجابتك الأول (مش هتتصحح آليًا، ومفيش درجة)
      </label>
      <textarea
        id={`ans-${id}`}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        rows={3}
        className="mt-1 w-full rounded-md border border-line bg-surface p-2 text-[12px] leading-7 text-ink"
        placeholder="اكتب بالطريقة اللي هتقولها لزميلك في الموقع."
      />

      {!revealed ? (
        <button type="button" className="btn mt-2" onClick={() => setRevealed(true)}>
          قارن بالإجابة النموذجية
        </button>
      ) : (
        <div className="mt-3 space-y-2">
          <div>
            <p className="text-[11px] font-bold text-ink">الإجابة النموذجية</p>
            <p className="mt-1 text-[12px] leading-8 text-ink">{model}</p>
          </div>
          {hint ? (
            <p className="rounded-md bg-surface-2 p-2 text-[11px] leading-6 text-muted">
              اللي بيتبحث عنه في الإجابة: {hint}
            </p>
          ) : null}
          {cov ? (
            <p className="text-[11px] leading-6 text-muted">
              مساعدة تذكّر، مش تقييم: ظهر في إجابتك{" "}
              <span className="num font-bold text-ink">
                {ar(cov.hit)} من {ar(cov.total)}
              </span>{" "}
              كلمات أساسية من الإجابة النموذجية
              {cov.matched.length ? <> ({cov.matched.join(" · ")})</> : null}. مفيش هنا درجة ولا نسبة نجاح —
              الحكم لك.
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-muted">حكمك على إجابتك:</span>
            <button
              type="button"
              className={`btn btn-ghost text-[11px] ${verdict === "correct" ? "border-accent text-accent-strong" : ""}`}
              onClick={() => pick("correct")}
            >
              جاوبت صح
            </button>
            <button
              type="button"
              className={`btn btn-ghost text-[11px] ${verdict === "partial" ? "border-accent text-accent-strong" : ""}`}
              onClick={() => pick("partial")}
            >
              ناقص
            </button>
            <button
              type="button"
              className={`btn btn-ghost text-[11px] ${verdict === "wrong" ? "border-accent text-accent-strong" : ""}`}
              onClick={() => pick("wrong")}
            >
              غلط
            </button>
          </div>
          {verdict ? (
            <p className="text-[11px] text-muted">
              حكمك محفوظ على جهازك ({verdict === "correct" ? "جاوبت صح" : verdict === "partial" ? "ناقص" : "غلط"})،
              ومحدش بيحسبه غيرك.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
