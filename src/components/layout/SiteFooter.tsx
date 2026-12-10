import Link from "next/link";
import { BrandMark } from "./BrandMark";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <div className="mx-auto grid max-w-shell gap-8 px-4 py-12 md:grid-cols-[1.4fr_1fr_1fr] md:px-6">
        <div>
          <div className="flex items-center gap-3">
            <BrandMark size={40} />
            <div>
              <p className="font-display text-lg font-extrabold text-ink">مَجْرَى | هندسة الري والهيدروليكا</p>
              <p className="font-mono text-[10px] tracking-[0.16em] text-muted" dir="ltr">
                MAJRA | Irrigation &amp; Hydraulics
              </p>
            </div>
          </div>
          <p className="mt-4 max-w-sm text-sm leading-7 text-muted">
            منصة هندسة عربية: كل سطر معلومة مربوط بمصدره، وكل رقم فيه تحته حساب.
          </p>
        </div>
        <div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-muted">المنصة</p>
          <ul className="space-y-2 text-sm text-ink">
            <li>
              <Link className="link-underline" href="/lessons/">
                المسارات والدروس
              </Link>
            </li>
            <li>
              <Link className="link-underline" href="/calculators/">
                المختبر التفاعلي
              </Link>
            </li>
            <li>
              <Link className="link-underline" href="/library/">
                المكتبة الهندسية
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-shell flex-col gap-2 px-4 py-5 text-xs text-muted md:flex-row md:items-center md:justify-between md:px-6">
          <p>© {new Date().getFullYear()} مَجْرَى · محتوى مؤلَّف داخليًا، والمكتبة المفهرسة تُشار إليها ولا تُنشر.</p>
        </div>
      </div>
    </footer>
  );
}
