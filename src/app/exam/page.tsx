import type { Metadata } from "next";
import Link from "next/link";
import { ExamRunner } from "@/components/exam/ExamRunner";
import counts from "@/data/counts.json";
import { ar } from "@/lib/ar";

export const metadata: Metadata = {
  title: "الامتحانات",
  description: `بنك أسئلة مَجْرَى: ${ar(counts.exam.questions)} سؤال اختيار من متعدد بتصحيح وشرح، ونتيجة محفوظة على جهازك.`,
};

export default function ExamPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">الامتحانات</p>
        <h1 className="section-title mt-1">بنك الأسئلة</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          {ar(counts.exam.questions)} سؤالًا اختيار من متعدد، من فهرس الأسئلة نفسه. كل سؤال له إجابة صحيحة واحدة وشرح
          بيقول ليه. التصحيح بيحصل قدامك، والنتيجة بتتحفظ على جهازك.
        </p>
      </header>
      <p className="text-[12px] leading-7 text-muted">
        البنك الكامل ({ar(counts.exam.bank)} سؤالًا بنصوص إجاباتها) في{" "}
        <Link href="/bank/" className="font-bold text-accent-strong hover:underline">
          بنك الأسئلة
        </Link>
        . الامتحان هنا {ar(counts.exam.questions)} سؤالًا لأن دول اللي ليهم اختيارات في المصدر.
      </p>
      <ExamRunner />
    </div>
  );
}
