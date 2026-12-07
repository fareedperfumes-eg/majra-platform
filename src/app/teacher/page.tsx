import type { Metadata } from "next";
import topicsRaw from "@/data/topics-index.json";
import { TeacherStudio } from "@/components/local/TeacherStudio";

export const metadata: Metadata = {
  title: "شاشة المدرّس",
  description:
    "أضف محاضرة أو سؤال اختيار من متعدد على جهازك: العنوان والموضوع والنص والاختيارات والإجابة والشرح. وضع محلي بلا خادم.",
};

type Row = { id: string; ar: string };

export default function TeacherPage() {
  const topics = (topicsRaw as unknown as Row[]).map((t) => ({ id: t.id, ar: t.ar }));
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">المدرّس</p>
        <h1 className="section-title mt-1">شاشة المدرّس</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          تضيف محاضرة أو سؤال اختيار من متعدد على جهازك: الموضوع، النص، الاختيارات، الإجابة الصح
          والشرح. كل حقل مطلوب، والنموذج بيرفض الحفظ لو ناقص. المحتوى بيتحفظ محلي وما بيوصلش لطالب تاني
          من غير خادم.
        </p>
      </header>
      <TeacherStudio topics={topics} />
    </div>
  );
}
