"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  src?: string;
  poster?: string;
  captions?: string;
  label: string;
  note?: string;
  className?: string;
};

/** إطار رأسي ٩:١٦ للفيديو. صامت وبيشتغل لوحده، وبضغطة واحدة الصوت بيفتح.
 *  الإطار محجوز دايمًا بنسبة ٩:١٦. لو مفيش فيديو لسه، بيفضل واقف بنص حالة —
 *  من غير أي زر تشغيل أو مثلث. */
export function VideoFrame({ src, poster, captions, label, note, className = "" }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [resumed, setResumed] = useState(false);
  const lastSave = useRef(0);
  const storeKey = src ? `majra:video:${src}` : "";

  // استكمال الفيديو من آخر نقطة: بنقرا الموضع المحفوظ على الجهاز أول ما الميتاداتا تجهز،
  // وبنحفظ كل ٥ ثواني من التشغيل. مفيش أي حساب ولا سيرفر — كله على جهاز الطالب.
  useEffect(() => {
    const v = ref.current;
    if (!v || !storeKey) return;
    const restore = () => {
      try {
        const raw = localStorage.getItem(storeKey);
        const t = raw ? Number(raw) : 0;
        if (Number.isFinite(t) && t > 5 && v.duration && t < v.duration - 10) {
          v.currentTime = t;
          setResumed(true);
        }
      } catch {}
    };
    const save = () => {
      try {
        if (v.currentTime > 0) localStorage.setItem(storeKey, String(Math.round(v.currentTime)));
      } catch {}
    };
    const onTime = () => {
      const now = Date.now();
      if (now - lastSave.current > 5000) {
        lastSave.current = now;
        save();
      }
    };
    v.addEventListener("loadedmetadata", restore);
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("pause", save);
    v.addEventListener("seeked", save);
    v.addEventListener("pagehide", save);
    if (v.readyState >= 1) restore();
    return () => {
      v.removeEventListener("loadedmetadata", restore);
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("pause", save);
      v.removeEventListener("seeked", save);
      v.removeEventListener("pagehide", save);
    };
  }, [storeKey]);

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
            {resumed ? (
              <p className="absolute start-3 top-3 rounded-full bg-majra-navy/85 px-2.5 py-1 text-[11px] font-bold text-majra-aqua">
                كملت من آخر نقطة
              </p>
            ) : null}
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
            <p className="max-w-[24ch] text-[12px] font-bold leading-6 text-majra-aqua">
              الفيديو الرأسي ٩:١٦ بيتجهّز — هيتحط هنا أول ما يخلص
            </p>
          </div>
        )}
      </div>
      <figcaption className="border-t border-line px-3 py-2 text-[11px] leading-6 text-muted">
        {src ? note ?? label : "إطار محجوز للفيديو"}
      </figcaption>
    </figure>
  );
}
