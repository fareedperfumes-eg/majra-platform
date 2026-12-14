import type { Metadata } from "next";
import Link from "next/link";
import AskArchive from "@/components/ask/AskArchive";
import AskEngine from "@/components/ask/AskEngine";
import { ASK_SUBJECT, OWNER_EMAIL } from "@/data/site";

export const metadata: Metadata = {
  title: "اسأل المهندس",
  description:
    "أرشيف أسئلة هندسية بإجاباتها من بنك أسئلة مَجْرَى، بفلترة وبحث، وطريق لإرسال سؤالك على البريد.",
};

export default function AskPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">اسأل المهندس</p>
        <h1 className="section-title mt-1">اسأل بالعربي، والإجابة من بطاقة في الموسوعة بمصدرها</h1>
        <p className="mt-3 max-w-3xl text-sm leading-8 text-muted">
          الأرشيف تحت فيه أسئلة هندسية حقيقية من بنك أسئلة المنصة (مجموعة المقابلات)، كل سؤال بإجابته
          المختصرة وبرابط الموضوع اللي بيخصه. مفيش سؤال مزوّد بإجابة مخترعة، ومفيش وعد برد حيّ.
        </p>
        <p className="mt-2 max-w-3xl text-[12px] leading-7 text-muted">
          المنصة ستاتيك بلا سيرفر، فمافيش خانة سؤال بتستقبل حاجة. لو عندك سؤال:{" "}
          <a
            href={`mailto:${OWNER_EMAIL}?subject=${encodeURIComponent(ASK_SUBJECT)}`}
            className="font-bold text-accent-strong hover:underline"
          >
            ابعته على البريد
          </a>{" "}
          — الأسئلة بتوصل على البريد، والرد بيظهر هنا في الأرشيف. البريد في مكان واحد في الكود (
          <code dir="ltr">src/data/site.ts</code>) وبيتغيّر من سطر واحد.
        </p>
      </header>

      <p className="rounded-xl border border-line bg-canvas px-4 py-3 text-[12px] leading-7 text-muted">
        <strong>نسخة أولى</strong> — بتختار من الموسوعة وبتعرض النص حرفيًا، وبتقول «مش عندي» لما متلاقيش.
        الدقة في اختيار البطاقة الصح <strong>٦٧٪</strong> وبتتحسّن، ومقاسة على مجموعة اختبار داخلية.
      </p>

      <AskEngine />

      <AskArchive />

      <p className="text-[10px] leading-6 text-muted">
        المصدر: <code dir="ltr">public/data/bank.json</code> — مجموعة <code dir="ltr">interview</code>{" "}
        المنقولة من <code dir="ltr">data/bank-index.js</code>. الإجابة المعروضة هي أول جملتين من
        إجابة المصدر، والسؤال كامل بإجابته الكاملة في{" "}
        <Link href="/bank/" className="font-bold text-accent-strong hover:underline">
          بنك الأسئلة
        </Link>
        .
      </p>
    </div>
  );
}
