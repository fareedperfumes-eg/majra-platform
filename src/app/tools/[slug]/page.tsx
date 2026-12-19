import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { toolBySlug, tools } from "@/data/tools";
import { LegacyFrame } from "@/components/interactive/LegacyFrame";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function generateStaticParams() {
  return tools.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tool = toolBySlug(slug);
  return tool ? { title: tool.title, description: tool.blurb } : { title: "أداة" };
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = toolBySlug(slug);
  if (!tool) notFound();
  const full = `${BASE}/legacy/${tool.file}`;
  if (tool.newPath) {
    // تحويل: الأداة بقت صفحة جديدة بنفس الوظيفة. الصفحة القديمة باقية في public/legacy كما هي،
    // والرابط ده بيفضل شغال كطريق رجوع لو الجديدة بوّظت حاجة.
    return (
      <article className="space-y-4">
        <meta httpEquiv="refresh" content={`0; url=${BASE}${tool.newPath}`} />
        <header>
          <p className="eyebrow"><Link href="/tools/" className="hover:text-accent">الأدوات</Link></p>
          <h1 className="font-display text-[18px] font-bold text-ink">{tool.title}</h1>
          <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
            الأداة دي بقت في صفحة جديدة على المحرك الحالي. لو مافتتحتش لوحدها،{" "}
            <Link href={tool.newPath} className="link-underline">افتحها من هنا</Link>.
          </p>
          <p className="mt-2 text-[12px] text-muted">
            النسخة القديمة لسه موجودة: <a href={full} className="link-underline">افتح الأداة القديمة</a>
          </p>
        </header>
      </article>
    );
  }
  return (
    <article className="space-y-4">
      <header>
        <p className="eyebrow"><Link href="/tools/" className="hover:text-accent">الأدوات</Link></p>
        <h1 className="sr-only">{tool.title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">{tool.blurb}</p>
        <p className="mt-2 text-[12px] text-muted">
          <a href={full} className="link-underline">افتح الأداة في صفحة كاملة</a>
        </p>
        <p className="mt-2 max-w-3xl rounded-md border border-dashed px-3 py-2 text-[12px] leading-7 text-muted">
          بيانات الأسئلة جوّه الأداة دي من النسخة القديمة للمنصة، ومش متزامنة مع الموسوعة. الأداة شغالة على بياناتها الأصلية زي ما كانت.
        </p>
      </header>
      <LegacyFrame src={full} title={tool.title} minHeight={760} />
    </article>
  );
}
