"use client";

import { useEffect, useRef, useState } from "react";
import { lessonMindMap } from "@/data/mindmap";

const BRANCH_POS = [
  { x: 250, y: 110 },
  { x: 250, y: 350 },
  { x: 670, y: 110 },
  { x: 670, y: 350 },
];

// أطفال كل فرع على الجهة البعيدة عنه: فرعين على الشمال (x=250) وفرعين على اليمين (x=670)
const CHILD_X = [70, 70, 830, 830];

export function LessonMindMap() {
  const [open, setOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (!el) return;
      el.scrollLeft = Math.max(0, (el.scrollWidth - el.clientWidth) / 2);
      el.scrollTop = Math.max(0, (el.scrollHeight - el.clientHeight) / 2);
    });
    return () => cancelAnimationFrame(id);
  }, [open]);
  const { center, branches } = lessonMindMap;
  const cx = 460;
  const cy = 230;

  const map = (
      <svg
        viewBox="0 0 920 460"
        role="img"
        aria-label="خريطة ذهنية لمعادلة مانينج: المدخلات وهندسة المقطع والمخرجات والحدود"
        className="h-auto w-full"
      >
        <g stroke="var(--line-strong)" strokeWidth="1.6" fill="none">
          {branches.map((branch, index) => {
            const pos = BRANCH_POS[index];
            const childX = CHILD_X[index];
            return (
              <g key={branch.title}>
                <path
                  d={`M ${cx} ${cy} C ${(cx + pos.x) / 2} ${cy}, ${(cx + pos.x) / 2} ${pos.y}, ${pos.x} ${pos.y}`}
                />
                {branch.children.map((child, childIndex) => {
                  const offset = (childIndex - (branch.children.length - 1) / 2) * 40;
                  // الخط بيقف عند النقطة البرتقالية، مش بيعدّي من تحت التسمية
                  const dotX = childX + (index < 2 ? 96 : -96);
                  return (
                    <path
                      key={child}
                      d={`M ${pos.x} ${pos.y} C ${(pos.x + dotX) / 2} ${pos.y}, ${(pos.x + dotX) / 2} ${pos.y + offset}, ${dotX} ${pos.y + offset}`}
                    />
                  );
                })}
              </g>
            );
          })}
        </g>

        <g>
          <rect
            x={cx - 105}
            y={cy - 30}
            width={210}
            height={60}
            rx={14}
            fill="var(--majra-navy)"
          />
          <text
            x={cx}
            y={cy + 7}
            textAnchor="middle"
            fill="var(--majra-aqua)"
            fontSize="18"
            fontWeight="700"
            style={{ unicodeBidi: "plaintext", fontFamily: "var(--font-arabic, system-ui)" }}
          >
            {center}
          </text>
        </g>

        {branches.map((branch, index) => {
          const pos = BRANCH_POS[index];
          const childX = CHILD_X[index];
          return (
            <g key={branch.title}>
              <rect
                x={pos.x - 70}
                y={pos.y - 19}
                width={140}
                height={38}
                rx={10}
                fill="var(--surface-2)"
                stroke="var(--majra-turquoise)"
                strokeWidth="1.4"
              />
              <text
                x={pos.x}
                y={pos.y + 5}
                textAnchor="middle"
                fill="var(--ink)"
                fontSize="14"
                fontWeight="700"
                style={{ unicodeBidi: "plaintext", fontFamily: "var(--font-arabic, system-ui)" }}
               
              >
                {branch.title}
              </text>
              {branch.children.map((child, childIndex) => {
                const offset = (childIndex - (branch.children.length - 1) / 2) * 40;
                return (
                  <g key={child}>
                    <circle
                      cx={childX + (index < 2 ? 96 : -96)}
                      cy={pos.y + offset}
                      r={3.5}
                      fill="var(--majra-gold)"
                    />
                    <text
                      x={childX}
                      y={pos.y + offset + 5}
                      textAnchor={index < 2 ? "end" : "start"}
                      fill="var(--muted)"
                      fontSize="13"
                      style={{ unicodeBidi: "plaintext", fontFamily: "var(--font-arabic, system-ui)" }}
                     
                    >
                      {child}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
  );

  return (
    <figure className="rounded-lg border border-line bg-surface p-4">
      <figcaption className="mb-2 flex items-center justify-between">
        <span className="text-sm font-bold text-ink">خريطة الدرس</span>
        <span className="text-[11px] text-muted">أربع مجموعات، كل واحدة بتغذّي المعادلة</span>
      </figcaption>
      <div className="relative hidden overflow-hidden rounded-lg border border-line bg-surface-2 max-md:block">
        <div className="max-h-[200px] overflow-hidden">{map}</div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="absolute inset-x-0 bottom-0 flex min-h-[44px] items-center justify-center bg-majra-navy/90 text-[13px] font-bold text-majra-aqua"
        >
          افتح الخريطة
        </button>
      </div>

      <div className="hidden md:block">{map}</div>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-majra-navy/95 p-3 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="خريطة الدرس"
        >
          <div className="flex items-center justify-between gap-2 pb-2">
            <span className="text-sm font-bold text-white">خريطة الدرس</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[44px] rounded-lg bg-white/10 px-3 text-[13px] font-bold text-white"
            >
              إغلاق
            </button>
          </div>
          <div
            ref={scrollRef}
            dir="ltr"
            className="flex-1 overflow-auto rounded-xl bg-white"
            style={{ touchAction: "pan-x pan-y pinch-zoom" }}
          >
            <div className="w-[920px]">{map}</div>
          </div>
          <p className="pt-2 text-[12px] text-white/70">اسحب أفقيًا، وكبّر بإصبعين.</p>
        </div>
      ) : null}
    </figure>
  );
}
