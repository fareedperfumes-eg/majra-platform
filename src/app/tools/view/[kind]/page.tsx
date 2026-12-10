import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ids from "@/data/legacy-ids.json";
import { LegacyIdViewer } from "@/components/interactive/LegacyIdViewer";
import { viewByKind, legacyViews } from "@/data/legacyViews";
import { ar } from "@/lib/ar";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

type Item = { id: string; label: string; h1: string; built?: boolean };

export function generateStaticParams() {
  return legacyViews.map((view) => ({ kind: view.kind }));
}

export async function generateMetadata({ params }: { params: Promise<{ kind: string }> }): Promise<Metadata> {
  const { kind } = await params;
  const spec = viewByKind(kind);
  return spec ? { title: spec.title, description: spec.blurb } : { title: "صفحة قديمة" };
}

export default async function LegacyViewPage({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const spec = viewByKind(kind);
  if (!spec) notFound();
  // كل المعرّفات ظاهرة. المبني الأول، بعدين المخطط، وكل واحد فيهم بترتيب بيانات النسخة القديمة.
  // المخطط معناه إن الموضوع متسجل في المنهج وملف محتواه لسه مش موجود — بنعلّمه بدل ما نخفيه.
  const items = ((ids as unknown as Record<string, Item[]>)[kind] ?? [])
    .map((item) => ({ id: item.id, label: item.label, built: item.built }))
    .sort((a, b) => Number(a.built === false) - Number(b.built === false));
  const outline = items.filter((item) => item.built === false).length;

  return (
    <article className="space-y-4">
      <header>
        <p className="eyebrow">
          <Link href="/tools/" className="hover:text-accent">الأدوات</Link> · بالمعرّف
        </p>
        <h1 className="section-title mt-1">{spec.title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">{spec.blurb}</p>
        <p className="mt-2 text-[11px] text-muted">
          {ar(items.length)} معرّفًا متحقَّقًا من بيانات النسخة القديمة. المعرّف بيتبعت للصفحة بالبارامتر{" "}
          <span className="font-mono" dir="ltr">?{spec.param}=</span> اللي بتقرأه فعلًا.
        </p>
      </header>
      {outline > 0 ? (
        <p className="max-w-3xl rounded-md border border-line bg-surface p-3 text-[11px] leading-6 text-muted">
          <span className="font-bold text-ink">من {ar(items.length)} معرّفًا: {ar(items.length - outline)} مبني و{ar(outline)} مخطط.</span>{" "}
          المخطط معناه إن الموضوع متسجل في المنهج ومحتواه لسه مش مكتوب، فصفحته القديمة مش هتلاقي ملف محتوى وتعرض «غير متاح».
          القايمة بتبدأ بالمبني، والمخطط ظاهر ومعلَّم ومش مخفي.
        </p>
      ) : null}
      <LegacyIdViewer base={`${BASE}/legacy/${spec.file}`} param={spec.param} items={items} label={spec.label} />
    </article>
  );
}
