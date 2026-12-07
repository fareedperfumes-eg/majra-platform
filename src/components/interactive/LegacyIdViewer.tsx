"use client";

import { useEffect, useState } from "react";
import { LegacyFrame } from "./LegacyFrame";

type Item = { id: string; label: string; built?: boolean };

type Props = {
  base: string;
  param: string;
  items: Item[];
  label: string;
};

/**
 * يعرض صفحة قديمة تقرأ معرّفها من الرابط (App.qs) بالمعرّف الصحيح.
 * الرابط بيقرأ ?id= عند التحميل، واختيار معرّف تاني بيحدّث الرابط
 * من غير ما يعيد تحميل الصفحة.
 */
export function LegacyIdViewer({ base, param, items, label }: Props) {
  const [id, setId] = useState(items[0] ? items[0].id : "");

  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("id");
    if (wanted && items.some((item) => item.id === wanted)) setId(wanted);
  }, [items]);

  const choose = (next: string) => {
    setId(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("id", next);
      window.history.replaceState(null, "", url.toString());
    } catch {
      /* لا شيء: الرابط مش ضروري لعرض الصفحة */
    }
  };

  const src = id ? `${base}?${param}=${encodeURIComponent(id)}` : base;
  const current = items.find((item) => item.id === id);

  return (
    <div className="space-y-3">
      <div className="card flex flex-wrap items-center gap-3 p-3">
        <label htmlFor="legacy-id" className="text-[12px] font-bold text-ink">
          {label}
        </label>
        <select
          id="legacy-id"
          value={id}
          onChange={(event) => choose(event.target.value)}
          className="min-w-0 flex-1 rounded-md border border-line bg-surface px-3 py-2 text-[12px] text-ink"
        >
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.built === false ? `${item.label} · مخطط` : item.label}
            </option>
          ))}
        </select>
        <a href={src} className="link-underline text-[12px]">
          افتح في صفحة كاملة
        </a>
      </div>
      <p className="text-[11px] text-muted">
        <span className="font-mono" dir="ltr">{param}={id}</span>
        {current ? <> · {current.label}</> : null}
        {current && current.built === false ? (
          <> · <span className="font-bold text-ink">مخطط: الموضوع متسجل في المنهج ومحتواه لسه مش مكتوب</span></>
        ) : null}
      </p>
      <LegacyFrame src={src} title={current ? current.label : label} minHeight={760} />
    </div>
  );
}
