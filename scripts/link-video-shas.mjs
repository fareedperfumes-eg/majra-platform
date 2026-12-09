#!/usr/bin/env node
/* يربط فيديو الحلقة بأصل على GitHub Releases ويتحقق منه قبل أي كتابة.

   المدخل TSV: series · episode · sha · size   (سطر أول اختياري فيه العناوين)
   الافتراضي dry-run — الكتابة بـ--apply بس.

   لكل صف:
     1. الأصل موجود في الـrelease و`digest` بتاعه يبدأ بالـsha المطلوب.
     2. الحجم مطابق (لو العمود موجود).
     3. رابط التحميل بيرد 206 على range GET (مش 302 لوحده).
     4. بعد كده بس: سطر "video" في content/series/<s>/e<N>.json يتغيّر، كتابة مؤقتة + rename.
   rc=1 لو أي صف فشل. الصف اللي بيفشل ما بيتكتبش خالص.
*/
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const REPO = process.env.MAJRA_RELEASE_REPO || "fareedperfumes-eg/rafid";
const RELEASE = process.env.MAJRA_RELEASE_ID || "473684552";

const argv = process.argv.slice(2);
const getFlag = (n) => {
  const i = argv.indexOf(n);
  return i === -1 ? null : argv[i + 1];
};
const APPLY = argv.includes("--apply");
const FILE = getFlag("--file");
if (!FILE) {
  console.error("usage: node scripts/link-video-shas.mjs --file rows.tsv [--apply]");
  process.exit(2);
}

const rows = fs
  .readFileSync(FILE, "utf8")
  .split("\n")
  .map((l) => l.trim())
  .filter(Boolean)
  .map((l) => l.split("\t"))
  .filter((c) => !/^series$/i.test(c[0]))
  .map((c) => ({ series: c[0], ep: Number(c[1]), sha: (c[2] || "").trim(), size: c[3] ? Number(c[3]) : null }));

async function assets() {
  const out = [];
  for (let page = 1; page <= 20; page++) {
    const r = await fetch(`https://api.github.com/repos/${REPO}/releases/${RELEASE}/assets?per_page=100&page=${page}`, {
      headers: { accept: "application/vnd.github+json", "user-agent": "majra-linker" },
    });
    if (!r.ok) throw new Error(`assets API ${r.status}`);
    const j = await r.json();
    out.push(...j);
    if (j.length < 100) break;
  }
  return out;
}

function pick(list, series, ep, sha) {
  const cands = list.filter((a) => a.name.endsWith(`-${sha}.mp4`) && new RegExp(`(^|-)${series}-e${ep}-`).test(a.name));
  if (cands.length === 1) return cands[0];
  if (cands.length > 1) return { ambiguous: cands.map((c) => c.name) };
  return null;
}

async function ranged(url) {
  const r = await fetch(url, { headers: { range: "bytes=0-1023" }, redirect: "follow" });
  return { status: r.status, range: r.headers.get("content-range") };
}

/* الحجم اللي المتصفح هيشيله فعلًا — من رابط التحميل نفسه، مش من الـAPI. */
async function wireSize(url) {
  const r = await fetch(url, { method: "GET", redirect: "follow" });
  const len = r.headers.get("content-length");
  try { await r.body?.cancel(); } catch {}
  return len == null ? null : Number(len);
}

function videoLine(txt) {
  const m = /\n(\s{1,2})"video": "([^"]*)",?/.exec(txt);
  return m ? { index: m.index + 1, indent: m[1], url: m[2], text: m[0].slice(1) } : null;
}

const list = await assets();
console.log(`أصول الـrelease: ${list.length}`);

const results = [];
let failed = 0;
for (const row of rows) {
  const label = `${row.series} e${row.ep}`;
  const p = path.join(ROOT, "content", "series", row.series, `e${row.ep}.json`);
  const res = { label, old: "", new: row.sha, status: "", note: "" };
  try {
    if (!fs.existsSync(p)) throw new Error("ملف الحلقة مش موجود");
    const txt = fs.readFileSync(p, "utf8");
    const v = videoLine(txt);
    if (!v) throw new Error('مفيش سطر "video"');
    res.old = (/-([0-9a-f]{8})\.mp4/.exec(v.url) || [, ""])[1];

    const a = pick(list, row.series, row.ep, row.sha);
    if (!a) throw new Error("الأصل مش موجود على الـrelease");
    if (a.ambiguous) throw new Error("أكتر من أصل مطابق: " + a.ambiguous.join(" · "));

    const digest = (a.digest || "").replace(/^sha256:/, "");
    if (!digest) throw new Error("الأصل مالوش digest — مينفعش أتحقق");
    if (!digest.startsWith(row.sha)) throw new Error(`digest مش مطابق (${digest.slice(0, 8)})`);
    const dl = a.browser_download_url || a.url;
    const wire = await wireSize(dl);
    if (wire == null) throw new Error("الرابط مش بيرجّع content-length — مفيش قياس");
    if (row.size != null && wire !== row.size) throw new Error(`content-length ${wire} مش ${row.size}`);
    if (a.size != null && a.size !== wire) throw new Error(`size في API (${a.size}) مش مطابق للرابط (${wire})`);

    const rg = await ranged(dl);
    if (rg.status !== 206) throw new Error(`range GET رد ${rg.status} مش 206`);

    res.status = "OK";
    res.note = `${wire} بايت (content-length) · 206 · ${a.name}`;

    if (APPLY) {
      const url = a.browser_download_url || a.url;
      const next = txt.slice(0, v.index) + `${v.indent}"video": "${url}",` + txt.slice(v.index + v.text.length);
      const tmp = p + ".tmp";
      fs.writeFileSync(tmp, next);
      fs.renameSync(tmp, p);
      res.note += " · اتكتب";
    }
  } catch (e) {
    res.status = "FAIL";
    res.note = e.message;
    failed++;
  }
  results.push(res);
}

const w = (s, n) => String(s).padEnd(n);
console.log("\n" + w("حلقة", 12) + w("sha قديم", 11) + w("sha جديد", 11) + w("حالة", 6) + "تفصيل");
for (const r of results) console.log(w(r.label, 12) + w(r.old || "-", 11) + w(r.new, 11) + w(r.status, 6) + r.note);
console.log(`\n${APPLY ? "تطبيق" : "dry-run"}: ${results.length - failed}/${results.length} جاهز · فشل ${failed}`);
process.exit(failed ? 1 : 0);
