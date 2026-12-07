import type { Metadata } from "next";
import { courses } from "@/data/courses";
import { AdminPanel } from "@/components/local/AdminPanel";

export const metadata: Metadata = {
  title: "شاشة الأدمن",
  description:
    "لوحة إدارة محلية: الحساب على الجهاز، حالة الكورسات، سجلات الاشتراكات، وأرقام المحتوى — بلا خادم وبلا دفع.",
};

export default function AdminPage() {
  const list = courses.map((c) => ({ id: c.id, ar: c.ar }));
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">الإدارة</p>
        <h1 className="section-title mt-1">شاشة الأدمن</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          الحساب اللي على الجهاز، حالة كل كورس، سجلات الاشتراكات، وأرقام المحتوى المحلي. كل حاجة هنا
          محلية: مفيش قاعدة بيانات طلبة، ومفيش بوابة دفع، ومفيش نشر على الموقع من الشاشة دي.
        </p>
      </header>
      <AdminPanel courses={list} />
    </div>
  );
}
