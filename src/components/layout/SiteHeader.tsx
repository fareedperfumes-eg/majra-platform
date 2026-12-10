"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BrandMark } from "./BrandMark";
import { SideNav } from "./SideNav";
import { ThemeToggle } from "./ThemeToggle";
import { moreNav, primaryNav } from "@/data/nav";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname() || "/";
  const activeHref =
    primaryNav
      .map((item) => item.href)
      .filter((href): href is string => Boolean(href) && pathname.startsWith(href as string))
      .sort((a, b) => b.length - a.length)[0] ?? null;

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-shell items-center gap-3 px-4 md:px-6">
        <Link href="/" className="flex items-center gap-3" aria-label="مَجْرَى · الصفحة الرئيسية">
          <BrandMark size={42} />
          <span className="leading-tight">
            <span className="block font-display text-xl font-extrabold tracking-tight text-ink">
              مَجْرَى
            </span>
            <span className="hidden whitespace-nowrap font-mono text-[9.5px] tracking-[0.12em] text-muted xl:block" dir="ltr">
              MAJRA | Irrigation &amp; Hydraulics
            </span>
          </span>
        </Link>

        <span className="mx-2 hidden h-8 w-px bg-line lg:block" aria-hidden />
        <p className="hidden whitespace-nowrap text-xs font-semibold text-muted 2xl:block">من الفكرة إلى التطبيق</p>

        <nav aria-label="التنقل الرئيسي" className="ms-auto hidden items-center gap-0.5 lg:flex">
          {primaryNav.map((item) => {
            const active = item.href === activeHref;
            return (
              <Link
                key={item.id}
                href={item.href!}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap rounded-md px-2.5 py-2 text-[13px] font-semibold transition-colors ${
                  active ? "bg-surface-2 text-accent-strong" : "text-ink hover:bg-surface-2"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          {moreNav.length ? (
            <details className="relative">
              <summary className="cursor-pointer list-none whitespace-nowrap rounded-md px-2.5 py-2 text-[13px] font-semibold text-ink transition-colors hover:bg-surface-2">
                المزيد
              </summary>
              <div className="absolute end-0 z-50 mt-2 w-48 rounded-xl border border-line bg-surface p-1 shadow-lg">
                {moreNav.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href!}
                    prefetch={false}
                    className="block rounded-md px-3 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-2"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </details>
          ) : null}
        </nav>

        <div className="ms-auto flex items-center gap-2 md:ms-2">
          <ThemeToggle />
          <Link href="/lessons/manning-equation/" className="btn-primary hidden whitespace-nowrap xl:inline-flex">
            ابدأ رحلتك
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label="قائمة الأقسام"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-line bg-surface text-ink lg:hidden"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
              {open ? (
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              ) : (
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {open ? (
        <div id="mobile-nav" className="border-t border-line bg-surface lg:hidden">
          <div className="mx-auto max-w-shell px-4 py-4">
            <SideNav onNavigate={() => setOpen(false)} />
          </div>
        </div>
      ) : null}
    </header>
  );
}
