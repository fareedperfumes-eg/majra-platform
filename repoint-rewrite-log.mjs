// إعادة توجيه صفوف docs/card-rewrites.csv إلى كوميتات موجودة في المدى الحالي.
// السبب: الصف بيربط البطاقة بالكوميت اللي غيّر متنها، وأي إعادة تطبيق (git am) بتغيّر الهاشات.
// الاستخدام: node repoint-rewrite-log.mjs [BASE]   (الافتراضي 4840cda9)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
const BASE = process.argv[2] || "4840cda9";
const git = (a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 1 << 28 });
const range = git(["rev-list", "--reverse", `${BASE}..HEAD`]).trim().split("\n").filter(Boolean);
const short = (h) => h.slice(0, 7);
const inRange = new Set(range);
const resolvable = (c) => [...inRange].some((f) => f.startsWith(c));
const get = (rev, f) => { try { return JSON.parse(git(["show", `${rev}:${f}`])); } catch { return null; } };
const map = new Map(); // unit_id -> short sha of the commit that changed body/quote
for (const c of range) {
  const files = git(["show", "--name-only", "--format=", c]).split("\n").filter((f) => f.endsWith("cards.json"));
  for (const f of files) {
    const before = get(`${c}^`, f), after = get(c, f);
    if (!before || !after) continue;
    const b = new Map((before.cards || []).map((x) => [x.unit_id, x]));
    for (const x of after.cards || []) {
      const y = b.get(x.unit_id);
      if (!y) continue;
      if ((x.body || "") !== (y.body || "") || (x.quote || "") !== (y.quote || "")) map.set(x.unit_id, short(c));
    }
  }
}
const lines = fs.readFileSync("docs/card-rewrites.csv", "utf8").split("\n");
const head = lines[0].split(",");
const ci = head.indexOf("commit"), ii = head.indexOf("card_id");
let fixed = 0;
const out = lines.map((line, n) => {
  if (n === 0 || !line.trim()) return line;
  const cells = line.split(",");
  const id = cells[ii], c = cells[ci];
  if (!id || !c || resolvable(c)) return line;
  const target = map.get(id);
  if (!target) return line;
  cells[ci] = target; fixed++;
  console.log(`✎ ${id}: ${c} → ${target}`);
  return cells.join(",");
});
fs.writeFileSync("docs/card-rewrites.csv", out.join("\n"));
console.log(fixed ? `RESULT: اتغيّر ${fixed} صف` : "RESULT: مفيش صف محتاج تغيير");
