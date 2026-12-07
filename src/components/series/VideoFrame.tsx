"use client";

import { useRef, useState } from "react";

type Props = {
  src?: string;
  poster?: string;
  captions?: string;
  label: string;
  note?: string;
  className?: string;
};

/** إطار رأسي ٩:١٦ للفيديو. صامت وبيشتغل لوحده، وبضغطة واحدة الصوت بيفتح.
 *  لو مفيش فيديو لسه، الإطار بيفضل محجوز بحالة «الفيديو بيتجهّز» بدل ما يبقى فراغ. */
export function VideoFrame({ src, poster, captions, label, note, className = "" }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);

  function toggleSound() {
    const v = ref.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (!v.muted) void v.play().catch(() => undefined);
  }

  return (
    <figure className={`card overflow-hidden ${className}`}>
      <div className="relative aspect-[9/16] w-full bg-majra-navy">
        {src ? (
          <>
            <video
              ref={ref}
              src={src}
              poster={poster}
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              onClick={toggleSound}
              className="h-full w-full cursor-pointer object-cover"
            >
              {captions ? (
                <track kind="captions" src={captions} srcLang="ar" label="العربي" default />
              ) : null}
            </video>
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={!muted}
              className="absolute bottom-3 end-3 rounded-full bg-majra-navy/85 px-3 py-1.5 text-[12px] font-bold text-majra-aqua"
            >
              {muted ? "الصوت مقفول · اضغط للتشغيل" : "الصوت شغّال · اضغط للكتم"}
            </button>
          </>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-4 text-center">
            <span
              aria-hidden
              className="flex h-12 w-12 items-center justify-center rounded-full border border-majra-aqua/60 text-lg text-majra-aqua"
            >
              ▶
            </span>
            <p className="font-display text-[14px] font-bold text-majra-aqua">الفيديو بيتجهّز</p>
            <p className="max-w-[22ch] text-[11px] leading-6 text-white/70">
              الإطار الرأسي محجوز. الفيديو هيشتغل هنا صامت بالكابشن العربي، وبضغطة واحدة الصوت بيفتح.
            </p>
          </div>
        )}
      </div>
      <figcaption className="border-t border-line px-3 py-2 text-[11px] leading-6 text-muted">
        {note ?? label}
      </figcaption>
    </figure>
  );
}
