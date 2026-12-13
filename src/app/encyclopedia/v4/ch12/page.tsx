import type { Metadata } from "next";
import Link from "next/link";

/** الفصل اللي كان اسمه ch12 في المجلد الرابع رقمه الحقيقي ch10 ومكانه قبل الملحقين.
 *  الرابط القديم كان منشور وممكن يكون متشارك، فبيفضل شغّال ويحوّل على الجديد. */
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const TARGET = `${BASE}/encyclopedia/v4/ch10/`;

export const metadata: Metadata = {
  title: "الفصل اتنقل",
  robots: { index: false, follow: true },
};

export default function MovedChapter() {
  return (
    <div className="space-y-4">
      <meta httpEquiv="refresh" content={`0;url=${TARGET}`} />
      <p className="eyebrow">المجلد الرابع</p>
      <h1 className="section-title">الفصل ده اتنقل</h1>
      <p className="max-w-2xl text-sm leading-8 text-muted">
        رقم الفصل اتصلح على رقمه في المصدر المطبوع: اللي كان «الثاني عشر» هو العاشر، ومكانه قبل
        الملحقين.
      </p>
      <p>
        <Link href="/encyclopedia/v4/ch10/" className="btn-primary">
          افتح الفصل في مكانه الجديد
        </Link>
      </p>
    </div>
  );
}
