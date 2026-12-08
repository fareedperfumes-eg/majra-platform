import Link from "next/link";
import { ar } from "@/lib/ar";
import type { EncTopic } from "@/data/encyclopedia-topics";

/**
 * فصول خارج الموضوع فيها ذكر صريح لمصطلحاته.
 * الفصل بيفضل تحت موضوعه الأصلي؛ القائمة دي للوصول بس، والعدد عدّ بطاقات مش تكرار كلمات.
 */
export function TopicMentions({ topic }: { topic: EncTopic }) {
  if (!topic.mentions.list.length) return null;
  return (
    <section className="rounded-xl border border-line bg-surface-2 p-3">
      <p className="text-[12px] font-bold text-ink">
        إشارات في {ar(topic.mentions.chapters)} فصلًا خارج الموضوع · {ar(topic.mentions.cards)} بطاقة
      </p>
      <p className="mt-1 text-[11px] leading-6 text-muted">
        العدّ ببحث نصّي في عنوان البطاقة وجسمها، وبطاقة واحدة بتتحسب مرة واحدة مهما تكرّر المصطلح.
      </p>
      <ul className="mt-2 divide-y divide-line">
        {topic.mentions.list.map((m) => (
          <li key={`${m.v}/${m.key}`}>
            <Link
              href={`/encyclopedia/v${m.v}/${m.key}/`}
              className="flex flex-wrap items-baseline justify-between gap-2 py-1.5 text-[12px] hover:underline"
            >
              <span>
                <span className="num font-mono text-[10px] text-muted" dir="ltr">
                  v{m.v}/{m.key}
                </span>{" "}
                <span className="font-semibold text-ink">{m.titleAr}</span>
              </span>
              <span className="num text-[11px] text-muted">
                {ar(m.hits)} من {ar(m.count)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
