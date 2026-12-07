import type { Metadata } from "next";
import SearchClient from "@/components/search/SearchClient";

export const metadata: Metadata = {
  title: "البحث",
  description: "بحث واحد في كل محتوى مَجْرَى: الموضوعات والمسرد والمنهج والمجلدات والمراجع وبنك الأسئلة.",
};

export default function SearchPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">البحث</p>
        <h1 className="section-title mt-1">ابحث في مَجْرَى</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          فهرس واحد يغطي ١٬٢٣٧ مدخلًا: ١٥٨ موضوعًا، و٤٣٦ مصطلحًا في المسرد، و٢٤ سلسلة و١٢ مسارًا،
          و١٠ مجلدات، و٤٣٣ مرجعًا، و١٥٨ موضوعًا في بنك الأسئلة، و٦ دروس. البحث يجري في متصفحك على
          الفهرس المحمَّل، فلا يحتاج خادمًا ولا يرسل كلماتك إلى أي جهة.
        </p>
      </header>
      <SearchClient />
      <p className="text-[11px] leading-6 text-muted">
        المصدر: <code dir="ltr">public/data/search.json</code> — مولَّد آليًا من{" "}
        <code dir="ltr">src/data</code> و<code dir="ltr">content/references.json</code> و
        <code dir="ltr">public/data/exam.json</code> بأمر <code dir="ltr">node scripts/build-search.mjs</code>.
      </p>
    </div>
  );
}
