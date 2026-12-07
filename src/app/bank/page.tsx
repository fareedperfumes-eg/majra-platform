import type { Metadata } from "next";
import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import BankClient from "@/components/bank/BankClient";
import { ar } from "@/lib/ar";

type Bank = { count: number; items: { g: string; t: string }[] };
const bank = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/data/bank.json"), "utf8")) as Bank;
const exam = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/data/exam.json"), "utf8")) as { count: number };
const byGroup = (g: string) => bank.items.filter((i) => i.g === g).length;
const topicsCount = new Set(bank.items.map((i) => i.t)).size;

export const metadata: Metadata = {
  title: "بنك الأسئلة",
  description: `${ar(bank.count)} سؤالًا بنصوص إجاباتها ومعايير تقييمها، لكل موضوع في المنصة.`,
};

export default function BankPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">بنك الأسئلة</p>
        <h1 className="section-title mt-1">{ar(bank.count)} سؤالًا، كل واحد بإجابته</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          بنك الأسئلة كامل: {ar(byGroup("concept"))} سؤال مفهوم، و{ar(byGroup("interview"))} مقابلة،
          و{ar(byGroup("field"))} ميدان، و{ar(byGroup("calc"))} حساب، و{ar(byGroup("decision"))} قرار — على{" "}
          {ar(topicsCount)} موضوعًا. كل سؤال بنص إجابته النموذجية ومعايير تقييمه، زي ما هي في المصدر.
        </p>
        <p className="mt-2 text-[12px] leading-7 text-muted">
          للامتحان السريع بالاختيار من متعدد:{" "}
          <Link href="/exam/" className="font-bold text-accent-strong hover:underline">
            {ar(exam.count)} سؤالًا في /exam/
          </Link>{" "}
          — دي الأسئلة اللي ليها اختيارات في المصدر. البنك هنا مفتوح النهاية: تسأل نفسك، تكتب، وتقارن
          بإجابة المصدر.
        </p>
      </header>
      <BankClient total={bank.count} />
      <div className="card p-3 text-[11px] leading-7 text-muted">
        <p className="font-bold text-ink">سجل المصدر</p>
        <ul className="mt-1 space-y-0.5">
          <li>
            البيانات: <code dir="ltr">public/data/bank.json</code> — منقولة حرفيًا من{" "}
            <code dir="ltr">rafid/data/bank-index.js</code> (built 2026-12-06)
          </li>
          <li>
            البناء: <code dir="ltr">node scripts/build-bank.mjs</code> — لا تعديل على نص أي سؤال.
          </li>
        </ul>
      </div>
    </div>
  );
}
