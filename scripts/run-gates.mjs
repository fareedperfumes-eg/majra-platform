#!/usr/bin/env node
/**
 * scripts/run-gates.mjs — مشغّل بوابات ما بعد البناء.
 *
 * القاعدة (قرار المالك ١٨ ديسمبر ٢٠٢٦): بوابة مش متقاسة حالة معروفة، مش كارثة.
 * بوابة مش متقاسة بتوقف ٣٩ بوابة = كارثة مستخبية. فالسلسلة `&&` اتشالت:
 *
 *   ٠ = عدّى        → PASS
 *   ٢ = مش قادر أقيس → NOT_MEASURED، والتحذير بيتطبع، **والسلسلة بتكمل**
 *   غير كده = فشل   → FAIL، وبيتطبع آخر سطوره، **والسلسلة بتكمل برضه** (عشان تشوف كل الأحمر مرة واحدة)
 *
 * الخروج: ١ لو فيه فشل حقيقي · ٠ غير كده. وفي الآخر سطر واحد: X عدّى · Y فشل · Z مش متقاس.
 *
 * استثناء واحد مقصود: البوابات اللي بتقيس مكتبة المصادر على الديسك (`library: true` في
 * gates.json) بتفشل في أي بيئة مفيهاش المكتبة — وده مش عيب بيانات. عشان كده لو بوابة
 * `check-offsets-file-presence` نفسها قالت NOT_MEASURED (يعني المكتبة مش على الديسك)،
 * أي فشل في بوابة معتمدة على المكتبة بيتحوّل NOT_MEASURED (بيئة) — بالاسم، بصوت عالي،
 * ومش بيتحوّل لفشل صامت.
 *
 * الاستخدام: node scripts/run-gates.mjs [--strict] [--only <substring>]
 *   --strict  المكتبة الغايبة ما تعفوش حد: كل فشل يفضل فشل.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GATES = path.join(ROOT, "scripts", "gates.json");
const LIBRARY_GATE = "check-offsets-file-presence.mjs";

const args = process.argv.slice(2);
const strict = args.includes("--strict");
const onlyIdx = args.indexOf("--only");
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;

const { gates } = JSON.parse(fs.readFileSync(GATES, "utf8"));
const list = only ? gates.filter((g) => g.cmd.includes(only)) : gates;

const results = [];
const t0 = Date.now();

const tail = (s, n = 6) =>
  s
    .trimEnd()
    .split("\n")
    .slice(-n)
    .join("\n");

for (const [i, gate] of list.entries()) {
  const label = `${i + 1}/${list.length}`;
  const started = Date.now();
  const r = spawnSync(gate.cmd, { cwd: ROOT, shell: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const rc = r.status === null ? 1 : r.status;
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}`;
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  const kind = rc === 0 ? "PASS" : rc === 2 ? "NOT_MEASURED" : "FAIL";
  results.push({ ...gate, rc, kind, out, secs });
  const mark = kind === "PASS" ? "✓" : kind === "NOT_MEASURED" ? "◐" : "✗";
  console.log(`${mark} ${label} ${kind.padEnd(12)} ${secs}s  ${gate.cmd}`);
  if (kind !== "PASS") {
    const last = out
      .split("\n")
      .reverse()
      .find((l) => /RESULT|COVERAGE|FAIL|NOT_MEASURED|✗/.test(l));
    if (last) console.log(`    ${last.trim().slice(0, 300)}`);
  }
}

// ── المكتبة الغايبة: قياس واحد بيقول لنا البيئة ناقصة، فباقي البوابات المعتمدة عليها بتتحول «بيئة»
const libraryMeasured = results.some(
  (r) => r.cmd.includes(LIBRARY_GATE) && r.kind !== "FAIL" && r.kind !== "PASS",
);
if (!strict && libraryMeasured) {
  for (const r of results) {
    if (r.kind === "FAIL" && r.library) {
      r.kind = "NOT_MEASURED";
      r.downgraded = "المكتبة مش على الديسك";
    }
  }
}

const pass = results.filter((r) => r.kind === "PASS").length;
const fail = results.filter((r) => r.kind === "FAIL");
const nm = results.filter((r) => r.kind === "NOT_MEASURED");

console.log("");
if (fail.length) {
  console.log(`✗ فشل ${fail.length}:`);
  for (const f of fail) console.log(`  · ${f.cmd} (rc=${f.rc})\n${tail(f.out, 4).replace(/^/gm, "      ")}`);
}
if (nm.length) {
  console.log(`◐ مش متقاس ${nm.length}:`);
  for (const n of nm) console.log(`  · ${n.cmd}${n.downgraded ? ` — ${n.downgraded}` : ""}`);
}
const total = ((Date.now() - t0) / 1000).toFixed(0);
console.log("");
console.log(`GATES: ${pass} عدّى · ${fail.length} فشل · ${nm.length} مش متقاس · ${results.length} إجمالي · ${total}s`);
process.exit(fail.length ? 1 : 0);
