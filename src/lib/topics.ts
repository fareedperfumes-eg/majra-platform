import fs from "node:fs";
import path from "node:path";

const DIR = path.join(process.cwd(), "content", "topics");

export interface Block { t?: string; ar?: string; en?: string; title?: string; lines?: string[]; cap?: { ar?: string }; items?: { ar?: string }[] }
export interface Topic {
  id: string;
  track?: string;
  title?: { ar?: string; en?: string };
  summary?: { ar?: string; en?: string };
  minutes?: number;
  authored?: boolean;
  source?: { ar?: string } | string;
  volume?: { ar?: string } | string;
  levels?: {
    n?: number;
    kind?: string;
    goal?: { ar?: string };
    lesson?: { intro?: { ar?: string }; blocks?: Block[] };
    map?: { root?: { ar?: string }; branches?: { label?: { ar?: string } }[] };
    quiz?: { kind?: string; q?: { ar?: string }; options?: { ar?: string }[] }[];
  }[];
  bank?: { tag?: string; q?: { ar?: string }; a?: { ar?: string } }[];
}

export function topicIds(): string[] {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((f) => f.endsWith(".json")).map((f) => f.replace(/\.json$/, ""));
}

export function readTopic(id: string): Topic | null {
  const file = path.join(DIR, `${id}.json`);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8")) as Topic;
}

export function stripTags(s: unknown): string {
  if (typeof s !== "string") return "";
  return s.replace(/<[^>]+>/g, "").trim();
}
