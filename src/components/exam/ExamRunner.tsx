"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { pushExam } from "@/lib/local";
import { PER_ROUND } from "@/lib/quiz";
import { ar } from "@/lib/ar";

type Q = { i: string; t: string; g: string; q: string; e: string; o: string[]; a: number; x: string; tr: string; tt: string };
type Bank = { v: number; count: number; items: Q[] };
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** ٣٦ سؤالًا في البنك مفتوحة (توصيل أو إكمال) بلا اختيارات: تتعرض بلا اختيارات، وما تدخلش جولة عشوائية. */
const hasOptions = (q: Q) => Array.isArray(q.o) && q.o.length > 1;
const STORE = "majra:exam:last";

export function ExamRunner() {
  const [bank, setBank] = useState<Bank | null>(null);
  const [topic, setTopic] = useState<string>("all");
  const [round, setRound] = useState<Q[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [graded, setGraded] = useState(false);
  const [last, setLast] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${BASE}/data/exam.json`).then((r) => r.json()).then(setBank).catch(() => setBank(null));
    try { setLast(localStorage.getItem(STORE)); } catch {}
  }, []);

  // البحث بيوصل هنا بـ ?q=<معرّف السؤال>: نبدأ جولة فيها السؤال ده الأول، وباقي الجولة من موضوعه.
  useEffect(() => {
    if (!bank) return;
    let id: string | null = null;
    try { id = new URLSearchParams(window.location.search).get("q"); } catch {}
    if (!id) return;
    const q = bank.items.find((x) => x.i === id);
    if (!q) return;
    const rest = hasOptions(q)
      ? bank.items
          .filter((x) => x.t === q.t && x.i !== q.i && hasOptions(x))
          .sort(() => Math.random() - 0.5)
          .slice(0, PER_ROUND - 1)
      : [];
    setTopic(q.t);
    setRound([q, ...rest]);
    setAnswers({});
    setGraded(false);
  }, [bank]);

  const topics = useMemo(() => {
    if (!bank) return [];
    const map = new Map<string, string>();
    for (const q of bank.items) if (q.tt) map.set(q.t, q.tt);
    return [...map.entries()].slice(0, 200);
  }, [bank]);

  const start = () => {
    if (!bank) return;
    const pool = (topic === "all" ? bank.items : bank.items.filter((q) => q.t === topic)).filter(hasOptions);
    const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, PER_ROUND);
    setRound(picked); setAnswers({}); setGraded(false);
  };

  const score = round.reduce((n, q) => (answers[q.i] === q.a ? n + 1 : n), 0);

  const grade = () => {
    setGraded(true);
    const text = `${ar(score)} من ${ar(round.length)}`;
    try { localStorage.setItem(STORE, text); setLast(text); } catch {}
    // تحليل نقاط الضعف بيقرا من هنا: كل سؤال بيتسجل بموضوعه وبصحته.
    try {
      pushExam({
        ts: new Date().toISOString(),
        total: round.length,
        correct: score,
        items: round.map((q) => ({ t: q.t, tt: q.tt, ok: answers[q.i] === q.a })),
      });
    } catch {}
  };

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-end gap-3 p-4">
        <label className="flex-1">
          <span className="mb-1 block text-[11px] font-bold text-muted">الموضوع</span>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink"
          >
            <option value="all">كل المواضيع ({bank ? bank.count : "…"})</option>
            {topics.map(([id, ar]) => (<option key={id} value={id}>{ar}</option>))}
          </select>
        </label>
        <button onClick={start} className="btn-primary" disabled={!bank}>ابدأ جولة {ar(PER_ROUND)} أسئلة</button>
        {last ? <p className="text-[11px] text-muted">آخر نتيجة محفوظة: <span className="num font-bold text-ink">{last}</span></p> : null}
      </div>

      {round.length ? (
        <ol className="space-y-3">
          {round.map((q, idx) => (
            <li key={q.i} className="card p-4">
              <p className="text-[13px] font-semibold leading-7 text-ink">
                <span className="num me-2 text-muted">{idx + 1}.</span>{q.q}
              </p>
              <ul className="mt-2 space-y-1.5">
                {(q.o ?? []).map((opt, oi) => {
                  const chosen = answers[q.i] === oi;
                  const right = graded && oi === q.a;
                  const wrong = graded && chosen && oi !== q.a;
                  return (
                    <li key={oi}>
                      <button
                        onClick={() => !graded && setAnswers((s) => ({ ...s, [q.i]: oi }))}
                        className={`w-full rounded-lg border px-3 py-2 text-right text-[12px] transition-colors ${
                          right ? "border-accent bg-accent-soft/40 text-ink"
                          : wrong ? "border-majra-orange/60 bg-majra-orange/10 text-ink"
                          : chosen ? "border-majra-blue bg-surface-2 text-ink"
                          : "border-line text-muted hover:border-line-strong"
                        }`}
                      >
                        {opt}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {!hasOptions(q) ? (
                <p className="mt-2 rounded-lg bg-surface-2 p-2 text-[11px] leading-6 text-muted">
                  سؤال مفتوح (توصيل أو إكمال) — نصه وإجابته في{" "}
                  <Link href="/bank/" className="font-bold text-accent-strong hover:underline">بنك الأسئلة</Link>.
                </p>
              ) : null}
              {graded && q.x ? <p className="mt-2 rounded-lg bg-surface-2 p-2 text-[11px] leading-6 text-muted">{q.x}</p> : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[12px] text-muted">{bank ? "اختار موضوع وابدأ." : "بيحمّل بنك الأسئلة…"}</p>
      )}

      {round.length && !graded ? (
        <button onClick={grade} className="btn-primary">صحّح ({ar(Object.keys(answers).length)}/{ar(round.length)} متجاوب)</button>
      ) : null}
      {graded ? (
        <div className="card p-4">
          <p className="text-[13px] font-bold text-ink">نتيجتك: <span className="num">{ar(score)} من {ar(round.length)}</span></p>
          <p className="mt-1 text-[11px] text-muted">النتيجة اتحفظت على جهازك، وهتفضل ظاهرة لما ترجع.</p>
          <button onClick={start} className="btn btn-ghost mt-2">جولة جديدة</button>
        </div>
      ) : null}
    </div>
  );
}
