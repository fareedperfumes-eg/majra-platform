"use client";
import { useEffect, useState } from "react";
import { enrolled, isEnrolled, setEnrolled } from "@/lib/local";

export function EnrollButton({ courseId, courseName }: { courseId: string; courseName: string }) {
  const [on, setOn] = useState(false);
  const [count, setCount] = useState(0);

  useEffect(() => {
    setOn(isEnrolled(courseId));
    setCount(enrolled().length);
  }, [courseId]);

  return (
    <div className="card flex flex-wrap items-center gap-3 p-3">
      <button
        className={on ? "rounded-md border border-line bg-surface px-3 py-2 text-[12px] font-bold text-ink" : "btn-primary"}
        onClick={() => {
          const next = setEnrolled(courseId, !on);
          setOn(!on);
          setCount(next.length);
        }}
      >
        {on ? "إلغاء التسجيل في الكورس" : `سجّلني في كورس ${courseName}`}
      </button>
      <p className="text-[11px] text-muted">
        {on ? "إنت مسجّل في الكورس ده (محلي)." : "التسجيل محلي على الجهاز، بلا حساب على خادم وبلا دفع."}{" "}
        عندك <span className="num font-bold text-ink">{count}</span> كورس مسجّل.
      </p>
    </div>
  );
}
