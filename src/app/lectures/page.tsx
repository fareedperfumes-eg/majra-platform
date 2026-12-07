import type { Metadata } from "next";
import topics from "@/data/topics-index.json";
import specialties from "@/data/specialties.json";
import { ar } from "@/lib/ar";
import LecturesClient, { type LectureItem } from "@/components/lectures/LecturesClient";

export const metadata: Metadata = {
  title: "المحاضرات",
  description: "الدروس مرتبة، ومنها تبدأ أو تكمل من حيث توقفت.",
};

type Topic = { id: string; track: string; ar: string; en: string; levels: number; questions: number };

export default function LecturesPage() {
  const names = new Map(specialties.map((s) => [s.id, s.ar]));
  const items: LectureItem[] = (topics as Topic[])
    .map((t) => ({
      id: t.id,
      ar: t.ar,
      en: t.en,
      track: t.track,
      trackAr: names.get(t.track) ?? t.track,
      levels: t.levels,
      questions: t.questions,
    }))
    .sort((a, b) => a.trackAr.localeCompare(b.trackAr, "ar") || a.ar.localeCompare(b.ar, "ar"));

  // العدّاد من نفس المصفوفة: مفيش رقم مكتوب بإيد في القالب.
  const byTrack = new Map<string, number>();
  for (const i of items) byTrack.set(i.track, (byTrack.get(i.track) ?? 0) + 1);
  const tracks = [...byTrack.entries()]
    .map(([id, n]) => ({ id, ar: names.get(id) ?? id, n }))
    .sort((a, b) => b.n - a.n);
  const total = tracks.reduce((a, t) => a + t.n, 0);
  if (total !== items.length) throw new Error(`عدد المحاضرات ${items.length} لا يساوي مجموع الفلاتر ${total}`);

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">المحاضرات</p>
        <h1 className="section-title mt-1">كل درس هنا محاضرة</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          {ar(items.length)} محاضرة نصية، كل واحدة بمستوياتها ومخططاتها ومعادلاتها وأسئلتها. الفيديو
          يحتاج استضافة، والمكان محفوظ له.
        </p>
      </header>
      <LecturesClient items={items} tracks={tracks} />
    </div>
  );
}
