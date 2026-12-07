import type { ReactNode } from "react";
import { iso } from "@/lib/bidi";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * نص الحلقة بيقبل روابط داخلية آمنة:
 *   [نص](/series/fm-s1-e1/)  → لينك داخلي (بيتضاف له الـbase path)
 *   [نص](https://…)          → لينك خارجي في تاب جديد
 *   https://…                → بيتحوّل لينك لوحده
 * أي حاجة تانية بتفضل نص عادي. مفيش HTML خام.
 */
export function richText(text: string, linkClass = "underline decoration-dotted underline-offset-4 text-accent"): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s]+)/g;
  let last = 0;
  let k = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(iso(text.slice(last, m.index)));
    const label = m[1] ?? m[3];
    const target = m[2] ?? m[3];
    const external = /^https?:/i.test(target);
    const href = external ? target : target.startsWith("/") ? `${BASE}${target}` : target;
    out.push(
      <a
        key={`lnk-${k++}`}
        href={href}
        className={linkClass}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {iso(label)}
      </a>
    );
    last = re.lastIndex;
  }
  if (last < text.length) out.push(iso(text.slice(last)));
  return out;
}
