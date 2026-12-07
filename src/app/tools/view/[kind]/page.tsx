import type { Metadata } from "next";
import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import ids from "@/data/legacy-ids.json";
import { LegacyIdViewer } from "@/components/interactive/LegacyIdViewer";
import { viewByKind, legacyViews } from "@/data/legacyViews";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

type Item = { id: string; label: string; h1: string };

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
  // مش كل معرّف في الفهرس له ملف بيانات في المصدر. بنعرض اللي ملفه موجود بس،
  // وبنقول للمستخدم كام واحد مش موجود — بدل ما الصفحة تطلب ملف وتاخد 404.
  const all = ((ids as unknown as Record<string, Item[]>)[kind] ?? []).map((item) => ({ id: item.id, label: item.label }));
  const hasData = (id: string) => {
    const dir = path.join(process.cwd(), "public", "legacy", "data");
    try {
      return fs.readdirSync(dir).some((f) => f.startsWith(`topic-${id}`) && f.endsWith(".js"));
    } catch {
      return false;
    }
  };
  const withData = all.filter((item) => hasData(item.id));
  const items = withData.length ? withData : all;
  const missing = all.length - items.length;

  return (
    <article className="space-y-4">
      <header>
        <p className="eyebrow">
          <Link href="/tools/" className="hover:text-accent">الأدوات</Link> · بالمعرّف
        </p>
        <h1 className="section-title mt-1">{spec.title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">{spec.blurb}</p>
        {missing > 0 ? (
          <p className="mt-2 rounded-md border border-majra-gold/50 bg-surface-2 px-3 py-2 text-[11px] leading-6 text-muted">
            {items.length} معرّفًا له بيانات في المصدر. و{missing} معرّفًا مسجّلين في فهرس النسخة القديمة
            بس ملف بياناتهم مش موجود — مش معروضين هنا، ومش بنخترع لهم بيانات. عرض مستويات الموضوع ليهم
            غير متاح.
          </p>
        ) : null}
        <p className="mt-2 text-[11px] text-muted">
          {items.length} معرّفًا متحقَّقًا من بيانات النسخة القديمة. المعرّف بيتبعت للصفحة بالبارامتر{" "}
          <span className="font-mono" dir="ltr">?{spec.param}=</span> اللي بتقرأه فعلًا.
        </p>
      </header>
      <LegacyIdViewer base={`${BASE}/legacy/${spec.file}`} param={spec.param} items={items} label={spec.label} />
    </article>
  );
}
