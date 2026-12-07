import type { Metadata } from "next";
import { courses } from "@/data/courses";
import { lessons } from "@/data/lessons";
import { MyPath, type MyCourse } from "@/components/local/MyPath";

export const metadata: Metadata = {
  title: "مساري",
  description:
    "الكورسات اللي سجّلت فيها على الجهاز، دروسها بالترتيب، نسبة الإنجاز، وزر «كمّل من هنا» على أول درس مش مكتمل. وضع محلي بلا خادم.",
};

export default function MyPage() {
  const list: MyCourse[] = courses.map((c) => ({
    id: c.id,
    ar: c.ar,
    lessons: lessons
      .filter((l) => l.trackId === c.id)
      .map((l) => ({ slug: l.slug, title: l.title, href: `/lesson/${l.slug}/`, draft: !l.published })),
  }));
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">التقدّم</p>
        <h1 className="section-title mt-1">مساري</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          الكورسات اللي سجّلت فيها، دروس كل كورس بالترتيب، ونسبة الإنجاز. «كمّل من هنا» بيفتح أول درس
          لسه ما اكتملش. الإنجاز بيتسجّل من زر «علّم الدرس كمكتمل» جوه الدرس نفسه، وكل حاجة على الجهاز.
        </p>
      </header>
      <MyPath courses={list} />
    </div>
  );
}
