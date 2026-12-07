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
      <div className="card p-3 text-[11px] leading-7 text-muted">
        <p className="font-bold text-ink">سجل المصدر</p>
        <ul className="mt-1 space-y-0.5">
          <li>الفهرس: <code dir="ltr">public/data/search.json</code></li>
          <li>من <code dir="ltr">src/data</code> (المنهج · المجلدات · المسرد · الموضوعات · الدروس)</li>
          <li>ومن <code dir="ltr">content/references.json</code> (٤٣٣ مرجعًا) و<code dir="ltr">public/data/exam.json</code> (٩٩١ سؤالًا)</li>
          <li>يُبنى بالأمر <code dir="ltr">node scripts/build-search.mjs</code> قبل كل نشر.</li>
        </ul>
      </div>
    </div>
  );
}
