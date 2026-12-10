"use client";
import { useEffect, useState } from "react";
import { LocalBanner } from "./LocalBanner";
import { ar } from "@/lib/ar";
import { formatDateAr } from "@/lib/format";
import { saveTeacher, teacher, uid, type LocalTeacher } from "@/lib/local";

/** أقل طول لعنوان المحاضرة ونصها. */
const MIN_TITLE_CHARS = 3;
const MIN_BODY_CHARS = 20;

export function TeacherStudio({ topics }: { topics: { id: string; ar: string }[] }) {
  const [data, setData] = useState<LocalTeacher>({ lectures: [], questions: [] });
  const [lTitle, setLTitle] = useState("");
  const [lTopic, setLTopic] = useState(topics[0]?.id ?? "");
  const [lBody, setLBody] = useState("");
  const [qText, setQText] = useState("");
  const [qOpts, setQOpts] = useState(["", "", "", ""]);
  const [qAns, setQAns] = useState(0);
  const [qExp, setQExp] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    setData(teacher());
  }, []);

  const persist = (next: LocalTeacher) => {
    setData(next);
    saveTeacher(next);
  };

  const addLecture = () => {
    if (lTitle.trim().length < 3 || lBody.trim().length < 20) {
      setMsg(`المحاضرة محتاجة عنوان (${ar(MIN_TITLE_CHARS)} حروف) ونص (${ar(MIN_BODY_CHARS)} حرف على الأقل).`);
      return;
    }
    persist({
      ...data,
      lectures: [
        { id: uid(), title: lTitle.trim(), topic: lTopic, body: lBody.trim(), createdAt: new Date().toISOString() },
        ...data.lectures,
      ],
    });
    setLTitle("");
    setLBody("");
    setMsg("اتضافت المحاضرة محليًا.");
  };

  const addQuestion = () => {
    const opts = qOpts.map((o) => o.trim());
    if (qText.trim().length < 10) return setMsg("نص السؤال قصير.");
    if (opts.filter(Boolean).length < 2) return setMsg("لازم اختيارين على الأقل.");
    if (!opts[qAns]) return setMsg("الإجابة الصح لازم تكون اختيار مكتوب.");
    if (qExp.trim().length < 5) return setMsg("اكتب شرح للإجابة.");
    persist({
      ...data,
      questions: [
        {
          id: uid(),
          text: qText.trim(),
          options: opts.filter(Boolean),
          answer: qAns,
          explain: qExp.trim(),
          topic: lTopic,
          createdAt: new Date().toISOString(),
        },
        ...data.questions,
      ],
    });
    setQText("");
    setQOpts(["", "", "", ""]);
    setQAns(0);
    setQExp("");
    setMsg("اتضاف السؤال محليًا.");
  };

  const topicName = (id: string) => topics.find((t) => t.id === id)?.ar ?? id;

  return (
    <div className="space-y-4">
      <LocalBanner what="محتوى المدرّس هنا بيتحفظ على الجهاز ده، ومش بيوصل لطلبة تانيين." />

      <section className="card p-4">
        <p className="text-[13px] font-bold text-ink">محاضرة جديدة</p>
        <div className="mt-3 space-y-3">
          <input value={lTitle} onChange={(e) => setLTitle(e.target.value)} placeholder="عنوان المحاضرة" className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink" />
          <select value={lTopic} onChange={(e) => setLTopic(e.target.value)} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink">
            {topics.map((t) => (
              <option key={t.id} value={t.id}>{t.ar}</option>
            ))}
          </select>
          <textarea value={lBody} onChange={(e) => setLBody(e.target.value)} rows={5} placeholder="نص المحاضرة" className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] leading-7 text-ink" />
          <button className="btn-primary" onClick={addLecture}>أضف المحاضرة</button>
        </div>
      </section>

      <section className="card p-4">
        <p className="text-[13px] font-bold text-ink">سؤال جديد</p>
        <div className="mt-3 space-y-3">
          <textarea value={qText} onChange={(e) => setQText(e.target.value)} rows={2} placeholder="نص السؤال" className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] leading-7 text-ink" />
          {qOpts.map((o, i) => (
            <label key={i} className="flex items-center gap-2">
              <input type="radio" name="ans" checked={qAns === i} onChange={() => setQAns(i)} />
              <input value={o} onChange={(e) => setQOpts(qOpts.map((x, j) => (j === i ? e.target.value : x)))} placeholder={`اختيار ${i + 1}`} className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink" />
            </label>
          ))}
          <p className="text-[10px] text-muted">الاختيار المعلّم هو الإجابة الصح.</p>
          <textarea value={qExp} onChange={(e) => setQExp(e.target.value)} rows={2} placeholder="شرح الإجابة" className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] leading-7 text-ink" />
          <button className="btn-primary" onClick={addQuestion}>أضف السؤال</button>
        </div>
        {msg ? <p className="mt-2 text-[11px] font-bold text-accent-strong">{msg}</p> : null}
      </section>

      <section className="card p-4">
        <p className="text-[12px] font-bold text-ink">
          محتواي: <span className="num">{data.lectures.length}</span> محاضرة و
          <span className="num">{data.questions.length}</span> سؤال
        </p>
        <ul className="mt-2 space-y-2">
          {data.lectures.map((l) => (
            <li key={l.id} className="rounded-md border border-line p-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[12px] font-bold text-ink">{l.title}</p>
                  <p className="text-[10px] text-muted">{topicName(l.topic)} · <span className="num">{formatDateAr(l.createdAt)}</span></p>
                  <p className="mt-1 text-[11px] leading-6 text-muted">{l.body.slice(0, 160)}{l.body.length > 160 ? "…" : ""}</p>
                </div>
                <button
                  className="rounded-md border border-line bg-surface px-2 py-1 text-[11px] font-bold text-ink"
                  onClick={() => persist({ ...data, lectures: data.lectures.filter((x) => x.id !== l.id) })}
                >
                  امسح
                </button>
              </div>
            </li>
          ))}
          {data.questions.map((q) => (
            <li key={q.id} className="rounded-md border border-line p-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[12px] font-bold text-ink">{q.text}</p>
                  <p className="text-[10px] text-muted">{topicName(q.topic)} · الإجابة: {q.options[q.answer]}</p>
                  <p className="mt-1 text-[11px] leading-6 text-muted">{q.explain}</p>
                </div>
                <button
                  className="rounded-md border border-line bg-surface px-2 py-1 text-[11px] font-bold text-ink"
                  onClick={() => persist({ ...data, questions: data.questions.filter((x) => x.id !== q.id) })}
                >
                  امسح
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
