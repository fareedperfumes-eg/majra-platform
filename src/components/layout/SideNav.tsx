"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { sections } from "@/data/nav";

export function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname() || "/";
  const matches = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href.replace(/\/$/, ""));
  // Only the most specific match is active: /lessons/manning-equation must not light up
  // both "ابدأ رحلتك" and "المسارات التعليمية".
  const activeHref =
    sections
      .map((item) => item.href)
      .filter((href) => matches(href))
      .sort((a, b) => b.length - a.length)[0] ?? null;

  return (
    <nav aria-label="أقسام المنصة" className="text-sm">
      <p className="mb-3 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-muted">
        أقسام المنصة
      </p>
      <ul className="space-y-1">
        {sections.map((item, index) => {
          const active = item.href === activeHref;
          const number = String(index + 1).padStart(2, "0");
          const base =
            "group flex items-center gap-3 rounded-md px-3 py-2 transition-colors";
          /* كل بند بيفتح صفحة — مفيش بند ساكت ولا شارة «قيد الإنشاء».
             الحارس في src/data/nav.ts بيفشّل البناء لو بند مالوش مسار. */
          return (
            <li key={item.id}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={`${base} ${
                  active
                    ? "bg-brand text-on-brand"
                    : "text-ink hover:bg-surface-2 hover:text-accent-strong"
                }`}
              >
                <span
                  className={`num font-mono text-[10px] ${
                    active ? "text-majra-aqua" : "text-muted/70"
                  }`}
                >
                  {number}
                </span>
                <span className="flex-1 font-semibold">{item.label}</span>
                {active ? (
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-majra-gold" />
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
