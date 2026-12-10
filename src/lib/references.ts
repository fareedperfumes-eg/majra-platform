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
  parts?: number;
}

/** مادة منشورة على موقع مش بتاعنا — مش بتظهر للطالب، ومش بتفهرس في البحث. */
const FOREIGN_HOST = "prof-eng.net";

/** سجل المراجع الكامل كما وصل من النسخة القديمة (library-index.json) — بلا تعديل. */
export function references(): Reference[] {
  const file = path.join(process.cwd(), "content", "references.json");
  if (!fs.existsSync(file)) return [];
  const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as { items?: Reference[] };
  return parsed.items ?? [];
}

/** موادنا بس: كل مادة مملوكة لنا أو مرفوعة عندنا، بلا أي مصدر خارجي. */
export function ownReferences(): Reference[] {
  return references().filter((r) => !(r.src ?? "").includes(FOREIGN_HOST));
}
