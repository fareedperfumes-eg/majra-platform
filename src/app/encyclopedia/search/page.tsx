import type { Metadata } from "next";
import Link from "next/link";
import { EncSearch } from "@/components/encyclopedia/EncSearch";
import { encyclopediaStats } from "@/data/encyclopedia";
import { ar } from "@/lib/ar";

export const metadata: Metadata = {
  title: "بحث الموسوعة",
  description: "بحث في كل بطاقات الموسوعة الهندسية، يوصل للبطاقة برابطها العميق.",
};

export default function EncyclopediaSearchPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">
          <Link href="/encyclopedia/" className="hover:text-accent">الموسوعة</Link> · بحث
        </p>
        <h1 className="section-title mt-1">بحث في الموسوعة</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          {ar(encyclopediaStats.cards)} بطاقة في {ar(encyclopediaStats.volumes)} مجلدات. البحث بيمشي على
          العنوان والجسم، وكل نتيجة بتفتح البطاقة نفسها في فصلها.
        </p>
      </header>
      <EncSearch />
    </div>
  );
}
