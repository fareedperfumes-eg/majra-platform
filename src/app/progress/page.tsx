import type { Metadata } from "next";
import { WeaknessPanel } from "@/components/local/WeaknessPanel";
import { ar } from "@/lib/ar";
import { MIN_TOPIC_QUESTIONS } from "@/lib/quiz";

export const metadata: Metadata = {
  title: "تحليل نقاط الضعف",
  description:
    "تحليل نقاط الضعف من نتائج امتحاناتك المحفوظة على الجهاز: الإصابة لكل موضوع، والمواضيع الأضعف أولًا، بلا تخمين.",
};

export default function ProgressPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">التقدّم</p>
        <h1 className="section-title mt-1">تحليل نقاط الضعف</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          كل سؤال في الامتحان مربوط بموضوعه، وكل جولة بتتحفظ على جهازك. الصفحة دي بتجمع إجاباتك على
          مستوى الموضوع وترتبها من الأضعف. الموضوع اللي عليه أقل من {ar(MIN_TOPIC_QUESTIONS)} أسئلة بيتكتب عليه «محتاج أسئلة
          أكتر» بدل ما يتحسب ضعيف من غير دليل.
        </p>
      </header>
      <WeaknessPanel />
    </div>
  );
}
