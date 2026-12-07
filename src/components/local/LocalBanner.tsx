"use client";
import Link from "next/link";

/**
 * شريط الوضع المحلي. بيظهر فوق أي شاشة بتحفظ على الجهاز، ومكتوب فيه بالنص
 * إن البيانات مش على خادم: مفيش حساب حقيقي، ولا دفع، ولا نسخ احتياطي تلقائي.
 */
export function LocalBanner({ what }: { what: string }) {
  return (
    <div className="rounded-md border border-accent/40 bg-accent-soft px-3 py-2 text-[11px] leading-6 text-ink">
      <span className="font-bold">وضع محلي.</span> {what} البيانات محفوظة على المتصفح ده بس، مش على
      خادم: مفيش حساب حقيقي ولا دفع ولا نسخ احتياطي تلقائي.{" "}
      <Link href="/account/" className="font-bold text-accent-strong hover:underline">
        الحساب والنسخة الاحتياطية
      </Link>
    </div>
  );
}
