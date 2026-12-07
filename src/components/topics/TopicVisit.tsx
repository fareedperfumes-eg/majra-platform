"use client";

import { useEffect, useState } from "react";

/**
 * يسجّل آخر موضوع فتحه الطالب في المتصفح، عشان صفحة المحاضرات تعرض
 * «أكمل من حيث توقفت». نفس فكرة rafid.resume في النسخة الأصلية، بلا خادم.
 */
const KEY = "majra:topic:last";

export default function TopicVisit({ id, title }: { id: string; title: string }) {
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ id, title, at: Date.now() }));
    } catch {}
  }, [id, title]);
  return null;
}

export function useLastTopic() {
  const [last, setLast] = useState<{ id: string; title: string; at: number } | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setLast(JSON.parse(raw));
    } catch {}
    setReady(true);
  }, []);
  return { last, ready };
}
