import fs from "node:fs";
const s = fs.readFileSync("src/data/volumes.ts", "utf8");
const ids = [...s.matchAll(/id: "([^"]+)"[\s\S]*?status: "([^"]+)"[\s\S]*?chapters: \[([\s\S]*?)\]/g)];
console.log("volumes:", ids.length);
let withCh = 0;
for (const m of ids) {
  const n = (m[3].match(/\{/g) || []).length;
  if (n) withCh++;
  console.log(m[1], m[2], "chapters:", n);
}
console.log("with chapters:", withCh);
