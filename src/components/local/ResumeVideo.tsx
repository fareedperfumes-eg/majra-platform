"use client";

/** كل كام مللي ثانية بيتحفظ موضع التشغيل. */
export { SAVE_EVERY_MS } from "@/lib/local-constants";
import { SAVE_EVERY_MS } from "@/lib/local-constants";
import { useEffect, useRef, useState } from "react";
import { clearVideoSpot, saveVideoSpot, videoSpots } from "@/lib/local";

/**
 * مشغّل الفيديو بموضع محفوظ: بيفتح من آخر ثانية وقفت عندها، وبيسألك قبل ما يكمل
 * لو الموضع قديم. الحفظ محلي على المتصفح.
 */
export function ResumeVideo({ src, file, className }: { src: string; file: string; className?: string }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [saved, setSaved] = useState<{ t: number; at: string } | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const spot = videoSpots()[file];
    if (spot && spot.t > 2) setSaved({ t: spot.t, at: spot.at });
    setReady(true);
  }, [file]);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    let last = 0;
    const onTime = () => {
      const now = Date.now();
      if (now - last < SAVE_EVERY_MS) return;
      last = now;
      if (v.duration && !v.ended) saveVideoSpot(file, v.currentTime, v.duration);
    };
    const onEnd = () => clearVideoSpot(file);
    v.addEventListener("timeupdate", onTime);
    v.addEventListener("ended", onEnd);
    return () => {
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("ended", onEnd);
      if (v.duration && v.currentTime > 2 && !v.ended) saveVideoSpot(file, v.currentTime, v.duration);
    };
  }, [file]);

  return (
    <div>
      <video ref={ref} controls preload="metadata" className={className} src={src} />
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-[11px]">
        {ready && saved ? (
          <>
            <span className="text-muted">
              موضع محفوظ: <span className="num font-bold text-ink">{Math.floor(saved.t / 60)}:{String(Math.floor(saved.t % 60)).padStart(2, "0")}</span>
            </span>
            <button
              className="rounded-md border border-accent bg-accent-soft px-2 py-1 font-bold text-accent-strong"
              onClick={() => {
                const v = ref.current;
                if (!v) return;
                v.currentTime = saved.t;
                void v.play();
              }}
            >
              كمّل من هنا
            </button>
            <button
              className="rounded-md border border-line bg-surface px-2 py-1 font-bold text-ink"
              onClick={() => {
                const v = ref.current;
                if (v) v.currentTime = 0;
                clearVideoSpot(file);
                setSaved(null);
              }}
            >
              من الأول
            </button>
          </>
        ) : (
          <span className="text-muted">{ready ? "مفيش موضع محفوظ للفيديو ده — أول مرة يتشغّل." : "…"}</span>
        )}
      </div>
    </div>
  );
}
