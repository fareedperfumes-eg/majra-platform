import ids from "@/data/legacy-ids.json";

/** صفحات النسخة القديمة اللي بتقرأ معرّفها من الرابط، بالبارامتر الحقيقي لكل واحدة. */
export type LegacyView = { kind: string; file: string; param: string; label: string; title: string; blurb: string; count: number };

const spec: Omit<LegacyView, "count">[] = [
  { kind: "topic", file: "topic.html", param: "topic", label: "الموضوع", title: "صفحة الموضوع الكاملة", blurb: "الدرس والمثال المحلول والامتحان وبنك الأسئلة والخريطة الذهنية." },
  { kind: "episode", file: "episode.html", param: "ep", label: "الحلقة", title: "مشغّل الحلقة القديم", blurb: "مشغّل الحلقة بالنسخة القديمة بملصقها. النص الكامل واختيار الحلقات في صفحة السلاسل الجديدة." },
  { kind: "track", file: "track.html", param: "track", label: "المسار", title: "صفحة المسار القديمة", blurb: "مسار تخصصي بمستوياته وموضوعاته." },
  { kind: "level", file: "level.html", param: "lvl", label: "المستوى", title: "صفحة المستوى القديمة", blurb: "مستوى بفصوله وامتحانه وحد النجاح." },
  { kind: "volume", file: "volume.html", param: "id", label: "المجلد", title: "صفحة المجلد القديمة", blurb: "مجلد ببياناته وفصوله والموضوعات اللي بيغذّيها." },
  { kind: "reference", file: "reference.html", param: "id", label: "المرجع", title: "صفحة المرجع القديمة", blurb: "مرجع من سجل المصادر SRC ببياناته وحالته." },
];

const counts = ids as Record<string, { id: string }[]>;

export const legacyViews: LegacyView[] = spec.map((s) => ({ ...s, count: (counts[s.kind] ?? []).length }));
export const viewByKind = (kind: string) => legacyViews.find((v) => v.kind === kind);
