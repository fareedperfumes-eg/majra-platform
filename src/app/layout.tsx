import type { Metadata, Viewport } from "next";
import "katex/dist/katex.min.css";
import "@/styles/globals.css";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SideNav } from "@/components/layout/SideNav";

export const metadata: Metadata = {
  title: {
    default: "مَجْرَى | هندسة الري والهيدروليكا",
    template: "%s · مَجْرَى | هندسة الري والهيدروليكا",
  },
  description:
    "مَجْرَى: منصة عربية لهندسة الري والهيدروليكا — مسارات ودروس بمعادلات ومثال محلول، حاسبات مهندسية، ومكتبة مصادر، وكل سطر معلومة مربوط بمصدره.",
  applicationName: "مَجْرَى | هندسة الري والهيدروليكا",
  keywords: ["هندسة", "ري", "هيدروليكا", "مَجْرَى", "تعليم هندسي"],
};

export const viewport: Viewport = {
  themeColor: "#0B1F33",
  width: "device-width",
  initialScale: 1,
};

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const themeInit = `(function(){try{var q=new URLSearchParams(location.search).get("skin");var sk=q||localStorage.getItem("majra:skin")||"majra";var root=document.documentElement;root.dataset.skin=sk;if(sk==="custom"){var c=JSON.parse(localStorage.getItem("majra:custom")||"null");if(c){var f=function(h){var n=parseInt(h.replace("#",""),16);return [(n>>16)&255,(n>>8)&255,n&255].join(" ");};var put=function(k,v){root.style.setProperty(k,v);root.style.setProperty(k+"-rgb",f(v));};put("--accent",c.accent);put("--page",c.page);put("--ink",c.ink);put("--surface",c.surface);if(c.font){var fs=c.font==="tajawal"?"\"Tajawal\", system-ui, sans-serif":c.font==="system"?"system-ui, sans-serif":"\"Cairo\", system-ui, sans-serif";root.style.setProperty("--font-arabic",fs);root.style.setProperty("--font-display",fs);}}}var t=localStorage.getItem("majra:theme");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}document.documentElement.dataset.theme=t;}catch(e){document.documentElement.dataset.theme="light";}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        {["ibmplexsansarabic-400-arabic.woff2", "notokufiarabic-400-arabic.woff2", "readexpro-400-arabic.woff2"].map((f) => (
          <link key={f} rel="preload" href={`${basePath}/fonts/${f}`} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
        <link rel="icon" href={`${basePath}/icon.svg`} type="image/svg+xml" />
        <link rel="icon" href={`${basePath}/icon-192.png`} sizes="192x192" type="image/png" />
        <link rel="apple-touch-icon" href={`${basePath}/apple-touch-icon.png`} />
        <meta property="og:image" content={`https://fareedperfumes-eg.github.io${basePath}/og.png`} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-ink"
        >
          تخطَّ إلى المحتوى
        </a>
        <SiteHeader />
        <div className="mx-auto flex max-w-shell gap-6 px-4 pt-6 md:px-6">
          <aside className="hidden w-[252px] shrink-0 lg:block">
            <div className="sticky top-[88px] space-y-4">
              <div className="card p-4">
                <SideNav />
              </div>
              <div className="card p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
                  المرحلة الأولى
                </p>
                <ul className="mt-2 space-y-1.5 text-[11px] leading-5 text-muted">
                  <li className="flex gap-2">
                    <span className="text-accent">✓</span> هوية وتوكنز في ملف واحد
                  </li>
                  <li className="flex gap-2">
                    <span className="text-accent">✓</span> نموذج محتوى Prisma كامل
                  </li>
                  <li className="flex gap-2">
                    <span className="text-accent">✓</span> ثلاث حاسبات مختبَرة
                  </li>
                  <li className="flex gap-2">
                    <span className="text-accent">✓</span> درس نموذجي بخمس تبويبات
                  </li>
                  <li className="flex gap-2">
                    <span className="text-muted">○</span> تصدير ثابت بلا سيرفر
                  </li>
                </ul>
              </div>
            </div>
          </aside>
          <main id="main" className="min-w-0 flex-1 pb-10">
            {children}
          </main>
        </div>
        <SiteFooter />
      </body>
    </html>
  );
}
