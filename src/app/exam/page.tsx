import type { Metadata } from "next";
import { ExamRunner } from "@/components/exam/ExamRunner";

export const metadata: Metadata = {
  title: "الامتحانات",
  description: "بنك أسئلة مَجْرَى: ٩٩١ سؤال اختيار من متعدد بتصحيح وشرح، ونتيجة محفوظة على جهازك.",
};

export default function ExamPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">الامتحانات</p>
        <h1 className="section-title mt-1">بنك الأسئلة</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          ٩٩١ سؤالًا اختيار من متعدد، من فهرس الأسئلة نفسه. كل سؤال له إجابة صحيحة واحدة وشرح
          بيقول ليه. التصحيح بيحصل قدامك، والنتيجة بتتحفظ على جهازك.
        </p>
      </header>
      <ExamRunner />
    </div>
  );
}
