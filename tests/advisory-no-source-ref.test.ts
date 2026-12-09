// نوع advisory = تعليق من فريق المنصة، مش مقتبس من الوثيقة.
// الحاكم: أي بطاقة advisory معاها source_ref أو رقم صفحة = الاختبار يفشل.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { test, expect } from "vitest";

function cards(dir: string, out: any[] = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) cards(p, out);
    else if (e === "cards.json") {
      const d = JSON.parse(readFileSync(p, "utf8"));
      for (const c of d.cards || []) out.push({ ...c, _file: p });
    }
  }
  return out;
}

test("بطاقة advisory بلا source_ref وبلا رقم صفحة", () => {
  const all = cards("content/encyclopedia");
  const adv = all.filter((c) => c.type === "advisory");
  expect(adv.length).toBeGreaterThan(0);
  const bad = adv.filter((c) => String(c.source_ref || "").trim() !== "" || /(?:^|\s)ص\s*\d/.test(JSON.stringify(c)));
  expect(bad.map((c) => `${c.unit_id} (${c._file})`)).toEqual([]);
});
