/* حقوق الملفات: مكان واحد للحقوق هو سجل المصدر (SourceRecord).
   المجلد بيشاور على السجل بـsrcId، ومفيش نسخة تانية للحقوق على المجلد. */
import { sources } from "@/data/sources";
import { volumes, type Volume } from "@/data/volumes";
import type { RedistributeStatus, SourceRecord } from "@/lib/types";

const ALLOWED = new Set<RedistributeStatus>(["own", "public-domain", "licensed"]);

const SOURCE_BY_ID = new Map<string, SourceRecord>(sources.map((s) => [s.srcId, s]));
const VOLUME_BY_ID = new Map<string, Volume>(volumes.map((v) => [v.id, v]));

export function sourceOf(v: Volume): SourceRecord | null {
  return v.srcId ? (SOURCE_BY_ID.get(v.srcId) ?? null) : null;
}

export function rightsOf(v: Volume): RedistributeStatus {
  return sourceOf(v)?.redistribute ?? "unknown";
}

/** الملف بيتقدّم بس لما سجل حقوقه يقول إن إعادة النشر مسموحة. غياب السجل = ممنوع. */
export function canServeFile(v: Volume): boolean {
  return Boolean(v.file) && ALLOWED.has(rightsOf(v));
}

export function canServeVolume(volumeId: string): boolean {
  const v = VOLUME_BY_ID.get(volumeId);
  return v ? canServeFile(v) : false;
}

/** مرجع يُعرض بدل الملف لما الحقوق مش بتسمح: عنوان · مؤلف · مصدر. */
export function referenceOf(v: Volume): { title: string; author: string; source: string } {
  const s = sourceOf(v);
  return {
    title: v.title.ar,
    author: s?.author ?? "غير معروف",
    source: s?.title ?? "سجل الحقوق غير موجود",
  };
}
