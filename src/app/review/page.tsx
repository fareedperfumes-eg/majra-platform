import type { Metadata } from "next";
import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import ReviewRunner from "@/components/review/ReviewRunner";
import { ar } from "@/lib/ar";

type ReviewDoc = {
  total_cards: number;
  skipped: { no_evidence: number; no_page: number };
  items: {
    id: string;
    vol: string;
    chapter: string;
    type: string;
    front: string;
    back: string;
    evidence_kind: "quote" | "visual";
    evidence: string;
    source_ref: string;
    href: string;
  }[];
};

const doc = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "public/data/review-cards.json"), "utf8"),
) as ReviewDoc;

export const metadata: Metadata = {
  title: "بطاقات المراجعة",
  description: `${ar(doc.total_cards)} بطاقة مراجعة، كل واحدة أصلها بطاقة موسوعة باقتباسها ومرجع صفحتها، بتكرار متباعد على جهازك.`,
};

export default function ReviewPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">بطاقات المراجعة</p>
        <h1 className="section-title mt-1">
          {ar(doc.total_cards)} بطاقة، كل واحدة بدليلها ومرجع صفحتها
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          البطاقة هنا مش سؤال مؤلَّف: هي بطاقة موسوعة عندها اقتباس من الصفحة أو مراجعة بصرية مسجّلة، ومرجع
          صفحتها مكتوب تحتها. المراجعة بتتجدول على جهازك، ومفيش بطاقة بتدخل من غير دليل — البوابة بترفض أي
          بطاقة بلا دليل أو بدليل مش مطابق للأصل.
        </p>
        <p className="mt-2 max-w-3xl text-[12px] leading-7 text-muted">
          من {ar(doc.total_cards + doc.skipped.no_evidence + doc.skipped.no_page)} بطاقة في الموسوعة،{" "}
          {ar(doc.skipped.no_evidence)} بطاقة لسه بلا دليل مقروء من الصفحة و{ar(doc.skipped.no_page)} بلا مرجع
          صفحة — دول مش داخلين المراجعة، ومسجّلين في <code dir="ltr">public/data/review-cards.json</code> تحت
          <code dir="ltr">skipped</code>.
        </p>
      </header>

      <ReviewRunner items={doc.items} />

      <p className="text-[11px] leading-7 text-muted">
        الجدولة محفوظة على المتصفح، زي بقية الوضع المحلي على المنصة:{" "}
        <Link href="/status/" className="font-bold text-accent-strong hover:underline">
          اللي بيبقى حقيقي بسيرفر
        </Link>
        . ولو مسحت بيانات المتصفح، الجدول بيروح — الحساب على خادم هو اللي يخلّيه يمشي معاك على أي جهاز.
      </p>
    </div>
  );
}
