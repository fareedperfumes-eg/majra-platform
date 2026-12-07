import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { sceneBySlug, scenes } from "@/data/lab3d";
import { LegacyFrame } from "@/components/interactive/LegacyFrame";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function generateStaticParams() {
  return scenes.map((scene) => ({ name: scene.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  const { name } = await params;
  const scene = sceneBySlug(name);
  return scene ? { title: scene.title, description: scene.blurb } : { title: "مشهد" };
}

export default async function ScenePage({ params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const scene = sceneBySlug(name);
  if (!scene) notFound();
  const full = `${BASE}/legacy/design/${scene.file}`;
  return (
    <article className="space-y-4">
      <header>
        <p className="eyebrow"><Link href="/lab3d/" className="hover:text-accent">ثلاثة أبعاد</Link></p>
        <h1 className="section-title mt-1">{scene.title}</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">{scene.blurb}</p>
        <p className="mt-2 text-[12px] text-muted">
          <a href={full} className="link-underline">افتح المشهد في صفحة كاملة</a>
        </p>
      </header>
      <LegacyFrame src={full} title={scene.title} minHeight={560} maxHeight={900} />
    </article>
  );
}
