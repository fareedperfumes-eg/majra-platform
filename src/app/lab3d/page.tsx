import type { Metadata } from "next";
import Link from "next/link";
import { scenes } from "@/data/lab3d";
import { ar } from "@/lib/ar";

export const metadata: Metadata = {
  title: "المشاهد ثلاثية الأبعاد",
  description: "ستة مشاهد WebGL مكتوبة يدويًا بلا مكتبات: القناة، السد، الطلمبة، البئر، شبكة الري، والصرف.",
};

export default function Lab3DPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">المختبر · ثلاثة أبعاد</p>
        <h1 className="section-title mt-1">{ar(scenes.length)} مشاهد، كل رقم فيها محسوب</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          مشاهد WebGL مكتوبة يدويًا بلا مكتبات ولا صور: القطاع يُرسم على الأبعاد التي تخرج من المعادلة،
          مش على شكل مختار. المشهد بيدور، ولو المتصفح مش بيدعم WebGL بيرسم بديلًا ثنائي الأبعاد بالأرقام نفسها.
        </p>
      </header>
      <ul className="grid gap-2 md:grid-cols-2">
        {scenes.map((scene) => (
          <li key={scene.slug} className="card card-hover px-4 py-3">
            <Link href={`/lab3d/${scene.slug}/`} className="font-display text-[14px] font-bold text-ink hover:text-accent-strong">
              {scene.title}
            </Link>
            <p className="mt-1 text-[11px] leading-6 text-muted">{scene.blurb}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
