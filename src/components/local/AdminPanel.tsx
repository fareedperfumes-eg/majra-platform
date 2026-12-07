"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LocalBanner } from "./LocalBanner";
import { formatDateAr } from "@/lib/format";
import {
  admin,
  completedLessons,
  enrolled,
  examHistory,
  getAccount,
  isSignedIn,
  saveAdmin,
  teacher,
  uid,
  type LocalAdmin,
} from "@/lib/local";

type Course = { id: string; ar: string };

export function AdminPanel({ courses }: { courses: Course[] }) {
  const [data, setData] = useState<LocalAdmin>({ published: {}, subscriptions: [] });
  const [account, setAccount] = useState<{ name: string; email: string; createdAt: string } | null>(null);
  const [signed, setSigned] = useState(false);
  const [counts, setCounts] = useState({ enrolled: 0, lessons: 0, exams: 0, lectures: 0, questions: 0 });
  const [student, setStudent] = useState("");
  const [plan, setPlan] = useState("شهري");
  const [start, setStart] = useState(new Date().toISOString().slice(0, 10));
  const [end, setEnd] = useState(new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10));
  const [msg, setMsg] = useState("");

  const refresh = () => {
    setData(admin());
    const a = getAccount();
    setAccount(a ? { name: a.name, email: a.email, createdAt: a.createdAt } : null);
    setSigned(isSignedIn());
    const t = teacher();
    setCounts({
      enrolled: enrolled().length,
      lessons: completedLessons().length,
      exams: examHistory().length,
      lectures: t.lectures.length,
      questions: t.questions.length,
    });
  };

  useEffect(() => {
    refresh();
  }, []);

  const persist = (next: LocalAdmin) => {
    setData(next);
    saveAdmin(next);
  };

  const addSub = () => {
    if (student.trim().length < 2) return setMsg("اكتب اسم الطالب.");
    if (!start || !end || end < start) return setMsg("تاريخ النهاية لازم يكون بعد البداية.");
    persist({
      ...data,
      subscriptions: [
        { id: uid(), student: student.trim(), plan, start, end, status: "نشط" },
        ...data.subscriptions,
      ],
    });
    setStudent("");
    setMsg("اتضاف سجل اشتراك محلي (مفيش دفع اتحصّل).");
  };

  const published = (id: string) => data.published[id] !== false;

  return (
    <div className="space-y-4">
      <LocalBanner what="لوحة الأدمن دي محلية: بتدير الحساب اللي على الجهاز ده ومحتواه، مش قاعدة بيانات طلبة." />

      <section className="grid gap-3 md:grid-cols-4">
        {[
          ["حسابات على الجهاز", signed || account ? 1 : 0],
          ["كورسات مسجّلة", counts.enrolled],
          ["دروس مكتملة", counts.lessons],
          ["جولات امتحان", counts.exams],
        ].map(([label, value]) => (
          <div key={String(label)} className="card p-4">
            <p className="text-[11px] text-muted">{label}</p>
            <p className="num font-display text-2xl font-bold text-ink">{value}</p>
          </div>
        ))}
      </section>

      <section className="card p-4">
        <p className="text-[12px] font-bold text-ink">الطلبة</p>
        {account ? (
          <ul className="mt-2 space-y-1 text-[11px] text-muted">
            <li className="flex flex-wrap justify-between gap-2 rounded-md border border-line px-2 py-1.5">
              <span className="font-bold text-ink">{account.name}</span>
              <span dir="ltr">{account.email || "غير مذكور"}</span>
              <span className="num">{formatDateAr(account.createdAt)}</span>
              <span>{signed ? "داخل الآن" : "خارج"}</span>
            </li>
          </ul>
        ) : (
          <p className="mt-2 text-[11px] leading-6 text-muted">
            مفيش حساب على الجهاز ده.{" "}
            <Link href="/account/" className="font-bold text-accent-strong hover:underline">اعمل حساب محلي</Link>{" "}
            وبيظهر هنا.
          </p>
        )}
        <p className="mt-2 text-[10px] leading-6 text-muted">
          الطلبة الحقيقيون محتاجين قاعدة بيانات وخادم؛ الشاشة دي بتعرض اللي موجود فعلًا على المتصفح ده،
          ومش بتخترع أسماء.
        </p>
      </section>

      <section className="card p-4">
        <p className="text-[12px] font-bold text-ink">الكورسات</p>
        <ul className="mt-2 space-y-1">
          {courses.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line px-2 py-1.5 text-[11px]">
              <Link href={`/courses/${c.id}/`} className="font-bold text-ink hover:text-accent-strong">{c.ar}</Link>
              <span className="text-muted">{published(c.id) ? "ظاهر" : "مخفي محليًا"}</span>
              <button
                className="rounded-md border border-line bg-surface px-2 py-1 font-bold text-ink"
                onClick={() => persist({ ...data, published: { ...data.published, [c.id]: !published(c.id) } })}
              >
                {published(c.id) ? "اخفيه" : "أظهره"}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[10px] leading-6 text-muted">
          الإخفاء هنا تسجيل محلي على جهازك، مش نشر ولا إلغاء نشر على الموقع.
        </p>
      </section>

      <section className="card p-4">
        <p className="text-[12px] font-bold text-ink">الاشتراكات</p>
        <div className="mt-3 grid gap-2 md:grid-cols-4">
          <input value={student} onChange={(e) => setStudent(e.target.value)} placeholder="اسم الطالب" className="rounded-lg border border-line bg-surface px-3 py-2 text-[12px] text-ink" />
          <select value={plan} onChange={(e) => setPlan(e.target.value)} className="rounded-lg border border-line bg-surface px-3 py-2 text-[12px] text-ink">
            <option>شهري</option>
            <option>ربع سنوي</option>
            <option>سنوي</option>
          </select>
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="rounded-lg border border-line bg-surface px-3 py-2 text-[12px] text-ink" />
          <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="rounded-lg border border-line bg-surface px-3 py-2 text-[12px] text-ink" />
        </div>
        <p className="mt-2 text-[11px] text-muted">
          المدة: <span className="font-bold text-ink">{formatDateAr(start)}</span> إلى{" "}
          <span className="font-bold text-ink">{formatDateAr(end)}</span>
        </p>
        <button className="btn-primary mt-3" onClick={addSub}>أضف سجل اشتراك</button>
        {msg ? <p className="mt-2 text-[11px] font-bold text-accent-strong">{msg}</p> : null}
        <ul className="mt-3 space-y-1">
          {data.subscriptions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line px-2 py-1.5 text-[11px]">
              <span className="font-bold text-ink">{s.student}</span>
              <span className="text-muted">{s.plan}</span>
              <span className="num text-muted">{formatDateAr(s.start)} ← {formatDateAr(s.end)}</span>
              <span className={s.status === "نشط" ? "text-accent-strong" : "text-muted"}>{s.status}</span>
              <button
                className="rounded-md border border-line bg-surface px-2 py-1 font-bold text-ink"
                onClick={() =>
                  persist({
                    ...data,
                    subscriptions: data.subscriptions.map((x) =>
                      x.id === s.id ? { ...x, status: x.status === "نشط" ? "ملغي" : "نشط" } : x,
                    ),
                  })
                }
              >
                {s.status === "نشط" ? "ألغِ" : "رجّع"}
              </button>
            </li>
          ))}
          {data.subscriptions.length === 0 ? (
            <li className="text-[11px] text-muted">مفيش سجلات اشتراك لسه.</li>
          ) : null}
        </ul>
        <p className="mt-2 text-[10px] leading-6 text-muted">
          السجل ده توثيق محلي لحالة اشتراك، ومفيش فيه أي دفع ولا بوابة دفع. الاشتراكات الحقيقية محتاجة
          خادم وبوابة دفع.
        </p>
      </section>

      <section className="card p-4 text-[11px] leading-7 text-muted">
        <p className="font-bold text-ink">محتوى المدرّس على الجهاز</p>
        <p className="mt-1">
          {counts.lectures === 0 && counts.questions === 0
            ? "مفيش محاضرات ولا أسئلة على الجهاز لحد الآن."
            : `${counts.lectures === 0 ? "مفيش محاضرات" : counts.lectures === 1 ? "محاضرة واحدة" : counts.lectures + " محاضرات"} و${
                counts.questions === 0 ? "مفيش أسئلة" : counts.questions === 1 ? "سؤال واحد" : counts.questions + " أسئلة"
              }`}{" "}
          من شاشة المدرّس.{" "}
          <Link href="/teacher/" className="font-bold text-accent-strong hover:underline">افتح شاشة المدرّس</Link>
        </p>
      </section>
    </div>
  );
}
