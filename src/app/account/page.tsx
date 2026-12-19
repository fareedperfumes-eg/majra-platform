import type { Metadata } from "next";
import { AccountPanel } from "@/components/local/AccountPanel";
import { ar } from "@/lib/ar";
import { ITER } from "@/lib/local-constants";

export const metadata: Metadata = {
  title: "الحساب المحلي",
  description:
    "حساب محلي على المتصفح: كلمة سر ببصمة PBKDF2 ومفتاح استرجاع، بلا خادم وبلا بريد استرجاع. مع نسخة احتياطية بملف JSON.",
};

export default function AccountPage() {
  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">الحساب</p>
        <h1 className="section-title mt-1">حسابك المحلي</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          حساب واحد على المتصفح ده، بكلمة سر ومفتاح استرجاع. كلمة السر بتتحوّل لبصمة PBKDF2-SHA256
          بملح عشوائي {ar(ITER)} مرة، ومفتاح الاسترجاع بيتحفظ بصمته بس. مفيش خادم بيستقبل حاجة، ومفيش بريد
          استرجاع.
        </p>
      </header>
      <AccountPanel />
    </div>
  );
}
