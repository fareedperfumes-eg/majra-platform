import fs from "node:fs";
const s = fs.readFileSync("src/data/volumes.ts", "utf8");
const at = s.indexOf("export const volumes");
const eq = s.indexOf("=", at);
let i = eq + 1;
while (i < s.length && !"[{".includes(s[i])) i++;
let depth = 0, inStr = false, esc = false;
for (let j = i; j < s.length; j++) {
  const c = s[j];
  if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
  if (c === '"') inStr = true;
  else if (c === "[" || c === "{") depth++;
  else if (c === "]" || c === "}") {
    depth--;
    if (depth === 0) {
      const raw = s.slice(i, j + 1);
      const body = raw.replace(/\/\/[^\n]*/g, "").replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":');
      console.log("len", raw.length, "bodyLen", body.length);
      console.log("body[1150:1350]:", JSON.stringify(body.slice(1150, 1350)));
      try { const o = JSON.parse(body); console.log("OK", o.length); } catch (e) { console.log("ERR", e.message); }
      process.exit(0);
    }
  }
}
console.log("unclosed");
