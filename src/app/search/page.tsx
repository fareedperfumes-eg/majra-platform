import type { Metadata } from "next";
import fs from "node:fs";
import path from "node:path";
import SearchClient from "@/components/search/SearchClient";
import { ar, arCount } from "@/lib/ar";

type Entry = { kind: string };
const searchData = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "public/data/search.json"), "utf8"),
) as { count: number; items: Entry[] };
const kindCount = (kind: string) => searchData.items.filter((i) => i.kind === kind).length;
const bank = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "public/data/bank.json"), "utf8"),
) as { count: number };
const examData = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "public/data/exam.json"), "utf8"),
) as { count: number };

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
          فهرس واحد يغطي {ar(searchData.items.length)} مدخلًا: {ar(kindCount("موضوع"))} موضوعًا،
          و{ar(kindCount("مجلد"))} مجلدًا و{ar(kindCount("فصل"))} فصلًا و{ar(kindCount("صفحة"))} صفحة
          مجلد مفهرسة بالكلمات، و{ar(kindCount("مسرد"))} مصطلحًا في المسرد، و{ar(kindCount("منهج"))} سلسلة
          و{ar(kindCount("مسار"))} مسارًا، و{ar(kindCount("مرجع"))} مرجعًا، و{ar(bank.count)} سؤالًا في بنك
          الأسئلة ({ar(kindCount("امتحان"))} منهم في الفهرس، وكل واحد بيفتح سؤاله)،
          و{arCount(kindCount("درس"), "درس", "دروس", "درسًا")}.
          البحث يجري في متصفحك على الفهرس المحمَّل، فلا يحتاج خادمًا ولا يرسل كلماتك إلى أي جهة.
        </p>
      </header>
      <SearchClient />
      <div className="card p-3 text-[11px] leading-7 text-muted">
        <p className="font-bold text-ink">سجل المصدر</p>
        <ul className="mt-1 space-y-0.5">
          <li>الفهرس: <code dir="ltr">public/data/search.json</code></li>
          <li>من <code dir="ltr">src/data</code> (المنهج · المجلدات · المسرد · الموضوعات · الدروس)</li>
          <li>ومن <code dir="ltr">content/references.json</code> ({ar(kindCount("مرجع"))} مرجعًا) و<code dir="ltr">public/data/exam.json</code> ({ar(examData.count)} سؤالًا)</li>
          <li>يُبنى بالأمر <code dir="ltr">node scripts/build-search.mjs</code> قبل كل نشر.</li>
        </ul>
      </div>
    </div>
  );
}
