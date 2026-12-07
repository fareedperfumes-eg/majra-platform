import fs from "node:fs";
import path from "node:path";

export interface Reference {
  t: string;
  sp?: string;
  spEn?: string;
  ty?: string;
  au?: string;
  p?: number;
  mb?: number;
  src?: string;
  lic?: string;
  note?: string;
  host?: string;
  lang?: string;
  tr?: string[];
}

/** سجل المراجع الكامل كما وصل من النسخة القديمة (library-index.json) — بلا تعديل. */
export function references(): Reference[] {
  const file = path.join(process.cwd(), "content", "references.json");
  if (!fs.existsSync(file)) return [];
  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { items?: Reference[] };
  return parsed.items ?? [];
}
