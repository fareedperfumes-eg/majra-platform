import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { simBySlug, sims } from "@/data/sims";
import { LegacyFrame } from "@/components/interactive/LegacyFrame";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function generateStaticParams() {
  return sims.map((sim) => ({ slug: sim.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const sim = simBySlug(slug);
  return sim ? { title: sim.title, description: sim.blurb } : { title: "محاكاة" };
}

export default async function SimPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sim = simBySlug(slug);
  if (!sim) notFound();
  const full = `${BASE}/legacy/sims/${sim.slug}.html`;
  return (
    <article className="space-y-4">
      <header>
        <p className="eyebrow">
          <Link href="/sims/" className="hover:text-accent">المحاكيات</Link> · <span className="font-mono" dir="ltr">{sim.n}</span>
        </p>
        <h1 className="section-title mt-1">{sim.title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">{sim.blurb}</p>
        <p className="mt-2 text-[12px] text-muted">
          <a href={full} className="link-underline">افتح المحاكاة في صفحة كاملة</a>
        </p>
      </header>
      <LegacyFrame src={full} title={sim.title} minHeight={900} />
    </article>
  );
}
