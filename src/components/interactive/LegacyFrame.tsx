"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  src: string;
  title: string;
  minHeight?: number;
  maxHeight?: number;
};

/**
 * يعرض صفحة من محرك رافد القديم كما هي، بجافاسكربت حالتها وسلوكها.
 * السكربت مش بيعيد كتابة الصفحة: بيخفي هيدرها وفوترها القديمين بس،
 * عشان يفضل هيدر المنصة هو الوحيد، وبيضبط الارتفاع على المحتوى.
 */
export function LegacyFrame({ src, title, minHeight = 640, maxHeight = 4200 }: Props) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(minHeight);

  useEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    let ticks = 0;

    const fit = () => {
      const doc = frame.contentDocument;
      if (!doc) return;
      if (!doc.getElementById("majra-embed-chrome")) {
        const style = doc.createElement("style");
        style.id = "majra-embed-chrome";
        style.textContent =
          "header.site-head,footer.site-foot{display:none!important}" +
          "body{padding-top:0!important}" +
          ".skip,.skip-link{display:none!important}";
        (doc.head || doc.documentElement).appendChild(style);
      }
      const docHeight = doc.documentElement ? doc.documentElement.scrollHeight : 0;
      const bodyHeight = doc.body ? doc.body.scrollHeight : 0;
      const next = Math.max(minHeight, Math.min(maxHeight, Math.max(docHeight, bodyHeight)));
      setHeight((current) => (Math.abs(current - next) > 8 ? next : current));
    };

    const onLoad = () => {
      fit();
      ticks = 0;
      if (timer) clearInterval(timer);
      timer = setInterval(() => {
        fit();
        ticks += 1;
        if (ticks > 12 && timer) clearInterval(timer);
      }, 500);
    };

    frame.addEventListener("load", onLoad);
    if (frame.contentDocument && frame.contentDocument.readyState === "complete") onLoad();
    return () => {
      frame.removeEventListener("load", onLoad);
      if (timer) clearInterval(timer);
    };
  }, [src, minHeight, maxHeight]);

  return (
    <iframe
      ref={ref}
      src={src}
      title={title}
      loading="lazy"
      className="w-full rounded-lg border border-line bg-surface"
      style={{ height }}
    />
  );
}
