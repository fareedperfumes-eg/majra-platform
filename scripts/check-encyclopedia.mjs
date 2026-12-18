#!/usr/bin/env node
// بوابة فحص فصل موسوعة — أحد عشر بنداً مأخوذة من كتالوج الأخطاء (المجلد التاسع).
// الاستخدام: node scripts/check-encyclopedia.mjs v8/ch04
// كل بند يطبع نتيجته، والملف يخرج بغير صفر عند أول فشل، وينتهي بـ RESULT: OK.
import crypto from "node:crypto";
import { emitCoverage } from "./lib/gate-coverage.mjs";
import { parseCsvLine } from "./lib/csv.mjs";
import fs from "node:fs";
import { hasNumericRange } from "./lib/dash-rule.mjs";
import { cardTypesFor, resolveCardType } from "./lib/card-types.mjs";
// سجل الدَين المسمّى لبند ٤هـ: كل بطاقة مؤلَّفة فيها رقم بلا إعلان أصل، بمعرّفها ونص رقمها.
// البوابة بتقرا السجل (مش بتكتبه) — أي بطاقة جديدة بلا إعلان = «جديد» = FAIL.
const DEBT_4H_FILE = "docs/needs-source-4h.txt";
let DEBT_4H = new Set();
try {
  DEBT_4H = new Set(
    fs.readFileSync(DEBT_4H_FILE, "utf8").split("\n").map((l) => l.split("|")[0].trim()).filter((x) => /^V\d/.test(x)),
  );
} catch { DEBT_4H = new Set(); }
const WRITE_DEBT = process.argv.includes("--write-debt");
import path from "node:path";
import { governingClass, governingRaw, PUBLISH_SAFE } from "./lib/license-governance.mjs";

const argTarget = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : undefined;
if (argTarget && /^v\d+$/.test(argTarget)) {
  console.error(`«${argTarget}» مجلد مش فصل. مرّر فصلًا: ${argTarget}/ch01 — أو شغّل من غير وسيط لفحص كل المجلدات.`);
  process.exit(2);
}
if (!argTarget || argTarget === "--all") {
  // وضع الريبو كله: عدّاد لكل مجلد، ومش رقم واحد بيشلّ.
  const { execFileSync } = await import("node:child_process");
  const fsx = await import("node:fs");
  const px = await import("node:path");
  const self = px.join(process.cwd(), "scripts/check-encyclopedia.mjs");
  const vols = fsx.readdirSync(px.join(process.cwd(), "content/encyclopedia"))
    .filter(d => /^v\d+$/.test(d)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  const tally = new Map();
  const reports = new Map();
  const table = [];
  let redAll = 0, chAll = 0, numAll = 0, numCovAll = 0, numBadAll = 0, numQueuedAll = 0;
  // قرار المالك (١٤ ديسمبر ٢٠٢٦): الأب بيجمع من JSON الابن، مش regex على نص.
  // فصل مردّش JSON = فصل سقط من المجموع بصمت.
  let chaptersCounted = 0; const missingJson = []; const incomplete = [];
  const basisAll = { own_measurement: 0, own_plan: 0, exercise_data: 0, computed: 0 };
  let debtAll = 0; const debtRowsAll = [];
  let nomesAll = 0; const nomesDetail = [];
  const redChapters = [];
  const redItemMap = new Map();
  // نص عطل كل فصل، مش رقمه بس: «فصل ٤» من غير البند الفرعي مش تشخيص.
  const redMsgMap = new Map();
  const bad4ids = [];
  for (const v of vols) {
    const chs = fsx.readdirSync(px.join(process.cwd(), "content/encyclopedia", v))
      // مجلدات الفصول تشمل الملحق (apx*) — والحاجة الوحيدة المستثناة هي مجلد الأشكال، وبتطلع في التقرير بالاسم.
      .filter(d => { try { return fsx.statSync(px.join(process.cwd(), "content/encyclopedia", v, d)).isDirectory() && d !== "figures"; } catch { return false; } })
      .sort();
    let red = 0, nomes = 0;
    for (const c of chs) {
      let out = "";
      try { out = execFileSync(process.execPath, WRITE_DEBT ? [self, `${v}/${c}`, "--write-debt"] : [self, `${v}/${c}`], { encoding: "utf8" }); }
      catch (e) { out = String(e.stdout || ""); }
      const chItems = new Set();
      const chMsgs = [];
      {
          const jl = out.split("\n").find((l) => l.startsWith("CHAPTER_JSON "));
          if (jl) {
            try {
              const j = JSON.parse(jl.slice("CHAPTER_JSON ".length));
              chaptersCounted += 1;
              numAll += Number(j.numTotal4) || 0;
              numCovAll += Number(j.numCovered4) || 0;
              numQueuedAll += Number(j.numQueued4) || 0;
              for (const k of Object.keys(basisAll)) basisAll[k] += Number((j.basisTally || {})[k]) || 0;
              for (const u of j.numBad4 || []) bad4ids.push(`${v}/${c}:${u}`);
              numBadAll = bad4ids.length;
            debtAll += (j.debt4 || []).length;
            for (const r of j.debtRows || []) debtRowsAll.push(r);
            } catch (e) { missingJson.push(`${v}/${c} (JSON غلط: ${e.message})`); }
          } else missingJson.push(`${v}/${c} (مفيش CHAPTER_JSON)`);
      }
      for (const line of out.split("\n")) {
        // تقارير الفصل بتتجمع هنا، وإلا بتفضل صوت في فصل لوحده ومحدش بيشوفها في تشغيل الريبو كله.
        // \w في JS مش بيطابق عربي — الاسم هنا عربي، فالفصل على الفراغ مش على فئة حروف.
        const mr = /^تقرير (\S+): (\d+)/.exec(line);
        if (mr) reports.set(mr[1], (reports.get(mr[1]) || 0) + Number(mr[2]));
        if (!line.startsWith("FAIL")) continue;
        const m = /^FAIL\s+([^\s.]+)/.exec(line);
        if (m) { tally.set(m[1], (tally.get(m[1]) || 0) + 1); chItems.add(m[1]); chMsgs.push(line.trim()); }
      }
      if (/^RESULT: FAIL/m.test(out)) { red += 1; redChapters.push(`${v}/${c}`); redItemMap.set(`${v}/${c}`, [...chItems]); redMsgMap.set(`${v}/${c}`, chMsgs); }
      else if (/^RESULT: NOT_MEASURED/m.test(out)) {
        nomes += 1;
        for (const l of out.split("\n")) if (l.startsWith("NOMES ")) nomesDetail.push(`${v}/${c} · ${l.slice(6)}`);
      }
      // فاحص فرعي انهار أو مطلعش نتيجة = فصل أحمر، مش صفر. الفحص اللي بيفشل بصمت أسوأ من مفيش فحص.
      else if (!/^RESULT: OK/m.test(out)) { red += 1; redChapters.push(`${v}/${c}`); redItemMap.set(`${v}/${c}`, ["انهيار-الفاحص"]); tally.set("انهيار-الفاحص", (tally.get("انهيار-الفاحص") || 0) + 1); }
    }
    chAll += chs.length; redAll += red; nomesAll += nomes;
    let circ = 0, inner = 0, gap = 0;
    for (const c of chs) {
      try {
        const d = JSON.parse(fsx.readFileSync(px.join(process.cwd(), "content/encyclopedia", v, c, "cards.json"), "utf8"));
        for (const card of d.cards || []) {
          const rf = String(card.source_ref || "").trim();
          if (rf.startsWith("المجلد")) circ += 1;
          else if (rf.startsWith("إحالة داخلية")) inner += 1;
          if (isGapAcq(card)) gap += 1;
        }
      } catch {}
    }
    table.push({ vol: v, chapters: chs.length, red, circ, inner, gap });
  }
  // عدّاد الأكواد الوهمية أولًا: رقم واحد، ولو أكبر من صفر الفاحص يفشل.
  const manRaw = fsx.readFileSync(px.join(process.cwd(), "docs/source-manifest.csv"), "utf8").replace(/^\uFEFF/, "");
  const manCodes = new Set(manRaw.split("\n").slice(1).map(l => parseCsvLine(l)[0].trim()).filter(Boolean));
  const phantom = new Map();
  for (const v of vols) for (const c of fsx.readdirSync(px.join(process.cwd(), "content/encyclopedia", v)).filter(d => /^ch\d+$/.test(d))) {
    const doc = JSON.parse(fsx.readFileSync(px.join(process.cwd(), "content/encyclopedia", v, c, "cards.json"), "utf8"));
    for (const card of doc.cards || []) for (const m of String(card.source_ref || "").matchAll(/كود\s+(\d+)/g)) {
      const nc = m[1].replace(/^0+(?=\d)/, "");
      if (![...manCodes].some(c => c.replace(/^0+(?=\d)/, "") === nc)) phantom.set(nc, (phantom.get(nc) || 0) + 1);
    }
  }
  // تقرير: رقم صفحة بلا شرطة على كود ترقيمه غير متصل — الرقم ده ترتيب ملف مش ترقيم مطبوع.
  // القاعدة: رقم الصفحة لازم يكون مطبوعًا على الورقة؛ والحساب (pdf + offset) بيفشل بالظبط في الملفات دي.
  const noPrintCodes = new Set();
  {
    const rows = fsx.readFileSync(px.join(process.cwd(), "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split("\n");
    for (const line of rows.slice(1)) {
      if (!line.trim()) continue;
      const cells = parseCsvLine(line);
      const code = (cells[0] || "").trim().replace(/^0+(?=\d)/, "");
      if (!code) continue;
      // الكود اللي ترقيمه غير متصل أو فصل-صفحة: رقمه المطبوع فيه شرطة («ص 3-8»)، والرقم المجرد ترتيب ملف.
      const np = (cells[14] || "").trim();
      if (np === "بلا ترقيم متصل" || np === "فصل-صفحة") noPrintCodes.add(code);
    }
  }
  const flatPages = [];
  for (const v of vols) for (const c of fsx.readdirSync(px.join(process.cwd(), "content/encyclopedia", v)).filter(d => /^ch\d+$/.test(d))) {
    const doc = JSON.parse(fsx.readFileSync(px.join(process.cwd(), "content/encyclopedia", v, c, "cards.json"), "utf8"));
    for (const card of doc.cards || []) {
      const ref = String(card.source_ref || "");
      const mc = /كود\s*([\d٠-٩]+)/.exec(ref);
      if (!mc) continue;
      const code = mc[1].replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/^0+(?=\d)/, "");
      if (!noPrintCodes.has(code)) continue;
      const mp = /ص\s*([^\s·]+)/.exec(ref);
      if (!mp) continue;
      if (mp[1].includes("-")) continue;
      flatPages.push({ code, id: card.unit_id, page: mp[1], ref: ref.slice(0, 60) });
    }
  }
  console.log(`تقرير صفحة-بلا-شرطة-على-بلا-ترقيم: ${flatPages.length}${flatPages.length ? " — " + flatPages.slice(0, 10).map(f => `${f.code}/${f.id} ص ${f.page}`).join(" · ") + (flatPages.length > 10 ? ` … و${flatPages.length - 10}` : "") : ""}`);
  // تقرير: نص بطاقة متكرر حرفيًا في بطاقة تانية — تصليح بطاقة مش بيمنع نسختها.
  // المقارنة على النص المطبَّع (حروف بس، بلا تشكيل ولا علامات) عشان النسخة اللي بفارق فاصلة تبان.
  const norm = (t) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[^\p{L}\p{N}]/gu, "").trim();
  const seenBody = new Map();
  for (const v of vols) for (const c of fsx.readdirSync(px.join(process.cwd(), "content/encyclopedia", v)).filter(d => /^ch\d+$/.test(d))) {
    const doc = JSON.parse(fsx.readFileSync(px.join(process.cwd(), "content/encyclopedia", v, c, "cards.json"), "utf8"));
    for (const card of doc.cards || []) {
      const k = norm(card.body);
      if (k.length < 80) continue;
      if (!seenBody.has(k)) seenBody.set(k, []);
      seenBody.get(k).push(card.unit_id);
    }
  }
  const statusOf = (c) => {
    const r = String(c.source_ref || "").trim();
  // الحقل الصريح (قرار المالك ٩ ديسمبر ٢٠٢٦) بيحكم قبل العُرف القديم في النص.
  if (c.derivation === "advisory") return "إرشاد";
  if (c.derivation === "inference") return "استنتاج";
  // الوسم في نص البطاقة يحكم قبل source_ref: «وهذا حكمنا، لا نص الوثيقة» = حكمنا، مش مسند.
  if (/حكمنا/.test(String(c.body || ""))) return "حكمنا";
    if (r.startsWith("إحالة داخلية") || r.startsWith("المجلد")) return "إحالة داخلية";
    if (r.includes("needs: acquisition")) return "اقتناء";
    if (r.includes("needs: attribution")) return "إسناد";
    if (r.startsWith("كود")) return "مسند";
    return r.split("·")[0].trim();
  };
  // تقرير ad3ad-muhaddad: عدد محدَّد جنب اسم معدود في المتن — العائلة اللي بتتكشف ميكانيكيًا.
  // البطاقة بتقول «أربعة أنواع» والوثيقة بتقول ستة. مش أحمر: WARN، والقراءة هي الحكم.
  const NUMWORDS = new Map([
    ["اثنين", 2], ["اثنتين", 2], ["اثنان", 2], ["اثنتان", 2],
    ["ثلاثة", 3], ["ثلاث", 3], ["أربعة", 4], ["أربع", 4],
    ["خمسة", 5], ["خمس", 5], ["ستة", 6], ["ست", 6],
    ["سبعة", 7], ["سبع", 7], ["ثمانية", 8], ["ثمان", 8],
    ["تسعة", 9], ["تسع", 9], ["عشرة", 10], ["عشر", 10],
  ]);
  const NOUNS = ["أنواع", "أقسام", "علامات", "نقاط", "خطوات", "مراحل", "شروط", "حالات", "طرق",
    "أساليب", "معايير", "عائلات", "فئات", "مستويات", "درجات", "أشكال", "عناصر", "مكونات", "مجموعات"];
  const stripAffix = (t) => t.replace(/^وال/, "").replace(/^بال/, "").replace(/^كال/, "").replace(/^ال/, "")
    .replace(/(ها|هم|هما|ه|نا|ي)$/, "");
  const NOUNSET = new Set(NOUNS);
  const isNumTok = (t) => {
    const c = t.replace(/[^\u0660-\u0669\d]/g, "");
    if (!c) return null;
    const latin = c.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
    if (/^(?:[2-9]|10)$/.test(latin)) return Number(latin);
    const w = stripAffix(t);
    return NUMWORDS.has(w) ? NUMWORDS.get(w) : null;
  };
  const isNounTok = (t) => NOUNSET.has(stripAffix(t));
  const tokensOf = (b) => String(b || "").split(/[\s،؛:.()«»"'\-–—/\\]+/).filter(Boolean);
  const adad = [];
  for (const v of vols) for (const c of fsx.readdirSync(px.join(process.cwd(), "content/encyclopedia", v)).filter(d => /^ch\d+$/.test(d))) {
    const doc = JSON.parse(fsx.readFileSync(px.join(process.cwd(), "content/encyclopedia", v, c, "cards.json"), "utf8"));
    for (const card of doc.cards || []) {
      const toks = tokensOf(card.body);
      for (let i = 0; i < toks.length; i++) {
        const n = isNumTok(toks[i]);
        if (n === null) continue;
        for (let j = Math.max(0, i - 3); j <= Math.min(toks.length - 1, i + 3); j++) {
          if (j === i || !isNounTok(toks[j])) continue;
          const at = Math.min(i, j);
          adad.push({ v, id: card.unit_id, n, noun: stripAffix(toks[j]), ctx: toks.slice(Math.max(0, at - 4), at + 6).join(" ") });
          break;
        }
      }
    }
  }
  const adadByVol = new Map();
  for (const a of adad) adadByVol.set(a.v, (adadByVol.get(a.v) || 0) + 1);
  console.log(`تقرير ad3ad-muhaddad: ${adad.length} موضع في ${new Set(adad.map(a => a.id)).size} بطاقة — ${[...adadByVol.entries()].map(([v, n]) => `${v}:${n}`).join(" · ")}`);
  for (const a of adad.slice(0, 15)) console.log(`   ${a.id} · ${a.n} ${a.noun} · ${a.ctx.slice(0, 80)}`);
  if (adad.length > 15) console.log(`   … و${adad.length - 15} موضع`);
  const dupBodies = [...seenBody.values()].filter(a => a.length > 1);
  const idStatus = new Map();
  for (const v of vols) for (const c of fsx.readdirSync(px.join(process.cwd(), "content/encyclopedia", v)).filter(d => /^ch\d+$/.test(d))) {
    const doc = JSON.parse(fsx.readFileSync(px.join(process.cwd(), "content/encyclopedia", v, c, "cards.json"), "utf8"));
    for (const card of doc.cards || []) {
      const r = String(card.source_ref || "").trim();
      idStatus.set(card.unit_id, r.startsWith("كود") ? "مسند" : r.startsWith("إحالة داخلية") || r.startsWith("المجلد") ? "إحالة داخلية" : "معفى");
    }
  }
  const dupWithSourced = dupBodies.filter(g => g.some(u => idStatus.get(u) === "مسند"));
  const byId = new Map();
  for (const v of vols) for (const c of fsx.readdirSync(px.join(process.cwd(), "content/encyclopedia", v)).filter(d => /^ch\d+$/.test(d))) {
    const doc = JSON.parse(fsx.readFileSync(px.join(process.cwd(), "content/encyclopedia", v, c, "cards.json"), "utf8"));
    for (const card of doc.cards || []) byId.set(card.unit_id, card);
  }
  // التوأم اللي فضل على حالته القديمة بعد ما واحد في المجموعة اتصلح = الغلط لسه شغال.
  const splitTwins = dupBodies.filter(g => new Set(g.map(u => statusOf(byId.get(u) || {}))).size > 1);
  console.log(`تقرير توائم-بإسناد-مختلف: ${splitTwins.length} مجموعة من ${dupBodies.length}${splitTwins.length ? " — " + splitTwins.slice(0, 6).map(g => g.map(u => `${u}(${statusOf(byId.get(u) || {})})`).join(" = ")).join(" · ") : ""}`);
  console.log(`تقرير نصوص-مكررة-فيها-مسند: ${dupWithSourced.length} مجموعة من ${dupBodies.length}${dupWithSourced.length ? " — " + dupWithSourced.slice(0, 6).map(g => g.join(" = ")).join(" · ") : ""}`);
  console.log(`تقرير نصوص-مكررة: ${dupBodies.length} مجموعة${dupBodies.length ? " — " + dupBodies.slice(0, 8).map(a => a.join(" = ")).join(" · ") + (dupBodies.length > 8 ? ` … و${dupBodies.length - 8}` : "") : ""}`);
  console.log(`أكواد وهمية: ${phantom.size}${phantom.size ? " — " + [...phantom.entries()].map(([k, n]) => `${k}(${n})`).join(" · ") : ""}`);
  // أي بصمة sha256 مسجّلة مرتين في المانيفست = نفس الملف بكودين = FAIL (كود مش جديد، ده كود موجود باسم تاني).
  const shaSeen = new Map();
  for (const line of manRaw.split("\n").slice(1)) {
    const m = /[0-9a-f]{64}/.exec(line);
    if (!m) continue;
    const code = parseCsvLine(line)[0].trim().replace(/^0+(?=\d)/, "");
    if (!shaSeen.has(m[0])) shaSeen.set(m[0], []);
    shaSeen.get(m[0]).push(code);
  }
  const dupSha = [...shaSeen.entries()].filter(([, cs]) => new Set(cs).size > 1);
  // التكرار المسجّل في docs/duplicate-sources.md مسموح؛ أي تكرار جديد = FAIL.
  let dupDoc = "";
  try { dupDoc = fsx.readFileSync(px.join(process.cwd(), "docs/duplicate-sources.md"), "utf8"); } catch {}
  const dupUnlisted = dupSha.filter(([sh]) => !dupDoc.includes(sh.slice(0, 12)));
  console.log(`بصمات مكررة: ${dupSha.length} (موثّق ${dupSha.length - dupUnlisted.length} · غير موثّق ${dupUnlisted.length})${dupUnlisted.length ? " — FAIL: " + dupUnlisted.map(([sh, cs]) => `${[...new Set(cs)].join(" = ")} (${sh.slice(0, 12)}…)"`).join(" · ") : ""}`);
  // ملف أصغر من ١٠ كيلوبايت = صفحة خطأ سيرفر محفوظة بامتداد PDF، مش دليل هندسي.
  const tiny = [];
  {
    const offRaw = fsx.readFileSync(px.join(process.cwd(), "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split("\n");
    for (const line of offRaw.slice(1)) {
      const cells = parseCsvLine(line);
      const code = (cells[0] || "").trim();
      const bytes = (cells[12] || "").trim();
      if (!code || !/^\d+$/.test(bytes)) continue;
      if (Number(bytes) < 10240) tiny.push(`${code}:${cells[11] || "?"}(${bytes}B)`);
    }
  }
  // حالات معروفة فقط: أي قيمة برّاها = FAIL صريح بالصف، مش صف بيتخطى بصمت.
  const csvCells = (line) => {
    const out = []; let cur = "", q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === ",") { out.push(cur); cur = ""; } else cur += ch;
    }
    out.push(cur); return out;
  };
  const KNOWN_STATUS = new Set(["متحقق", "غير متحقق", "جزئي", "بلا ترقيم مطبوع", "ترقيم بأبواب", "بيانات-مش-وثيقة", "حالة خاصة", "citation_only", "contradicted", "متناقض", "invalid"]);
  const badStatus = [];
  {
    const offRaw2 = fsx.readFileSync(px.join(process.cwd(), "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split("\n");
    offRaw2.forEach((line, i) => {
      if (!line.trim() || line.trim().startsWith("#")) return;
      const cells = csvCells(line);
      if (i === 0 || cells[0].trim() === "code") return;
      const st = (cells[5] || "").trim();
      if (!KNOWN_STATUS.has(st)) badStatus.push(`سطر ${i + 1} (كود ${cells[0].trim()}): «${st || "فاضية"}»`);
    });
  }
  console.log(`حالات غير معروفة في page-offsets: ${badStatus.length}${badStatus.length ? " — FAIL: " + badStatus.slice(0, 8).join(" · ") : ""}`);
  const tinyUniq = [...new Set(tiny)];
  console.log(`ملفات أصغر من ١٠ ك.ب: ${tinyUniq.length}${tinyUniq.length ? " — FAIL: " + tinyUniq.slice(0, 12).join(" · ") : ""}`);
  // «دائري» اسم في الكود بس؛ اللي بيتقرأ لازم يفهم إن البطاقة بتشاور على نفسها.
  console.log("المجلد · الفصول · الأحمر · إحالة داخلية · بطاقات فجوة");
  const odd = [];
  for (const v of vols) for (const c of fsx.readdirSync(px.join(process.cwd(), "content/encyclopedia", v))) {
    const full = px.join(process.cwd(), "content/encyclopedia", v, c);
    try { if (!fsx.statSync(full).isDirectory()) continue; } catch { continue; }
    if (!/^ch\d+$/.test(c)) odd.push(`${v}/${c}`);
    for (const f of fsx.readdirSync(full)) if (f.endsWith(".json") && f !== "cards.json") odd.push(`${v}/${c}/${f} (ملف إضافي)`);
  }
  if (odd.length) console.log(`ملفات ومجلدات مش على النمط المتوقع (بتتحسب، بس مذكورة): ${odd.join(" · ")}`);
  for (const r of table) console.log(`${r.vol} · ${r.chapters} · ${r.red} · ${r.circ + r.inner} · ${r.gap}`);
  console.log(`الإجمالي · ${chAll} · ${redAll} · ${table.reduce((a, r) => a + r.circ + r.inner, 0)} · ${table.reduce((a, r) => a + r.gap, 0)}`);
  const bands = [...tally.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} → ${n}`).join(" · ");
    const _declared4 = Object.values(basisAll).reduce((a, b) => a + b, 0);
  const _sum4 = numCovAll + _declared4 + debtAll + numBadAll + numQueuedAll;
  console.log("بند ٤هـ · أرقام في المتن: " + numAll);
  console.log("       · مسنود بمصدر:        " + numCovAll);
  console.log("       · مؤلَّف معلن أصله:     " + _declared4 + " (قياس " + basisAll.own_measurement + " · خطة " + basisAll.own_plan + " · تمرين " + basisAll.exercise_data + " · محسوب " + basisAll.computed + ")");
  console.log("       · دَين مسجّل:          " + debtAll);
  console.log("       · في الطابور المسمّى:  " + numQueuedAll + " (docs/gap-numeric-cards.csv — طابور بيتقلّص، مش إعفاء)");
  console.log("       · بلا إعلان (جديد):    " + numBadAll);
  console.log("       · المجموع: " + _sum4 + " من " + numAll + (_sum4 === numAll ? "" : " ← مش مطابق، FAIL"));
  if (_sum4 !== numAll) incomplete.push(`مجموع بنود ٤هـ ${_sum4} مش مطابق لأرقام المتن ${numAll}`);
  console.log(`فصول اتعدّت: ${chaptersCounted} من ${chAll}${missingJson.length ? ` — مردّتش JSON: ${missingJson.length} (${missingJson.slice(0, 6).join(" · ")})` : ""}`);
  if (missingJson.length) incomplete.push(`${missingJson.length} فصل مردّش JSON`);
  if (WRITE_DEBT) {
    const uniq = [...new Set(debtRowsAll)].sort();
    fs.writeFileSync(DEBT_4H_FILE, uniq.join("\n") + (uniq.length ? "\n" : ""), "utf8");
    console.log(`سجل الدَين اتكتب: ${uniq.length} بطاقة في ${DEBT_4H_FILE} (ممنوع يزيد — أي زيادة = جديد = فشل)`);
  }
  if (bad4ids.length) console.log(`بطاقات 4هـ: ${bad4ids.join(" · ")}`);

  console.log(`البند · عدد الفصول: ${bands}`);
  for (const [k, n] of [...reports.entries()].sort()) console.log(`تقرير ${k}: ${n} بطاقة (كل المجلدات)`);
  // فجوات معلنة: بطاقات بتقول بنفسها إن مصدرها مش موجود (`needs_source`) — العدّاد على الشجرة كلها،
  // مرة واحدة في التشغيل الكامل. الزيادة عن التشغيل اللي قبله تحذير: الفجوة المعلنة مسموحة،
  // وانتشارها مش مسموح بالصمت. البطاقات المخفية/المندمجة مش منشورة، فمش داخلة العدّ.
  {
    const GAPS_FILE = px.join(process.cwd(), "docs/declared-gaps.txt");
    const gapCards = [];
    const hasPrintedPage = (c) => /(^|[\s·])ص\s*[0-9\u0660-\u0669]/.test(String(c.source_ref || ""));
    for (const dir of fsx.readdirSync(px.join(process.cwd(), "content/encyclopedia"))) {
      if (!/^v\d+$/.test(dir)) continue;
      for (const ch of fsx.readdirSync(px.join(process.cwd(), "content/encyclopedia", dir))) {
        if (!/^ch\d+$/.test(ch)) continue;
        const f = px.join(process.cwd(), "content/encyclopedia", dir, ch, "cards.json");
        if (!fsx.existsSync(f)) continue;
        for (const c of (JSON.parse(fsx.readFileSync(f, "utf8")).cards || [])) {
          if (c.hidden === true || c.merged_into) continue;
          if (String(c.needs_source || "").trim()) gapCards.push(c);
        }
      }
    }
    const gapNoPage = gapCards.filter((c) => !hasPrintedPage(c));
    let prev = { count: null, ids: new Set() };
    try {
      const txt = fsx.readFileSync(GAPS_FILE, "utf8");
      const m = /^#\s*prev_count:\s*(\d+)/m.exec(txt);
      prev = { count: m ? Number(m[1]) : null, ids: new Set(txt.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))) };
    } catch {}
    console.log(`فجوات معلنة: ${gapCards.length} (منها ${gapNoPage.length} بطاقة بلا رقم صفحة)`);
    if (prev.count !== null && gapCards.length > prev.count) {
      const fresh = gapCards.map((c) => c.unit_id).filter((u) => !prev.ids.has(u));
      console.log(`WARN فجوات معلنة زادت: ${gapCards.length} بعد ${prev.count} — الجديد: ${fresh.slice(0, 12).join(" · ")}${fresh.length > 12 ? ` … و${fresh.length - 12}` : ""}`);
    }
    fsx.writeFileSync(GAPS_FILE, `# prev_count: ${gapCards.length}\n# فجوات معلنة (needs_source) — البوابة بتكتب الملف كل بناء\n` + gapCards.map((c) => c.unit_id).join("\n") + "\n");
  }
  const oSha = crypto.createHash("sha256").update(fsx.readFileSync(self)).digest("hex");
  let oCommit = "غير معروف";
  try { oCommit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(); } catch {}
  // قايمة الأعطال المعروفة: ملف في الريبو (مش مصفوفة في الكود)، وبتتطبع كل بناء، وبتتحذّر لو قدمت.
  // البوابة بتفشل على الأحمر الجديد بس — والاستثناء القديم بيفضل ظاهر ومعدود.
  const KNOWN_FILE = "docs/known-failures.csv";
  let knownRows = [];
  try {
    const txt = fsx.readFileSync(px.join(process.cwd(), KNOWN_FILE), "utf8").replace(/^\uFEFF/, "");
    const lines = txt.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("#"));
    const head = parseCsvLine(lines[0]).map((h) => h.trim());
    for (const l of lines.slice(1)) {
      const cells = parseCsvLine(l);
      const o = {};
      head.forEach((h, i) => { o[h] = (cells[i] ?? "").trim(); });
      if (/^v\d+\/ch\d+$/.test(o.chapter || "")) knownRows.push(o); // صفوف مستوى الكود مش فصول
    }
  } catch { /* مفيش قايمة: كل أحمر جديد بيفشل، وده الوضع الآمن */ }
  const knownChapters = new Set(knownRows.map((r) => r.chapter));
  const knownCards = knownRows.reduce((a, r) => a + (Number(r.cards) || 0), 0);
  const newRed = redChapters.filter((c) => !knownChapters.has(c));
  // تشخيص: أي بند ولّع في كل فصل أحمر — الفصل ← البند، قبل أي تعديل.
  for (const ch of redChapters) {
    console.log(`تفصيل أحمر · ${ch} · البنود: ${(redItemMap.get(ch) || []).join(" · ") || "؟"}`);
    const msgs = redMsgMap.get(ch) || [];
    for (const m of msgs.slice(0, 3)) console.log(`    ${m.length > 400 ? m.slice(0, 400) + " …" : m}`);
    if (msgs.length > 3) console.log(`    … و${msgs.length - 3} عطل تاني في نفس الفصل`);
  }
  {
    // البند اللي بيقع على عشرات الفصول مش بيكشف عشرات عيوب — بيكشف عيب واحد في الفاحص.
    const dist = new Map();
    for (const c of newRed) for (const it of (redItemMap.get(c) || ["?"])) dist.set(it, (dist.get(it) || 0) + 1);
    const sorted = [...dist].sort((a, b) => b[1] - a[1]);
    console.log(`توزيع الأحمر الجديد (${newRed.length} فصلًا) على البنود: ${sorted.map(([k, n]) => `بند ${k} = ${n} فصلًا`).join(" · ")}`);
  }
  const stale = [...knownChapters].filter((c) => !redChapters.includes(c));
  console.log(`known failures: ${knownRows.length} rows · ${knownChapters.size} chapters (of ${chAll}) · ${knownCards} cards — ${KNOWN_FILE}`);
  if (newRed.length) console.log(`🔴 فصول حمرا مش في ${KNOWN_FILE}: ${newRed.join(" · ")}`);
  if (stale.length) console.log(`📌 استثناءات لم تبقَ حمرا (تتشال من ${KNOWN_FILE}): ${stale.join(" · ")}`);
  const nowMs = Date.now();
  const oldKnown = knownRows.filter((r) => { const d = Date.parse(r.date || ""); return Number.isFinite(d) && nowMs - d > 30 * 864e5; });
  if (oldKnown.length) console.log(`⚠️ استثناءات أقدم من ٣٠ يوم (${oldKnown.length}): ${oldKnown.map((r) => `${r.chapter} ${r.date}`).join(" · ")}`);

  // السطر البارز: رقم واحد بيتقرا من بعيد، ومكتوب في ملف البناء كمان — «٤ مش مقاس» رقم ثابت
  // مش حالة مؤقتة. مفيش رقم مكتوب بالإيد.
  const hardRed = newRed.length || phantom.size || dupUnlisted.length || tinyUniq.length || badStatus.length;
  const greenAll = chAll - redAll - nomesAll;
  // صفوف الإسناد الخارجي: بتعدّ وتطبع، ومش بتتحول لرقم مخفي في ملف.
  let citationOnly = 0;
  try {
    const cl = fs.readFileSync(path.join(process.cwd(), "docs/page-offsets.csv"), "utf8").replace(/^\uFEFF/, "").split("\n").filter((l) => l.trim());
    const hd = parseCsvLine(cl[0]).map((h) => h.trim());
    const si = hd.indexOf("status");
    for (const line of cl.slice(1)) {
      const cells = parseCsvLine(line);
      if ((cells[si] ?? "").trim() === "citation_only") citationOnly++;
    }
  } catch {}
  console.log("");
  console.log("══════════════════════════════════════════════════════════");
  // الحالة التالتة لازم تتقرا من أول سطر: «مش متقاس» مش نجاح ومش فشل — سببها إن الصفحات
  // المبنية مش موجودة. السطر القديم (OK: 0 · NOT_MEASURED: 197) كان بيتقرا فشل.
  if (nomesAll === chAll && chAll > 0) {
    console.log(`  مش متقاس — ${chAll} فصل كلهم محتاجين بناء. مفيش صفحة مبنية نقيس عليها، فمفيش حكم.`);
    console.log(`  شغّل الباني الأول: npm run prebuild && npx next build — وبعدها البوابة بتقيس.`);
  } else {
    console.log(`  OK: ${greenAll} · NOT_MEASURED: ${nomesAll} · FAIL: ${redAll} · منهم ${citationOnly} إسناد خارجي   (من ${chAll} فصلًا · معروف مسبقًا: ${redChapters.length - newRed.length})`);
    if (nomesAll > 0 && greenAll === 0 && redAll === 0) console.log(`  ⚠ كل الفصول مش متقاسة — محتاج بناء قبل الحكم.`);
  }
  try { const mf = path.join(root, "docs/catalog-missing-file.csv");
    const n = fs.readFileSync(mf, "utf8").replace(/^\uFEFF/, "").split("\n").filter(l => l.trim()).length - 1;
    if (n > 0) console.log(`  حالة missing_file: ${n} صف في كتالوج المكتبة — بيوعد بوثيقة مش موجودة (مفيش ملف، مفيش بصمة). مش «بيانات ناقصة»، ومش وثيقة.`);
  } catch {}
  console.log("══════════════════════════════════════════════════════════");
  if (nomesDetail.length) { console.log("مش مقاس — الفصل · البند:"); for (const d of nomesDetail) console.log("  · " + d); }
  let gateBase = "غير معروف";
  try { gateBase = execFileSync("git", ["rev-parse", "origin/main"], { encoding: "utf8" }).trim(); } catch {}
  const gate = {
    chapters: { total: chAll, ok: greenAll, not_measured: nomesAll, fail: redAll, known_fail: redChapters.length - newRed.length },
    not_measured_detail: nomesDetail,
    fail_chapters: redChapters,
    citation_only: citationOnly,
    // head_sha مش بيتكتب هنا: الملف متكومت، ولو حمل الكوميت بيتعدّل كل بناء
    // والشجرة مش بتفضل نضيفة. بصمة التشغيل بتتطبع في سطر RESULT تحت.
    origin_main_sha: gateBase,
    checker_sha256: oSha,
  };
  // خطوط الأساس بتتكتب بأمر صريح ومش بتتمسح بإعادة توليد الملف.
  try {
    const prev = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/gate-status.json"), "utf8"));
    if (prev.baselines) gate.baselines = prev.baselines;
  } catch { /* مفيش ملف سابق */ }
  const gj = JSON.stringify(gate, null, 1) + "\n";
  try { fs.writeFileSync(path.join(process.cwd(), "docs/gate-status.json"), gj); } catch (e) { console.log("تحذير: docs/gate-status.json مش اتكتب — " + e.message); }
  try {
    const pd = path.join(process.cwd(), "public/data");
    if (fs.existsSync(pd)) fs.writeFileSync(path.join(pd, "encyclopedia-gate.json"), gj);
  } catch (e) { console.log("تحذير: public/data/encyclopedia-gate.json مش اتكتب — " + e.message); }
  emitCoverage({ gate: "encyclopedia", measured: Math.max(0, chAll - redChapters.length), total: chAll, status: hardRed ? "fail" : "ok", reason: redChapters.length ? `${redChapters.length} فصل أحمر (منها ${newRed.length} جديد) — الحكم يخص الفصول المقاسة` : "" });
  console.log(`RESULT: ${hardRed ? "FAIL" : incomplete.length ? "INCOMPLETE" : nomesAll ? "NOT_MEASURED" : "OK"} (known ${redChapters.length - newRed.length} · new ${newRed.length} · debt-4h ${debtAll}${incomplete.length ? ` · incomplete: ${incomplete.join(" · ")}` : ""}) (checker ${oSha} on commit ${oCommit})`);
  // قرار المالك ١٧/١٢/٢٠٢٦: NOT_MEASURED = exit 2. بوابة بتعدّي وهي مش بتقيس أسوأ من بوابة فاشلة.
  const _nomes = !hardRed && !incomplete.length && !!nomesAll;
  process.exit(hardRed || incomplete.length ? 1 : _nomes ? 2 : 0);
}
const target = argTarget;
const [vol, ch] = target.split("/");
// الفاحص اللي بيقع بيسيب آخر أرقامه على الشاشة، واللي بيقراها بيفتكرها الحاضر.
// فالانهيار بيطبع CRASHED وبيخرج بغير صفر — مش بيسكت.
for (const ev of ["uncaughtException", "unhandledRejection"]) {
  process.on(ev, (err) => {
    const msg = String((err && err.message) || err || "").split("\n")[0];
    console.log(`RESULT: CRASHED — ${msg} — التشغيل اللي أنتج الأرقام دي انهار، ومفيش أرقام صالحة منّه.`);
    process.exit(2);
  });
}
const root = process.cwd();
const fail = [];
const notes = [];
// ثلاث حالات مش حالتين: صح / غلط / مش عارف. «مش عارف» مينفعش يطلع FAIL — بوابة بتفشل على حاجة
// مش عارفاها بتعلّم الناس يتجاهلوها. وبيطلع سطر NOT_MEASURED صريح، مش OK صامت.
const notMeasured = [];
function nm(n, msg) { console.log(`NOMES ${n}. ${msg}`); notMeasured.push(n); }
function ok(n, msg) { console.log(`OK   ${n}. ${msg}`); }
function bad(n, msg) { console.log(`FAIL ${n}. ${msg}`); fail.push(n); }
function warn(n, msg) { console.log(`WARN ${n}. ${msg}`); }

// ---------- قراءة الملفات ----------
function parseCsv(file) {
  const raw = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (q) {
      if (c === '"' && raw[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => String(x).trim() !== ""));
}

// نوع الفصل يعلنه الريبو، والبوابة تقراه بدل ما تستنتج من الوسوم.
const typesPath = path.join(root, "docs/chapter-types.csv");
const chapterTypes = new Map();
if (fs.existsSync(typesPath)) {
  for (const line of fs.readFileSync(typesPath, "utf8").split("\n").slice(1)) {
    const [k, v] = parseCsvLine(line);
    if (k && v) chapterTypes.set(k.trim(), v.trim());
  }
}
let CHAPTER_TYPE = chapterTypes.get(`${vol}/${ch}`) || "sourced";
// بنود ٤ · ٤ب · ٤ج · ٦ · ٧ تُطبَّق على الفصول المسندة فقط.
let SOURCED = CHAPTER_TYPE === "sourced";
const cardsPath = path.join(root, "content/encyclopedia", vol, ch, "cards.json");
const manifestPath = path.join(root, "content/encyclopedia", vol, "manifest.json");
const srcManifest = parseCsv(path.join(root, "docs/source-manifest.csv"));
const LIC_COL = (srcManifest[0] || []).map((x) => String(x).trim()).indexOf("license");
// صفوف إزاحات طبعة تانية (بصمتها مش بصمة المانيفست) بدائل مش مدايات تانية:
// الوثيقة اللي المانيفست بيشور عليها بالبصمة هي المرجع.
const SHA_COL = (srcManifest[0] || []).map((x) => String(x).trim()).indexOf("sha256");
const SHA_HIST_COL = (srcManifest[0] || []).map((x) => String(x).trim()).indexOf("sha256_historical");
const manifestSha = new Map();
// ١٥ ديسمبر ٢٠٢٦ (عيب مقيس): كان `set` مش `add` — فالكود اللي ليه أكتر من صف في المانيفست
// (زي ١٠٤ بثلاثة أجزاء) كان بيحتفظ ببصمة **آخر صف بس**، وصفوف الإزاحة بتاعة الأجزاء التانية
// كانت بتتشال قبل الفحص. النتيجة: ٢٥ بطاقة بتستشهد بصفحات ٢٤٨–٣٦٧ (الجزء ٢) كانت بتتحول
// «بره كل المدايا» والمدى موجود ومقيس. البصمات بتتجمّع لكل صفوف الكود.
for (const row of srcManifest.slice(1)) {
  const code = String(row[0] || "").trim();
  if (!code) continue;
  if (!manifestSha.has(code)) manifestSha.set(code, new Set());
  const set = manifestSha.get(code);
  for (const v of [String(row[SHA_COL] || "").trim().toLowerCase(), String(row[SHA_HIST_COL] || "").trim().toLowerCase()]) if (v) set.add(v);
}
// ١٥ ديسمبر ٢٠٢٦: كود ٣٣٦ بيدل على وثيقة مختلفة في السجلين (MLIT pamphlet في source-manifest
// مش على القرص · USBR Water Measurement Manual في library-manifest وهو عندنا ومتحقق).
// القبول مضيّق: بصمة سجل المكتبة بتضاف **بس للكود اللي ملفه في سجل المصادر مش موجود على القرص دلوقتي**.
// والحكم على وجود الملف على القرص، مش على عمود file_state (العمود ده قياس اتعمل على جهاز تاني).
{
  const libRaw = parseCsv(path.join(root, "docs/library-manifest.csv"));
  const libHead = (libRaw[0] || []).map((x) => String(x).trim());
  const libCode = libHead.indexOf("code"), libSha = libHead.indexOf("sha256");
  const offPath = (srcManifest[0] || []).map((x) => String(x).trim()).indexOf("file_path");
  const libRoots = [process.env.MAJRA_LIBRARY_ROOT || "", path.join(root, "library"), "/downloads"].filter(Boolean);
  const onDisk = new Set();
  for (const row of srcManifest.slice(1)) {
    const code = String(row[0] || "").trim();
    const rel = String(row[offPath] || "").trim();
    if (code && rel && libRoots.some((rt) => fs.existsSync(path.join(rt, rel)))) onDisk.add(code);
  }
  for (const row of libRaw.slice(1)) {
    const code = String(row[libCode] || "").trim();
    const sha = String(row[libSha] || "").trim().toLowerCase();
    if (!code || !sha || onDisk.has(code)) continue;
    if (!manifestSha.has(code)) manifestSha.set(code, new Set());
    manifestSha.get(code).add(sha);
  }
}
const offsetsRaw = parseCsv(path.join(root, "docs/page-offsets.csv"));
const offHead0 = (offsetsRaw[0] || []).map((x) => String(x).trim());
const OFF_SHA = offHead0.indexOf("file_sha256");
const offsets = offHead0.length ? [offsetsRaw[0], ...offsetsRaw.slice(1).filter((row) => {
  const code = String(row[0] || "").trim();
  const sha = String(row[OFF_SHA] || "").trim().toLowerCase();
  if (!sha) return true;
  const known = manifestSha.get(code);
  if (!known || !known.size) return true;
  return known.has(sha);
})] : offsetsRaw;

const cardsDoc = JSON.parse(fs.readFileSync(cardsPath, "utf8"));
const volManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const cards = cardsDoc.cards || [];
// نوع الفصل يتبع البطاقات مش موضعها: إعادة الترقيم بتنقل الفصل لاسم جديد فيسقط تعيينه
// في docs/chapter-types.csv، والبطاقات نصّها ما اتغيّرش. لو السجل مش منصّص على الفصل
// وكل بطاقاته معلنة «قياس داخلي» بنفسها، الفصل قياس داخلي — نفس الحكم في أي موضع.
if (!chapterTypes.has(`${vol}/${ch}`) && cards.length && cards.every((c) => String(c.source_ref || "").replace(/\uFEFF/g, "").replace(/\s+/g, " ").trim().startsWith("قياس داخلي"))) {
  CHAPTER_TYPE = "قياس داخلي";
  SOURCED = false;
  notes.push(`نوع الفصل مستنتج من البطاقات (${cards.length} بطاقة كلها «قياس داخلي») — docs/chapter-types.csv مالوش صف لـ${vol}/${ch}`);
}

// أكواد من إنتاج المنصة — مسودة لا مصدر (بند ٢)
const INTERNAL_CODES = new Set(["82", "83", "84"]);

// مصطلحات متشابهة تُخلط (بند ٣) — من الكتالوج
const CONFUSED = [
  [/مقاومة\s+(ظاهرية|نوعية)/, "مقاومة مكان مقاومية"],
  [/حزان/, "حزان مكان خزان"],
  [/منصوب/, "منصوب مكان منسوب"],
  [/مسامى/, "مسامى مكان مسامية"],
];
// أرقام بالكلمات (بند ٨)
const NUMBER_WORDS = [
  [/(مئة|مائة|ألف|عشرة|عشر|مليون|مليار)\s+(مرة|مرات|أضعاف|أمثال)/, "رقم بالكلمات بدل الخانات"],
  [/(واحد|واحدة)\s+(قدم|متر|كيلومتر|هكتار|بوصة|مليمتر)/, "وحدة مكتوبة بكلمة «واحد»"],
];

// ---------- ١. الكود من المانيفست ----------
const normCode = (x) => String(x).trim().replace(/^0+(?=\d)/, "");

// pdf:N — موضع في الملف، مش رقم صفحة مطبوع (docs/card-audit-method.md §21).
// مقبولة كصيغة إسناد فقط لما خريطة الإزاحة ماتقدرش تطلّع صفحة مطبوع للصفحة دي.
// لو الصفحة ليها مقابل مطبوع في docs/page-offsets.csv، pdf:N مرفوضة والصفحة المطبوعة هي المطلوبة —
// من غير الحاجز ده تبقى باب خلفي يتخطى التحقق كله.
const pdfRe = /كود\s+([0-9\u0660-\u0669]+)[^·]*·\s*pdf\s*:\s*([0-9\u0660-\u0669]+)\s*$/i;
const arToInt = (v) => Number(String(v).replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)));
const rowsForCode = new Map();
for (const row of offsets) {
  const c = normCode(row[0]);
  if (!c || String(row[0]).trim().startsWith("#")) continue;
  if (!rowsForCode.has(c)) rowsForCode.set(c, []);
  rowsForCode.get(c).push(row);
}
const printedPageExists = (code, n) => {
  for (const r of rowsForCode.get(normCode(code)) || []) {
    const d = offsetDelta(r[3]);
    if (!d.parsed) continue;
    for (const v of d.ds) if (n - v >= 1) return true;
  }
  return false;
};
const pdfRefOk = (ref) => {
  const m = pdfRe.exec(String(ref).trim());
  if (!m) return false;
  return !printedPageExists(m[1], arToInt(m[2]));
};
// القراءة بالاسم مش بالرقم: العمود اللي بيتقرا برقم بيكسر في صمت أول ما عمود يتضاف قبله.
const manHdr = (srcManifest[0] || []).map((x) => String(x).trim());
const manCol = (name) => manHdr.indexOf(name);
const COL_SHA = manCol("sha256"), COL_LIC = manCol("license"), COL_FILE = manCol("file"), COL_TITLE = manCol("title");
if (COL_SHA < 0 || COL_LIC < 0) {
  console.log(`🔴 المانيفست ناقص عمود لازم: ${[COL_SHA < 0 ? "sha256" : "", COL_LIC < 0 ? "license" : ""].filter(Boolean).join(" + ")} — الأعمدة الحالية: ${manHdr.join(",")}`);
  process.exitCode = 1;
}
const manifestCodes = new Set(srcManifest.slice(1).map(r => normCode(r[0])));
// أقصى مدى مسجل لكل كود — عشان «مسحنا N صفحة» يتقارن بحاجة، مش يتقبل كنص حر.
const MANIFEST_PAGES = (() => {
  const head = srcManifest[0] || [];
  const ip = head.indexOf("pages_measured"), ipg = head.indexOf("pages");
  const m = new Map();
  for (const r of srcManifest.slice(1)) {
    const code = normCode(r[0]);
    // الوثيقة ممكن تكون أجزاء (104 = 3 صفوف). مداها الكلي مجموع صفوفها، مش أكبر صف —
    // وإلا «مسحنا 662» على وثيقة من تلات أجزاء يبان أكبر من المدى وهو صح.
    const n = Number(r[ip] || 0) || Number(r[ipg] || 0) || 0;
    if (code && n) m.set(code, (m.get(code) || 0) + n);
  }
  return m;
})();
const licenseOf = new Map(srcManifest.slice(1).map(r => [normCode(r[0]), COL_LIC >= 0 ? String(r[COL_LIC] || "").trim() : ""]));
const usedCodes = new Set();
const codeRe = /كود\s+(\d+)/g;
const internalMeasure = new Set(
  fs.existsSync(path.join(root, "docs/internal-measure.txt"))
    ? fs.readFileSync(path.join(root, "docs/internal-measure.txt"), "utf8").split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#"))
    : []
);
// الإعفاء بيتقيّم بنوع البطاقة، مش بموضع الفصل: نقل الفصل (ch09 -> ch10) مش المفروض
// يغيّر حكم بطاقة نصّها ما اتغيّرش. البادئة «قياس داخلي» هي العلامة، والتطبيع بيشيل
// BOM والمسافات الزايدة عشان اختلاف التنسيق ميسقّطش الإعفاء.
const normRef = (c) => String(c.source_ref || "").replace(/\uFEFF/g, "").replace(/\s+/g, " ").trim();
const isInternalMeasure = (c) => normRef(c).startsWith("قياس داخلي")
  || internalMeasure.has(c.unit_id) || internalMeasure.has(target) || internalMeasure.has(vol + "/*");
for (const c of cards) {
  if (isInternalMeasure(c)) continue; // فصل بيوصف المكتبة مش مطالب يحيل نفسه لصفحة
  for (const m of (c.source_ref || "").matchAll(codeRe)) usedCodes.add(normCode(m[1]));
  if (isInternalMeasure(c)) continue;
  for (const m of ((c.title || "") + " " + (c.body || "")).matchAll(codeRe)) usedCodes.add(normCode(m[1]));
}
const missingCodes = [...usedCodes].filter(x => !manifestCodes.has(x));
missingCodes.length
  ? bad(1, `أكواد ليست في docs/source-manifest.csv: ${missingCodes.join(" · ")}`)
  : ok(1, `كل الأكواد (${usedCodes.size}) موجودة في المانيفست: ${[...usedCodes].sort().join(" · ")}`);

// ---------- ٢. لا مصدر من إنتاج المنصة ----------
const internal = [...usedCodes].filter(x => INTERNAL_CODES.has(x));
internal.length
  ? bad(2, `أكواد من إنتاج المنصة (مسودة لا مصدر): ${internal.join(" · ")}`)
  : ok(2, "لا استشهاد بأي ملف من إنتاج المنصة");

// ---------- ٣. مصطلحات متشابهة ----------
const termHits = [];
for (const c of cards) {
  const text = `${c.title} ${c.body} ${c.source_ref}`;
  for (const [re, why] of CONFUSED) if (re.test(text)) termHits.push(`${c.unit_id}: ${why}`);
}
termHits.length ? bad(3, termHits.join(" | ")) : ok(3, "لا خلط بين المصطلحات المتشابهة");

// ---------- ٤. الصفحة المطبوعة وإزاحتها ----------
// أربع حالات مسموحة: متحقق (verified) · جزئي (partial) · غير متحقق (unmeasured) · متناقض (contradicted).
// الغياب التام للصف = FAIL، والصدق عن نقص القياس أو عن تعارض معلن = WARNING.
// «متناقض» اتضافت بعد ما الحالة كانت بتتسمّى «غير متحقق» غلط: سطر الإزاحة كان بيقول
// no_printed_numbering وملف إعادة الترقيم بيفترض ترقيم مطبوع — الحالتين مش واحد.
const offsetVerified = new Set();
const offsetPartial = new Set();
const offsetUnmeasured = new Set();
const offsetContradicted = new Set();
for (const row of offsets) {
  const code = String(row[0] || "").trim();
  if (row.some(cell => String(cell).trim() === "متحقق")) offsetVerified.add(code);
  else if (row.some(cell => String(cell).trim() === "جزئي")) offsetPartial.add(code);
  else if (row.some(cell => String(cell).trim() === "غير متحقق")) offsetUnmeasured.add(code);
  else if (String(row[15] || "").trim().startsWith("بلا ترقيم")) offsetUnmeasured.add(code);
  if (row.some(cell => ["contradicted", "متناقض"].includes(String(cell).trim()))) offsetContradicted.add(code);
}
const srcShape = /^(?:.*?[(（]\s*)?كود\s+(\d+).*·\s*ص\s+\S.*$/;
// تصنيف الوسوم الأربعة (قرار المالك):
//   كود N · ص X  = مسند   |   فجوة · …  = فجوة معلنة   |   إرشاد · بلا إسناد = إرشادي مؤلَّف   |   انتقال = حدود نطاق
const authoredPath = path.join(root, "docs/authored-chapters.txt");
const authoredList = fs.existsSync(authoredPath)
  ? new Set(fs.readFileSync(authoredPath, "utf8").split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#")))
  : new Set();
const DIGITS = /[0-9\u0660-\u0669]/;
// الرمز الرياضي (y2 · S0 · Qi · ECiw) مش قيمة عددية — يتشال قبل السؤال «فيه رقم؟».
const hasNumber = (t) => DIGITS.test(String(t || "")
  .replace(/(?:جدول|شكل|الشكل|جدول رقم|مثال|معادلة|بند|حالة|خطوة|مرحلة|Table|Fig|Figure|Example|Eq|Section|Sec|§)\s*[\d\u0660-\u0669]+(?:[-.]\d+)*/g, " ")
  .replace(/\b[A-Za-z][A-Za-z0-9]*(?:-\d+)*\b/g, " "));
// قاعدة المالك: بطاقة تعلن بنفسها إن المكتبة اتفحصت ومفيش مصدر = فجوة معلنة، مش استشهاد.
// الحكم على حقل source_ref نفسه (الوسم)، مش بحث عن كلمة في نص حر.
const declaredGap = /فُ?حصت|لا مصدر|غير متوفر/;
// استشهاد بالبند/المؤشّر — قرار المالك ١٥ ديسمبر ٢٠٢٦:
// (١) بند: § + معرّف وثيقة قبل العلامة + بند بعدها.
// (٢) جدول/شكل مرقّم: معرّف وثيقة قبل الكلمة + رقم المؤشّر بعدها (نفس الصنف: مؤشّر جوّا وثيقة مرقّمة).
// الشرط في الحالتين: معرّف وثيقة موجود + رقم موجود. أي واحد ناقص → «غير معروف» زي الأول.
// ومش بيعفّي من الاقتباس: check-body-numbers وcheck-direction-quote زي ما هم.
function clauseRef(ref) {
  const r = String(ref || "").trim();
  const hasDoc = (t) => /[A-Za-z]{2,}[\s-]*\d/.test(t) || /[A-Za-z]{3,}/.test(t);
  const hasNum = (t) => /[A-Za-z0-9٠-٩]/.test(t);
  const i = r.indexOf("§");
  if (i >= 0) {
    const before = r.slice(0, i).replace(/[·,،;؛\s]+$/g, "").trim();
    return hasDoc(before) && hasNum(r.slice(i + 1));
  }
  const marker = r.match(/(الجدول|جدول|الأشكال|الشكل|شكل|\bTables?\b|\bFigures?\b|\bFig\.?|\bSections?\b|\bSec\.?|\bParagraphs?\b|\bPara\.?)/);
  if (marker) {
    const before = r.slice(0, marker.index).replace(/[·,،;؛\s]+$/g, "").trim();
    return hasDoc(before) && hasNum(r.slice(marker.index + marker[0].length));
  }
  return false;
}

const tagOf = (c) => {
  // ١٥ ديسمبر ٢٠٢٦: التطبيع قبل التصنيف. «مؤلَّف» و«مؤلف» نفس الكلمة بترتيب حركات مختلف،
  // وكانت المقارنة الحرفية بترفض الشكل اللي فيه حركات فالبطاقة تطلع «غير معروف» وهي معلنة الأصل.
  // بنشيل التشكيل والتطويل من الطرفين قبل أي مطابقة.
  const r = String(c.source_ref || "").trim().replace(/[\u064B-\u0652\u0670\u0640]/g, "");
  // بطاقة بلا وسم خالص (advisory): تعليق فريق المنصة، مش استشهاد — تُقرأ «إرشاد» مش «غير معروف».
  if (!r) return "إرشاد";
  // الوسوم الصريحة أولًا: «مفهوم · شرح تعليمي بلا مصدر خارجي» بيطابق declaredGap («لا مصدر»)
  // وكان بيتحسب فجوة، فتضخم عدّ الفجوات. الحكم: الوسم الصريح يحكم على نفسه قبل أي نمط نصي.
  if (r.startsWith("مفهوم")) return "مفهوم";
  if (r.startsWith("مخالف")) return "مخالف";
  if (r.startsWith("مش ادعاء")) return "مش ادعاء";
  if (r.startsWith("قيمة قياسية")) return "قيمة قياسية";
  if (/^مؤلف/.test(r)) return "مؤلف";
  if (declaredGap.test(r)) return "فجوة";
  if (r.startsWith("كود")) return "مسند";
  // صيغة v9: «Freeze & Cherry (كود 41) · ص 4» — الكود في قوس بعد اسم المصدر، وده استشهاد كامل.
  if (/[(（]\s*كود\s*[\d٠-٩]+/.test(r)) return "مسند";
  // «فحص كود N كاملًا» = ملاحظة قياس داخلية على وثيقة، مش استشهاد.
  if (/^فحص\s+كود/.test(r)) return "قياس داخلي";
  // الوسوم الخمسة المعتمدة: مسند · مكتوب · إحالة داخلية · فجوة · قياس داخلي.
  // «إحالة داخلية» إحالة على المجلد نفسه — غير مسندة، زي «المجلد N · ص X» القديمة.
  if (r.startsWith("إحالة داخلية")) return "إحالة داخلية";
  if (r.startsWith("فجوة")) return "فجوة";
  if (r.startsWith("إرشاد")) return "إرشاد";
  // وسم قديم (سابق للتصنيف الرباعي): يُقرأ «إرشاد» لحد ما الكتّاب يهاجروا، عشان المحتوى المنشور ما يبقى أحمر.
  if (r === "مؤلَّف · بلا إسناد") return "إرشاد";
  // وسم للرقم القياسي غير المتحقَّق: مسموح بالرقم، ولازم اسم المرجع المعتاد في نفس السطر.
  if (r.startsWith("قيمة قياسية")) return "قيمة قياسية";
  // بطاقة تعريفية بلا رقم وبلا ادعاء عن العالم.
  if (r.startsWith("مفهوم")) return "مفهوم";
  // بطاقة تعلن أن رقمها يخالف صفحتها المسندة — مسموح بالرقم، ومش بتعد في نسبة الإسناد.
  if (r.startsWith("مخالف")) return "مخالف";
  // سؤال مراجعة · ملخص · قاموس · عدّ: مش ادعاء عن العالم، مش محتاج مصدر ومش محسوب في أي نسبة.
  if (r.startsWith("مش ادعاء")) return "مش ادعاء";
  if (r === "انتقال") return "انتقال";
  // مرجع داخلي دائري («المجلد N · ص X») — مش استشهاد خارجي: عدّاد الدائري، مش وسم غير معروف.
  if (r.startsWith("المجلد")) return "دائري";
  // معطيات تمرين: أرقام افتراضية معلنة في المتن — نظير given في السلاسل. الوسم لوحده مش كفاية، الجملة هي الشرط.
  if (/^معطيات تمرين/.test(r)) return "معطيات تمرين";
  // قياس داخلي على صفوف مانيفست المكتبة — لا صفحة ولا عدّاد (تقرير منفصل).
  if (r.startsWith("قياس داخلي")) return "قياس داخلي";
  // مرجع خارجي: رابط وتاريخ ونوع وجهة بلا كود وبلا صفحة — مصدر قابل للتحقق مش ملف في مكتبتنا.
  if (r.startsWith("مرجع خارجي")) return "مرجع خارجي";
  // «بند مرجعي» — قرار المالك ١٥ ديسمبر ٢٠٢٦: أدلة USACE ولوائح CFR مرقّمة بالبنود (§) مش بالصفحات،
  // فالاستشهاد بالبند شكل استشهاد صحيح مش تسريب. المعرّف = § + معرّف الوثيقة (كود دليل أو اختصار
  // معتمد في ملف المصادر) قبل العلامة، وبند/رقم بعدها.
  // **مش بيعفّي من الاقتباس**: check-body-numbers وcheck-direction-quote زي ما هم — الوسْم بيصنّف
  // الشكل، مش بيسقّط شرط الاقتباس.
  if (clauseRef(r)) return "بند مرجعي";
  return "غير معروف";
};
const byTag = { مسند: [], مؤلف: [], فجوة: [], إرشاد: [], "إحالة داخلية": [], انتقال: [], "دائري": [], "قياس داخلي": [], "معطيات تمرين": [], "غير معروف": [],
  "مش ادعاء": [], "قيمة قياسية": [], "مفهوم": [], "مخالف": [], "مرجع خارجي": [], "بند مرجعي": [] };
// أي وسم جديد يبقى مفتاحًا جاهزًا: الوسم اللي مالوش خانة بيوقّع الفاحص، والفاحص الواقع بيخلّي الكاتب يشك في شغله مش في الأداة.
for (const c of cards) (byTag[tagOf(c)] ||= []).push(c);
// تقرير (مش فشل): ادعاءات عن العالم جوّه بطاقات معفاة بوسم «مش ادعاء».
// «مش ادعاء» لازم تبقى آمنة؛ لو بتخبّي أحكامًا على العالم فهي ملجأ مش تصنيف.
const WORLD_CLAIM = /أكثر من|أقل من|أفضل|يتحمل|يقاوم|يسمح بـ|الأنسب|الأقوى|أطول|أقصر|أرخص|أغلى|أسرع|أبطأ|لا يحتاج|يغني عن/;
const exemptWorld = (byTag["مش ادعاء"] || []).filter(c => WORLD_CLAIM.test(String(c.body || "")));
if (exemptWorld.length) console.log(`تقرير world-claims-in-exempt: ${exemptWorld.length} بطاقة وسمها «مش ادعاء» ومتنها حكم على العالم${exemptWorld.length ? " — " + exemptWorld.slice(0, 12).map(c => c.unit_id).join(" · ") + (exemptWorld.length > 12 ? ` … و${exemptWorld.length - 12}` : "") : ""}`);
// تقرير (مش فشل): بطاقة سندها «كود N» بلا صفحة — بتقول «مصدر» ومش بتقول «فين».
// الحكم على حقلين: وجود الكود، وغياب «ص». مفيش كلمة بتعفي، ومفيش بحث نص حر.
const codeOnly = cards.filter(c => /كود\s*[0-9٠-٩]/.test(String(c.source_ref || "")) && !/ص/.test(String(c.source_ref || "")));
if (codeOnly.length) console.log(`تقرير مسندة-بلا-صفحة: ${codeOnly.length} بطاقة سندها كود بلا صفحة${codeOnly.length ? " — " + codeOnly.slice(0, 12).map(c => c.unit_id).join(" · ") + (codeOnly.length > 12 ? ` … و${codeOnly.length - 12}` : "") : ""}`);
// تقرير (مش فشل): إحالة داخلية اسم قسمها = عنوان البطاقة — البطاقة بتشاور على نفسها.
const selfRef = cards.filter(c => {
  const rf = String(c.source_ref || "").trim();
  if (!(rf.startsWith("المجلد") || rf.startsWith("إحالة داخلية"))) return false;
  const seg = rf.split("·").map(x => x.trim()).filter(Boolean);
  const name = seg.length > 2 ? seg[seg.length - 1] : "";
  const title = String(c.title || "").trim();
  return !!name && (name === title || title.includes(name) || name.includes(title));
});
if (selfRef.length) console.log(`تقرير إحالة-بعنوان-مطابق: ${selfRef.length} بطاقة — ${selfRef.slice(0, 12).map(c => c.unit_id).join(" · ")}${selfRef.length > 12 ? ` … و${selfRef.length - 12}` : ""}`);
// تقرير (مش فشل): جسم بينتهي بحرف قطع — جملة اتقطعت في النص، والطول مش بيمسكها.
const TRUNC = /[:،؛\-–—]\s*$|\s(?:و|أو)\s*$/;
const truncated = cards.filter(c => TRUNC.test(String(c.body || "").trim())).map(c => c.unit_id);
if (truncated.length) console.log(`تقرير أجسام-مقطوعة: ${truncated.length} بطاقة — ${truncated.slice(0, 12).join(" · ")}${truncated.length > 12 ? ` … و${truncated.length - 12}` : ""}`);
// تقرير: وسم «معطيات تمرين» بلا جملة تعلنها في المتن — الباب الخلفي اللي الوسم لازم يتقفل دونه.
const givensBad = cards.filter(c => /^معطيات تمرين/.test(String(c.source_ref || "").trim()) && !/معطيات\s+(?:افتراضية|التمرين)/.test(String(c.body || ""))).map(c => c.unit_id);
if (givensBad.length) console.log(`تقرير معطيات-بلا-إعلان: ${givensBad.length} بطاقة — ${givensBad.slice(0, 12).join(" · ")}`);
// بطاقة تعلن فجوتها برقم مصدر مطلوب (needs: acquisition): مش «أحمر» — بتتعدّ في عمود «بطاقات فجوة».
// الحكم على الحقل source_ref نفسه، مش على بحث في النص.
function isGapAcq(c) { const r = String(c.source_ref || "").trim(); return /^فجوة/.test(r) && /needs:\s*acquisition/.test(r); }
// قرار المالك (١٤ ديسمبر ٢٠٢٦): بطاقة عليها `needs_source` = فجوة معلنة بنفسها، مش FAIL.
// البطاقة بتقول «المصدر المطلوب: <اسم الوثيقة>» بدل ما تخترع رقم صفحة.
// الباب مش مفتوح: كود مش في المانيفست يفضل FAIL (البند ١)، وصفحة خارج المدى تفضل FAIL (check-offset-range).
const hasNeedsSource = (c) => Boolean(String(c.needs_source || "").trim());
const taggedBad = [];
const gapNoFormula = [];
const gapNumericQueued = [];
let GAP_NUMERIC_QUEUE = new Set();
try {
  const csvTxt = fs.readFileSync("docs/gap-numeric-cards.csv", "utf8").split("\n").slice(1);
  GAP_NUMERIC_QUEUE = new Set(csvTxt.map((l) => (parseCsvLine(l)[0] || "").trim()).filter(Boolean));
} catch { GAP_NUMERIC_QUEUE = new Set(); }
const GAP_ABSENCE = /لم يُ?ذكر|لم يَ?ذكر|مفيش قيمة|مفيش رقم|فجوة معلنة|المصدر مش بيحدد|المصدر لا يحدد|بلا رقم في المصدر|غير متوفر|لا يوجد في المصدر|لم أجد/;
// هوية الوثيقة (إصدار · طبعة · سنة) مش قياس: رقم بيوصف الوثيقة نفسها يجوز في الفجوة،
// ورقم بيوصف العالم لازم مصدر. التمييز على شكل الرقم ومكانه، مش على وجوده.
const stripIdentity = (t) => String(t || "")
  .replace(/(?:Version|version|الإصدار|إصدار|نسخة|طبعة|v)\s*\d+(?:\.\d+)*/g, " ")
  .replace(/\b(?:19|20)\d{2}\b/g, " ")
  .replace(/\b\d+\.\d+\s*(?:Beta|beta|بيتا)\b/g, " ");
for (const t of ["فجوة", "إرشاد", "انتقال"]) {
  for (const c of byTag[t]) {
    if (isGapAcq(c)) continue;
    // الفجوة اللي بتعلن مصدرها المطلوب: الرقم جوّاها محتوى الفجوة، مش قيمة تصميم.
    // بدون سطر «المصدر المطلوب:» الرقم يفضل ممنوع — مفيش فجوة بلا اسم.
    const declaresNeed = /المصدر المطلوب\s*:/.test(String(c.body || ""));
    if (t === "فجوة" && declaresNeed) continue;
    if (t === "فجوة") {
      if (String(c.quote || "").trim()) { taggedBad.push(`${c.unit_id}: وسم «فجوة» ومعاها اقتباس — تناقض`); continue; }
      // قرار المالك ١٤ ديسمبر ٢٠٢٦: الشرط مركّب — صيغة غياب + مفيش قيمة مقيسة.
      // البطاقات المصنّفة في docs/gap-numeric-cards.csv (قياس وكيل التدقيق) = طابور مسمّى،
      // وأي بطاقة فجوة فيها رقم ومش في الملف = FAIL. الطابور بيتقلّص، والجديد بيوقف البناء.
      if (hasNumber(stripIdentity(c.body))) {
        if (GAP_NUMERIC_QUEUE.has(c.unit_id)) { gapNumericQueued.push(c.unit_id); continue; }
        taggedBad.push(`${c.unit_id}: وسم «فجوة» وفيه رقم مقيس ومش في docs/gap-numeric-cards.csv`);
        continue;
      }
      if (!GAP_ABSENCE.test(String(c.body || ""))) { gapNoFormula.push(c.unit_id); continue; }
    }
    if (hasNumber(stripIdentity(c.body))) taggedBad.push(`${c.unit_id}: وسم «${t}» وفيه رقم`);
  }
}
if (gapNumericQueued.length) console.log(`طابور فجوة-فيها-رقم: ${gapNumericQueued.length} بطاقة مصنّفة في docs/gap-numeric-cards.csv (طابور مسمّى، مش إعفاء صامت)`);
if (gapNoFormula.length) {
  console.log(`طابور فجوة-بلا-صيغة-غياب: ${gapNoFormula.length} بطاقة موسومة «فجوة» ومتنها مفيهوش صيغة غياب صريحة — محتاجة صياغة، مش إعفاء`);
  fs.writeFileSync("docs/gap-no-formula.txt", "# بطاقات موسومة «فجوة» ومتنها مفيهوش صيغة غياب صريحة — البوابة بتكتب الملف كل بناء.\n" + gapNoFormula.join("\n") + "\n");
}
const gapAcqCards = cards.filter(isGapAcq).map(c => c.unit_id);
if (gapAcqCards.length) console.log(`تقرير بطاقات-فجوة: ${gapAcqCards.length} بطاقة — ${gapAcqCards.join(" · ")}`);
// نسخة مبكرة من سجلّ «كود بلا صفحة» — البند 4هـ بيتقاس قبل تعريف السجل في الملف،
// والنداء المباشر عليه كان بيرمي TDZ وبيسقّط ٢١ فصل.
let _codesOnlyEarly = null;
function codesOnlyEarly() {
  if (_codesOnlyEarly) return _codesOnlyEarly;
  const f = path.join(process.cwd(), "docs/source-code-only.txt");
  const list = fs.existsSync(f)
    ? fs.readFileSync(f, "utf8").split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#")).map(l => l.split("|")[0].trim())
    : [];
  _codesOnlyEarly = new Set(list);
  return _codesOnlyEarly;
}
// أنواع صفحة المرجع: قاموس مسمّى في docs/page-kinds.txt. النوع المش معروف بيطلع بالاسم،
// ومحدش بيغيّر source_ref بسببه — النوع بيوصف شكل الإحالة بس.
const PAGE_KIND_FILE = path.join(process.cwd(), "docs/page-kinds.txt");
const pageKindList = fs.existsSync(PAGE_KIND_FILE)
  ? fs.readFileSync(PAGE_KIND_FILE, "utf8").split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#"))
  : [];
const pageKindSet = new Set(pageKindList);
const pageKindOf = (c) => {
  const ex = String(c.page_kind || "").trim();
  if (ex) return ex;
  const ref = String(c.source_ref || "");
  if (/الأبواب\s*[\d\u0660-\u0669]+\s*[–\-]\s*[\d\u0660-\u0669]+/.test(ref)) return "chapter_range";
  if (/ص\s*[\d\u0660-\u0669]+-[\d\u0660-\u0669]+/.test(ref)) return "section_page";
  return "";
};
const pageKindTally = {}; const pageKindBad = [];
for (const c of cards) {
  const k = pageKindOf(c);
  if (!k) continue;
  pageKindTally[k] = (pageKindTally[k] || 0) + 1;
  if (!pageKindSet.has(k)) pageKindBad.push(`${c.unit_id}: «${k}»`);
}
console.log(`تقرير أنواع-الصفحة (${pageKindList.length} نوع معروف: ${pageKindList.join(" · ")}): ${Object.entries(pageKindTally).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`).join(" · ") || "—"}`);
if (pageKindBad.length && SOURCED) bad(4, `نوع صفحة مش معروف: ${pageKindBad.slice(0, 8).join(" · ")}`);

// 4د — تقرير: كل رقم في متن أي بطاقة لازم يكون مغطى بمصدر بصفحة، أو جنبه سطر «المصدر المطلوب:».
// مفيش وسم بيعفي رقمًا: لا «مش ادعاء» ولا «سؤال مراجعة» ولا «مفهوم» ولا «قياس داخلي».
let numTotal4 = 0, numCovered4 = 0, numQueued4 = 0, numCoveredLatin4 = 0; const numBad4 = [];
const basisTally = { own_measurement: 0, own_plan: 0, exercise_data: 0, computed: 0 };
const debt4 = []; const debtRows = [];
const AUTHORED_BASIS = new Set(["own_measurement", "own_plan", "exercise_data", "computed"]);
const basisBad = [];
for (const c of cards) {
  const body = String(c.body || "");
  if (!hasNumber(stripIdentity(body))) continue;
  numTotal4 += 1;
  const ref = String(c.source_ref || "").trim();
  // \d في JS لاتيني بس؛ سطور الإسناد فيها أرقام هندية (ص ١٦أ-١)، فالفحص على الفئتين.
  // قرار المالك (١٥ ديسمبر ٢٠٢٦): الصفحة المطبوعة تتقبل بترميز الوثيقة نفسها كمان —
  // «p. 1-1» · «pp. 2-3» · «p. V-5-5» — جنب «ص 1-1». الشرط زي ما هو (كود + صفحة)،
  // ومفيش إعفاء جديد ومفيش بطاقة بتتلمس. قبل التوسيع: ١٦٦ بطاقة معاها صفحة كانت «مغطاة ٠»
  // لأن الكاشف كان بيعرف الحروف العربية بس.
  const arPage = /(ص|ورقة|PDF|فصل|باب|قسم)/.test(ref) && /[\d\u0660-\u0669]/.test(ref);
  const latinPage = /(?:^|[^\p{L}\p{N}])pp?\.\s*(?:[A-Za-z]{1,3}-)?[\d\u0660-\u0669]/u.test(ref);
  const covered = (arPage || latinPage)
    || ref.startsWith("إحالة داخلية") || ref.startsWith("المجلد") || ref.startsWith("قياس داخلي")
    || (ref.startsWith("معطيات تمرين") && /معطيات\s+(?:افتراضية|التمرين)/.test(body))
    || (String(c.source_kind || "") === "external" && String(c.external_url || "").trim() !== "")
    || pdfRefOk(ref)
    || (codesOnlyEarly().has(c.unit_id) && Object.keys(c).some((k) => /^(quote\d*|verify_quote)$/.test(k) && String(c[k] || "").trim()))
    || /المصدر المطلوب\s*:/.test(body);
  if (covered) { numCovered4 += 1; if (latinPage) numCoveredLatin4 += 1; }
  else if (String(c.derivation || "") === "authored" && AUTHORED_BASIS.has(String(c.authored_basis || "").trim())) {
    // قرار المالك (١٤ ديسمبر ٢٠٢٦): الإعفاء للإعلان مش للوسم — البطاقة المؤلَّفة تعلن أصل رقمها.
    // computed لازم معاها معرّفات وصيغة، وإلا تفضل حمراء.
    const b = String(c.authored_basis).trim();
    if (b === "computed" && !(/[A-Za-z]\s*=\s*/.test(body) && /#?V\d+\.\d+\.\d+/.test(body))) { basisBad.push(`${c.unit_id} (computed بلا صيغة/معرّفات)`); numBad4.push(c.unit_id); }
    else basisTally[b] += 1;
  } else if (DEBT_4H.has(c.unit_id) || WRITE_DEBT) {
    debt4.push(c.unit_id);
    const sent = stripIdentity(body).split(/[.\n]/).map((s) => s.trim()).find((s) => /[0-9\u0660-\u0669]/.test(s)) || "";
    debtRows.push(`${c.unit_id} | ${sent.replace(/\s+/g, " ").slice(0, 140)}`);
  } else if (GAP_NUMERIC_QUEUE.has(c.unit_id)) numQueued4 += 1;
  else numBad4.push(c.unit_id);
}
// ١٥ ديسمبر ٢٠٢٦: البوابة مبقتش تكتب دَينها. كانت في وضع الفصل الواحد بتضيف البطاقات الجديدة
// في docs/needs-source-4h.txt من نفسها، فأي تشغيل تاني بيطلع أخضر — بوابة بتصلّح نفسها مش بوابة.
// دلوقتي: تقرا الملف بس، وأي بند جديد يطلع FAIL في التقرير لحد ما يتسجّل بإيد وبموافقة
// (التسجيل الصريح: --write-debt من التشغيل الرئيسي).
console.log(`طابور 4هـ المسمّى (docs/gap-numeric-cards.csv): ${numQueued4} بطاقة — طابور بيتقلّص، مش إعفاء: أي بطاقة فجوة فيها رقم ومش في الملف = FAIL`);
console.log(`بند ٤هـ · أرقام في المتن: ${numTotal4} · مسنود بمصدر: ${numCovered4} · مؤلَّف معلن أصله: ${Object.values(basisTally).reduce((a, b) => a + b, 0)} (قياس ${basisTally.own_measurement} · خطة ${basisTally.own_plan} · تمرين ${basisTally.exercise_data} · محسوب ${basisTally.computed}) · صفحة بترميز الوثيقة (p./pp.): ${numCoveredLatin4} · مؤلَّف بلا إعلان: ${numBad4.length}${basisBad.length ? ` · إعلان ناقص: ${basisBad.length} (${basisBad.slice(0, 4).join(" · ")})` : ""}`);
if (numBad4.length) bad("4هـ", `تقرير: ${numTotal4} بطاقة فيها رقم في المتن · مغطاة ${numCovered4} · مؤلَّف معلن ${Object.values(basisTally).reduce((a, b) => a + b, 0)} · بلا مصدر ولا إعلان ${numBad4.length}${numBad4.length ? " — " + numBad4.slice(0, 6).join(" · ") + (numBad4.length > 6 ? ` … و${numBad4.length - 6}` : "") : ""}`);
else ok("4هـ", `تقرير: ${numTotal4} بطاقة فيها رقم في المتن · مغطاة ${numCovered4} · في الطابور المسمّى ${numQueued4} · صفحة بترميز الوثيقة (p./pp.): ${numCoveredLatin4} · بلا مصدر ولا سطر مصدر مطلوب 0`);
if (process.argv[2]) console.log(`CHAPTER_JSON ${JSON.stringify({ ch: process.argv[2], cards: cards.length, numTotal4, numCovered4, numQueued4, basisTally, numBad4, basisBad, debt4, debtRows })}`);
{
  const dv = new Map();
  const perChapter = new Map();
  for (const c of cards) {
    const d = c.derivation || "source";
    dv.set(d, (dv.get(d) || 0) + 1);
    if (d !== "source") {
      const k = `${c.volume || ""}/${c.chapter || ""}`;
      perChapter.set(k, (perChapter.get(k) || 0) + 1);
    }
  }
  const parts = ["source", "inference", "advisory"].map((k) => `${k} ${dv.get(k) || 0}`);
  const unknown = [...dv.keys()].filter((k) => !["source", "inference", "advisory"].includes(k));
  if (unknown.length) parts.push(`غير معروف ${unknown.map((k) => `${k}:${dv.get(k)}`).join(" · ")}`);
  console.log(`توزيع التصنيفات (من ${cards.length} بطاقة): ${parts.join(" · ")}`);
  console.log(`فصول فيها تصنيف غير source: ${perChapter.size ? [...perChapter.entries()].map(([k, n]) => `${k}=${n}`).join(" · ") : "مفيش"}`);
}
for (const c of (byTag["قيمة قياسية"] || [])) if (!/قيمة قياسية\s*·\s*\S/.test(String(c.source_ref || ""))) taggedBad.push(`${c.unit_id}: «قيمة قياسية» بلا اسم مرجع`);
for (const c of (byTag["مفهوم"] || [])) if (hasNumber(`${c.title || ""} ${c.body || ""}`)) taggedBad.push(`${c.unit_id}: وسم «مفهوم» وفيه رقم`);
for (const c of cards) {
  const ref = String(c.source_ref || "");
  if (!ref.startsWith("إحالة داخلية")) continue;
  if (/كود\s*[0-9\u0660-\u0669]+/.test(String(c.body || ""))) notes.push(`${c.unit_id}: الجسم يستشهد بكود والـsource_ref إحالة داخلية`);
}
if (byTag["غير معروف"].length) taggedBad.push(...byTag["غير معروف"].map(c => `${c.unit_id}: وسم غير معروف «${String(c.source_ref || "").slice(0, 30)}»`));
const guideRatio = cards.length ? byTag["إرشاد"].length / cards.length : 0;
notes.push(`الوسوم: مسند ${byTag["مسند"].length} · فجوة ${byTag["فجوة"].length} · إرشاد ${byTag["إرشاد"].length} (${Math.round(guideRatio * 100)}٪) · إحالة داخلية ${byTag["إحالة داخلية"].length} (منها دائرية «المجلد N · ص X»: ${byTag["دائري"].length}) · قياس داخلي ${byTag["قياس داخلي"].length} · انتقال ${byTag["انتقال"].length} · بند مرجعي ${byTag["بند مرجعي"].length}`);
const guideOK = authoredList.has(target) || guideRatio <= 0.15;
if (!guideOK) taggedBad.push(`إرشاد ${byTag["إرشاد"].length} من ${cards.length} = ${Math.round(guideRatio * 100)}٪ > ١٥٪ وفصل غير مذكور في docs/authored-chapters.txt`);
// الفجوة مش بتتسند: بطاقة وسمها «فجوة» ومرجعها كود بتناقض نفسها.
for (const c of byTag["فجوة"]) {
  if (/كود\s*[\d٠-٩]/.test(String(c.source_ref || ""))) taggedBad.push(`${c.unit_id}: وسم «فجوة» ومرجعها استشهاد بكود`);
}
if (taggedBad.length && SOURCED) bad(4, "وسوم: " + taggedBad.slice(0, 8).join(" · ") + (taggedBad.length > 8 ? ` … و${taggedBad.length - 8}` : ""));
// سجلّ «كود بلا صفحة»: استثناء مسمّى بسقف اتجاه واحد — ممنوع يزيد، ومسموح ينقص.
const CODES_ONLY_FILE = path.join(process.cwd(), "docs/source-code-only.txt");
const CODES_ONLY_MAX = 15;
const codesOnlyList = fs.existsSync(CODES_ONLY_FILE)
  ? fs.readFileSync(CODES_ONLY_FILE, "utf8").split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#")).map(l => l.split("|")[0].trim())
  : [];
const codesOnlySet = new Set(codesOnlyList);
const shapeCards = byTag["مسند"];
// صيغة «كود N · ورقة <اسم>» مقفولة على أكواد بلا ترقيم مطبوع (274 · 276 · 172) — مش صيغة هروب.
const noPrintCodes = new Set();
for (const row of offsets) {
  if (String(row[15] || "").trim().startsWith("بلا ترقيم")) noPrintCodes.add(normCode(row[0]));
  // الشكل بيقول «مفيش ترقيم مطبوع» حتى لو عمود num_pos فاضي: مجموعة أوراق محطات (274)
  // أو وثيقة معرَّفة بلا ترقيم. الاستشهاد بورقة مش استشهاد ناقص في الحالتين.
  if (/^(multi_file_station_sheets|no_pagination)$/.test(String(row[17] || "").trim())) noPrintCodes.add(normCode(row[0]));
}
// الإصدار بين الكود والورقة جزء من الصيغة: «كود 274 (1991-2020) · ورقة CairoAP» — الوثيقة بلا ترقيم
// مطبوع، فالورقة هي المرجع الصح. من غير الإصدار كانت الصيغة بتتقري «استشهاد بلا صيغة».
const sheetRe = /^كود\s+(\d+)\s*(?:[(（][^)）]*[)）]\s*)?·\s+ورقة\s+\S.*$/;
const sheetBad = [];
for (const c of shapeCards) {
  const m = sheetRe.exec(String(c.source_ref || "").trim());
  if (!m) continue;
  if (!noPrintCodes.has(normCode(m[1]))) sheetBad.push(`${c.unit_id}(كود ${m[1]}: له ترقيم مطبوع)`);
}
if (sheetBad.length && SOURCED) bad("4د", "استشهاد «ورقة» لكود له ترقيم مطبوع: " + sheetBad.slice(0, 8).join(" · "));
// «بلا ترقيم» = ممنوع أي صفحة. «بلا ترقيم متصل» = الصفحة مسموحة بشكل فصل-صفحة (3-17 · II-9 · B-1)، والممنوع رقم متصل مجرّد.
const strictNoPrint = new Set(), disconnected = new Set();
for (const row of offsets) {
  const pos = String(row[15] || "").trim();
  if (pos === "بلا ترقيم") strictNoPrint.add(normCode(row[0]));
  else if (pos === "بلا ترقيم متصل") disconnected.add(normCode(row[0]));
}
const printOnNoPrint = shapeCards.filter(c => {
  const ref = String(c.source_ref || "").trim();
  const m = /كود\s+(\d+)/.exec(ref);
  if (!m) return false;
  const code = normCode(m[1]);
  // «شريحة N» نظام ترقيم بديل مقبول لكود بلا ترقيم مطبوع (قرار الفاضل ١١ ديسمبر ٢٠٢٦)،
  // زي «ص PDF N» بالظبط: بيقول صراحةً إن الرقم ترتيب ملف/شريحة مش صفحة مطبوعة.
  const pmS = /·\s*شريحة\s*([^·\s]+)/.exec(ref);
  if (pmS) return false;
  const pm = /·\s*ص\s*([^·\s]+)/.exec(ref);
  if (!pm || /^PDF/i.test(pm[1])) return false;
  const tok = pm[1];
  if (strictNoPrint.has(code)) return true;
  if (disconnected.has(code)) return !/[\-–—]/.test(tok);
  return false;
}).map(c => c.unit_id);
// قرار المالك: «بلا ترقيم مطبوع» + «ص N» = FAIL — الرقم غير قابل للتحقق على سكان. الإسناد بالفصل والقسم.
if (printOnNoPrint.length && SOURCED) bad("4د", `استشهاد «ص …» لكود بلا ترقيم مطبوع (${printOnNoPrint.length} بطاقة: ${printOnNoPrint.slice(0, 6).join(" · ")}) — الإسناد بالفصل والقسم · كلها محتاجة بشر (مفيش صفحة مطبوعة تتطابق)`);
// ---------- ٤ج. كود متعدد الإزاحات لازم يذكر القسم/الباب ----------
// كود له أكثر من صف إزاحة (متن + ملحق + أبواب بترقيم مختلف) لا يجوز الاستشهاد به
// بصفحة مجردة: الصفحة نفسها تعني موضعين مختلفين. لازم يذكر القسم أو الباب.
const rowsByCode = new Map();
for (const row of offsets) {
  const code = String(row[0] || "").trim();
  if (!code || code.startsWith("#")) continue;
  if (!rowsByCode.has(code)) rowsByCode.set(code, []);
  rowsByCode.get(code).push(row);
}
// قيمة الإزاحة تُقرأ رقميًا لا نصيًا: «PDF 16 = ص8» و«PDF = المطبوع + 8» نفس الإزاحة (+8)،
// فمقارنة النص كانت تعلن كودًا «متعدد الإزاحات» وهو ذو إزاحة واحدة. والحكم: يختلف المعنى
// فقط لو اختلفت القيمة الرقمية، أو لو حمل الكود أكثر من جزء وقيمة بعض صفوفه غير مقروءة.
function offsetDelta(cell) {
  const s = String(cell || "");
  const ds = new Set();
  let parsed = false;
  for (const m of s.matchAll(/PDF\s*(\d+)\s*=\s*ص\s*(\d+)/g)) { ds.add(Number(m[1]) - Number(m[2])); parsed = true; }
  // كل إشارة إزاحة في الخلية، لا أولها فقط — حالة ١٦ في docs/silent-skip-audit.md:
  // «+6 (المتن) · +28 (ملحق 10A)» و«+18 (جزء ١) · −282 (جزء ٢)» كانوا بيتقروا إزاحة واحدة،
  // فكود ٤١ — جزآن بإزاحتين — عدّى «أحادي الإزاحة». الشرطة العادية «-» نطاق صفحة مش سالب.
  for (const m of s.matchAll(/([+\u2212])\s*(\d+)/g)) { ds.add(m[1] === "+" ? Number(m[2]) : -Number(m[2])); parsed = true; }
  if (!parsed) {
    const t = s.replace(/[*_`]/g, "");
    for (const m of t.matchAll(/(?:^|[\s(])-\s*(\d+)/g)) { ds.add(-Number(m[1])); parsed = true; }
    if (!parsed && (/إزاحة\s*[٠0]/.test(t) || /PDF\s*=\s*المطبوع\s*\(/.test(t))) { ds.add(0); parsed = true; }
  }
  return { ds, parsed };
}
const multiOffset = new Map();
// كود فيه صف بلا قيمة إزاحة مقروءة = جزء مش مقيس. التفرّد في كود زي ده تفرّد وهمي.
const incompleteMulti = new Set();
const autoResolvedIds = [];
let uniqueButIncomplete = 0;
for (const [code, rows] of rowsByCode) {
  const chs = new Set(rows.map(r => String(r[2] || "").trim()).filter(Boolean));
  const ds = new Set();
  let unparsed = 0;
  for (const r of rows) { const d = offsetDelta(r[3]); if (!d.parsed) unparsed++; for (const v of d.ds) ds.add(v); }
  // الحكم على القيم المقروءة وحدها: صف بلا قيمة إزاحة (بايت، «مفيش أرقام صفحات»، «غير مقيس»)
  // مش إزاحة تانية. الكود اللي مفيش له إزاحة مقاسة بيطلع في تحذير «إزاحة غير كاملة» تحته.
  const multi = ds.size > 1;
  if (multi) { multiOffset.set(code, chs); if (unparsed) incompleteMulti.add(code); }
}
// صيغة «كود N · الفصل … · القسم …» مقبولة لأكواد بلا ترقيم مطبوع فقط.
const chapRe = /كود\s+(\d+)\s*·\s*(?:الفصل|القسم)\s+\S/;
const shapeBad = shapeCards.filter(c => {
  const ref = String(c.source_ref || "").trim();
  if (srcShape.test(ref) || sheetRe.test(ref) || pdfRefOk(ref)) return false;
  if (codesOnlySet.has(c.unit_id)) return false;
  if (hasNeedsSource(c)) return false;
  const m = chapRe.exec(ref);
  // حكم المالك: «قسم الإحالة == قسم البطاقة ⇒ علامة موقع ⇒ شيل الصفحة».
  // كود متعدد الإزاحات الصفحة فيه تحتمل موضعين، فاسم القسم هو المُعرِّب — يقبل بلا صفحة.
  return !(m && (noPrintCodes.has(normCode(m[1])) || multiOffset.has(normCode(m[1]))));
}).map(c => c.unit_id);
const codesOnlyUsed = shapeCards.filter(c => codesOnlySet.has(c.unit_id)).map(c => c.unit_id);
const codesOnlyStale = codesOnlyList.filter(u => !codesOnlyUsed.includes(u));
const codesOnlyOver = codesOnlyList.length > CODES_ONLY_MAX;
const codesOnlyPrev = (() => {
  const m = fs.existsSync(CODES_ONLY_FILE) ? /^#\s*prev_count:\s*(\d+)/m.exec(fs.readFileSync(CODES_ONLY_FILE, "utf8")) : null;
  return m ? Number(m[1]) : null;
})();
console.log(`ℹ 4-سجل: ${codesOnlyUsed.length} من ${CODES_ONLY_MAX}` + (codesOnlyPrev != null ? ` (كان ${codesOnlyPrev})` : "")
  + (codesOnlyStale.length ? ` · صفوف مش مطابقة (لازم تنزل من الملف): ${codesOnlyStale.join(" · ")}` : ""));
if (process.argv.includes("--dump-shape")) {
  fs.writeFileSync("/tmp/shapebad.json", JSON.stringify({ bad: shapeBad, registered: codesOnlyUsed, stale: codesOnlyStale }, null, 1));
}
if (SOURCED && codesOnlyOver) bad(4, `سجلّ «كود بلا صفحة» فوق السقف: ${codesOnlyList.length} فوق ${CODES_ONLY_MAX}`);
if (SOURCED && codesOnlyStale.length && (!argTarget || argTarget === "--all")) bad(4, `سجلّ «كود بلا صفحة» فيه ${codesOnlyStale.length} صف مش مطابق — لازم ينزل: ${codesOnlyStale.slice(0, 6).join(" · ")}`);
// قرار المالك ١١ ديسمبر ٢٠٢٦: الإزاحة خاصية ملف مش كود. كود ليه أكتر من ملف
// (أو ليه صف إزاحة بحالة جزئي/غير متحقق) مش «بلا صف إزاحة» — ده «متقاسش على الملفات».
// الفاحص بيفرّق بين غياب الصف (عيب في البيانات) وبين صف مش قادر يمثّل الكود (متقاسش).
const offCodesAny = new Set(offsetsRaw.slice(1).map((r) => String(r[0] || "").trim()).filter(Boolean));
const multiFileCodes = new Set();
{
  const cnt = new Map();
  for (const r of srcManifest.slice(1)) {
    const c = String(r[0] || "").trim();
    if (c) cnt.set(c, (cnt.get(c) || 0) + 1);
  }
  for (const [c, n] of cnt) if (n > 1) multiFileCodes.add(c);
}
// استثناء مسمّى بعدده: كود إزاحته مش قابلة للتمثيل في صف واحد (أكتر من ملف).
// السجل بيتطبع في كل تشغيلة، وأي كود جديد مش مسجّل يفضل NOT_MEASURED.
const OFFSET_EXC_FILE = "docs/offset-unrepresentable.txt";
let OFFSET_EXC = new Set();
try {
  OFFSET_EXC = new Set(fs.readFileSync(OFFSET_EXC_FILE, "utf8").split("\n")
    .map((l) => l.split("|")[0].trim()).filter((x) => /^\d+$/.test(x)));
} catch { OFFSET_EXC = new Set(); }
const offsetUnrepresentable = [...usedCodes].filter((x) =>
  !offsetVerified.has(x) && !offsetPartial.has(x) && !offsetUnmeasured.has(x) && !offsetContradicted.has(x)
  && (offCodesAny.has(x) || multiFileCodes.has(x)));
const offsetExempt = offsetUnrepresentable.filter((x) => OFFSET_EXC.has(x));
const offsetUnrepresentableNew = offsetUnrepresentable.filter((x) => !OFFSET_EXC.has(x));
if (offsetExempt.length) console.log(`ℹ إزاحة غير قابلة للتمثيل — استثناء مسمّى: ${offsetExempt.length} كود (${offsetExempt.join(" · ")}) من ${OFFSET_EXC_FILE}`);
if (offsetUnrepresentableNew.length) {
  nm(4, `إزاحة مش قابلة للتمثيل في صف واحد: ${offsetUnrepresentableNew.length} كود (${offsetUnrepresentableNew.slice(0, 6).join(" · ")}) — الكود ليه أكتر من ملف أو صفه «جزئي»، فالصف مش بيمثل الكود. محتاج صف لكل ملف بالبصمة.`);
}
const noOffset = [...usedCodes].filter(x => !offsetVerified.has(x) && !offsetPartial.has(x) && !offsetUnmeasured.has(x) && !offsetContradicted.has(x) && !offsetUnrepresentable.includes(x));
const softOffset = [...usedCodes].filter(x => !offsetVerified.has(x) && (offsetPartial.has(x) || offsetUnmeasured.has(x)));
shapeBad.length && SOURCED
  ? bad(4, `استشهاد بلا صيغة «كود N · ص صفحة مطبوعة»: ${shapeBad.join(" · ")}`)
  : (SOURCED && noOffset.length)
    ? bad(4, `أكواد بلا أي صف إزاحة في docs/page-offsets.csv: ${noOffset.join(" · ")}`)
    : ok(4, `كل استشهاد بصيغة «كود N · ص …»، ولكل كود (${[...usedCodes].sort().join(" · ")}) صف إزاحة`
        + (offsetContradicted.size ? ` · إزاحة متناقضة معلنة (contradicted): ${[...offsetContradicted].sort().join(" · ")}` : ""));
SOURCED && softOffset.length && warn(4, `إزاحة غير كاملة (جزئي/غير متحقق) — معلنة لا مخفية: ${softOffset.join(" · ")}`);
SOURCED && offsetContradicted.size && warn(4, `إزاحة متناقضة معلنة (contradicted): ${[...offsetContradicted].sort().join(" · ")} — سطر الإزاحة وسطر الترقيم بيتناقضوا، والرقم مش متحقق`);
// «اختيار هندسي» سطر على بطاقة نطاق، مش على تعريف رياضي ولا على نسبة ٠–١.
const engChoice = cards.filter(c => /اختيار هندسي/.test(String(c.body || "")) &&
  (String(c.type || "").trim() === "concept" || /(^|[^\d])0?[.,]\d+/.test(String(c.body || ""))));
if (engChoice.length) warn(4, `سطر «اختيار هندسي» على بطاقة تعريف/نسبة: ${engChoice.slice(0, 8).map(c => c.unit_id).join(" · ")}`);
// كود واحد لكل استشهاد: أكثر من كود في بطاقة واحدة غلط في البطاقة، مش في الفاحص.
// بطاقة «تعارض» تعلن نفسها type=تعارض، ويُسمح لها باستشهادين: source_ref و source_ref_alt — ويُتحقق من كل واحد على حدة.
const codesIn = (s) => [...String(s || "").matchAll(/كود\s*[\d\u0660-\u0669]+/g)].length;
const multiCode = cards.filter((c) => {
  if (String(c.type || "").trim() === "تعارض") return codesIn(c.source_ref) > 1 || codesIn(c.source_ref_alt) > 1;
  return codesIn(c.source_ref) > 1;
}).map((c) => c.unit_id);
multiCode.length && SOURCED && bad(4, `استشهاد بأكثر من كود في بطاقة واحدة: ${multiCode.slice(0, 10).join(" · ")}`);

// ---------- ٤ب. إسناد بصفحة الملف «ص PDF-n» مسموح لمصادر بلا ترقيم مطبوع فقط ----------
const noPrint = new Set();
for (const row of offsets) {
  const code = String(row[0] || "").trim();
  const note = row.map((c) => String(c)).join(" ");
  if (String(row[15] || "").trim().startsWith("بلا ترقيم")) noPrint.add(code);
}
const pdfPageBad = [];
for (const c of cards) {
  const m = /^كود\s+(\d+)\s+·\s+ص\s+PDF-/.exec(c.source_ref || "");
  if (m && !noPrint.has(m[1])) pdfPageBad.push(`${c.unit_id}(كود ${m[1]})`);
}
pdfPageBad.length
  ? bad("4ب", "إسناد بصفحة ملف لمصدر عنده ترقيم مطبوع: " + pdfPageBad.slice(0, 8).join(" · "))
  : ok("4ب", `إسناد «ص PDF-n» محصور في مصادر بلا ترقيم مطبوع (${[...noPrint].join(" · ") || "لا يوجد"})`);

const sectionRe = /(باب|فصل|قسم|ملحق|§|Ch|Chap|Chapter|Part|App|Appendix|Subpart|Sec)\s*\.?\s*[\d\u0660-\u0669A-Za-z(\u0028]/i;
// مدى كل صف (anchor_from/anchor_to لو مقيس، وإلا مدى الملف) — عشان نعرف الصفحة بتقع في كام صف.
// مدى كل صف بالصفحة المطبوعة (`page_from`/`page_to`)، والملف كاحتياطي لو مفيش مدى مطبوع.
// المقارنة بالصفحة المطبوعة مش بصفحة الملف: كود 104 ملفه 240 صفحة وترقيمه المطبوع لـ662،
// فمقارنة المطبوعة بالملف كانت بتطلع صفر تغطية وتقول «محتاج بشر» على استشهاد واضح.
const OFF_HEAD = (offsets[0] || []).map((x) => String(x).trim());
const I_PFROM = OFF_HEAD.indexOf("page_from"), I_PTO = OFF_HEAD.indexOf("page_to");
const tailNum = (s) => {
  const m = String(s || "").replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660)).match(/(\d+(?:\.\d+)?)\s*$/);
  return m ? Number(m[1]) : null;
};
const rowRanges = new Map();
for (const row of offsets) {
  const code = String(row[0] || "").trim();
  if (!code || code.startsWith("#")) continue;
  const pa = I_PFROM >= 0 ? tailNum(row[I_PFROM]) : null, pb = I_PTO >= 0 ? tailNum(row[I_PTO]) : null;
  const rf = Number(String(row[21] || "").trim()), rt = Number(String(row[22] || "").trim());
  const pf = Number(String(row[18] || "").trim()), pt = Number(String(row[19] || "").trim());
  const r = pa != null && pb != null && pb >= pa ? [pa, pb]
    : rf > 0 && rt >= rf ? [rf, rt]
    : pf > 0 && pt >= pf ? [pf, pt] : null;
  if (!r) continue;
  if (!rowRanges.has(code)) rowRanges.set(code, []);
  // الباب محفوظ مع المدى: وثيقة زي 52 كل باب فيها بيبدأ من ص1، فالصفحة لوحدها غامضة
  // و«ص 1–1» معناها الباب ١ صفحة ١ — الغموض بيتحل بالباب مش بالرقم.
  rowRanges.get(code).push({ a: r[0], b: r[1], ch: String(row[2] || "").trim() });
}
// الصفحة من الاستشهاد — آخر «ص» مش أولها، والقوس مبيتحسبش.
// «كود 268 (ص 1–15) · ص 13»: القوس مدى الوثيقة، والرقم اللي بعده هو الصفحة المطلوبة.
// أول تطابق كان بياخد آخر القوس (15) ويقارن بيه، فبطاقة عن ص13 تتقال «بره المدايا».
const pageOfRef = (ref) => {
  const bare = String(ref).replace(/[()\u0028\u0029][^()\u0028\u0029]*[()\u0029]/g, " ");
  const all = [...bare.matchAll(/ص\s*(\d+)\b/g)];
  if (all.length) return Number(all[all.length - 1][1]);
  const m = /ص\s*(?:\d+(?:\.\d+)?|[IVXLCDMivxlcdm]+)\s*-\s*(\d+)/.exec(bare);
  if (m) return Number(m[1]);
  return null;
};
// أكواد مواد السلسلة اللي رقمها مش متحقق (n_verified: false): الرقم مخفي عن القارئ،
// فالمرجع مبني على رقم إحنا عارفين إنه مش بيتحقق. البطاقة دي معلّقة مش غلط:
// العيب في الرقم مش في البطاقة، ومالهاش حل غير إن المصدر الصح يتحدد.
// الأكواد دي بتتولّد بـscripts/gen-unverified-codes.mjs من مواد السلاسل (n_verified: false).
// الملف مش السلاسل: الفحص بيتشغّل مرة لكل فصل، وقراءة 400 ملف سلسلة في كل فصل بتحوّل
// البوابة لحاجة بتقع بالوقت بدل ما تحكم.
// رقم الوثيقة متحقق ولا لأ — عمود `number_verified` على صف الوثيقة في المانيفست،
// مش على مادة السلسلة: المادة بتغطي عشرات الأكواد، فوسمها بيعلّق آلاف البطاقات السليمة.
// ثلاث حالات: true (متحقق) · false (معلّق: الرقم نفسه مش موثوق) · فاضي = null (محدش فحص،
// وده مش عيب — بس البطاقة بتتحسب في عدّاد «غير مفحوص» لحد ما حد يفحص).
const NUMBER_VERIFIED = (() => {
  const head = (srcManifest[0] || []).map((x) => String(x).trim());
  const i = head.indexOf("number_verified");
  const m = new Map();
  if (i < 0) return m;
  for (const r of srcManifest.slice(1)) {
    const code = normCode(r[0]);
    const v = String(r[i] || "").trim().toLowerCase();
    if (!code) continue;
    const st = /^(true|1|yes|نعم|متحقق)$/.test(v) ? "true" : /^(false|0|no|لا|غير متحقق)$/.test(v) ? "false" : "null";
    // أي صف من أجزاء الوثيقة يقول false بيعلّق الوثيقة كلها؛ وإلا أول true بيكفي.
    const prev = m.get(code);
    m.set(code, st === "false" || prev === "false" ? "false" : st === "true" || prev === "true" ? "true" : "null");
  }
  return m;
})();
const docNumState = (c) => {
  const codes = [...String(c.source_ref || "").matchAll(/كود\s+(\d+)/g)].map((m) => m[1]);
  if (!codes.length) return "null";
  const sts = codes.map((cd) => NUMBER_VERIFIED.get(cd) || "null");
  return sts.includes("false") ? "false" : sts.includes("true") ? "true" : "null";
};
const pendingCards = [];

const multiBad = [];
// استنتاجات بسند صفحة على كود متعدد الإزاحات: شرعية بقرار المالك، وبتتطبع بالاسم كل بناء.
const inferenceWithPage = [];
let autoResolvable = 0, needHuman = 0;
const isAbsence = (c) => String(c.type || "").trim() === "absence";
let numVerified = 0, numUnchecked = 0;
for (const c of cards) {
  if (isAbsence(c)) continue;
  // البطاقة اللي على وثيقة رقمها غير متحقق معلّقة: العيب في الرقم مش في البطاقة،
  // ومكانها عدّاد لوحده — لا بتفشل 4ج ولا بتعدّي فيه (تعدّي معناها إحنا فحصناها).
  const numState = docNumState(c);
  if (numState === "false") { pendingCards.push(`${c.unit_id}(كود ${[...String(c.source_ref || "").matchAll(/كود\s+(\d+)/g)].map((m) => m[1]).join("·")})`); continue; }
  if (numState === "true") numVerified += 1; else numUnchecked += 1;
  const ref = String(c.source_ref || "");
  for (const m of ref.matchAll(/كود\s+(\d+)/g)) {
    const code = m[1];
    if (!multiOffset.has(code)) continue;
    const head = ref.split("·")[0];
    // حكم المالك: رقم الصفحة المؤهَّل يحمل الباب الفرعي جواه (36.2-1 = الجزء 36 الباب 2 ص 1)،
    // فهو استشهاد كامل بذاته. واسم الباب قبل أول · يكفي. مش لازم الاتنين مع بعض.
    // الصفحة المؤهَّلة قد تكون عربية أو رومانية: ص 36.2-1 · ص I.2-25.
    // والصفحة الرومانية المفردة (ص xxviii) صفحة صحيحة كاملة — المقدمات والقواميس ترقيمها روماني.
    // «16أ-1» صفحة مؤهَّلة زي «16-1» بالظبط: رقم الباب + حرف الملحق + رقم الصفحة.
    // من غير الحرف ده، كل بطاقات 256/257 (ملاحق 16A/16B) بتقع في 4ج وهي محدّدة ملحقها بنفسها.
    // أرقام الاستشهاد بتتكتب هندية كتير («ص ١٦أ-١») — لازم تتطبّع قبل الفحص، وإلا الصفحة
    // المؤهَّلة بتتقري على إنها مش مؤهَّلة و٤ج بيفشل على بطاقات سليمة.
    const refN = ref.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
    const qualifiedPage = /ص\s*(?:\d+(?:\.\d+)?|\d+[A-Za-z\u0621-\u064A]|[IVXLCDMivxlcdm]+)-\d+/.test(refN)
      || /ص\s*[IVXLCDMivxlcdm]+\b/.test(refN);
    // صيغة القوس: «كود 262 · ص 255 (الباب ١٠)» — الاسم لازم يطابق صفًا موجودًا لنفس الكود.
    const paren = /[(\u0028]\s*([^)\u0029]{2,40})\s*[)\u0029]/.exec(ref);
    const parenOK = !!paren && [...multiOffset.get(code)].some(chName => chName.includes(paren[1].trim()) || paren[1].trim().includes(chName));
    // اسم الباب/القسم يدوّر عليه في الاستشهاد كله، مش قبل أول «·» بس (الصيغة قد تكون في قوس في الآخر).
    const named = qualifiedPage || parenOK || [...multiOffset.get(code)].some(chName => ref.includes(chName)) || sectionRe.test(ref);
    if (!named) {
      const pg = pageOfRef(ref);
      const chm = /ص\s*(\d+)\s*[–\u2013-]\s*(\d+)/.exec(ref);
      const chNum = chm ? Number(chm[1]) : null;
      const inCh = (ch) => chNum != null && new RegExp(`(^|[^0-9])${chNum}([^0-9]|$)`).test(ch);
      const rr = rowRanges.get(code) || [];
      const byPage = pg == null ? [] : rr.filter((x) => pg >= x.a && pg <= x.b);
      // الباب يضيّق بس لو ضيّق فعلًا: لو مفيش صف باب مطابق، منرجّعش صفر —
      // وإلا إسناد سليم على وثيقة مش per_chapter يتقال «بره المدايا» بسبب رقم في الشكل.
      const byCh = chNum == null ? byPage : byPage.filter((x) => inCh(x.ch));
      const cover = (byCh.length ? byCh : byPage).length;
      // التفرّد أمان بس لو كل أجزاء الكود ليها صفوف مقيسة. لو جزء بلا صف، الصفحة بتقع في صف
      // واحد لأن التاني مش موجود — والتفرّد ده وهمي بيقول «واضح» على استشهاد غامض.
      // الحكم: الاستشهاد معرَّف لو بيتحول لصفحة واحدة بالظبط. اسم القسم تحسين مش شرط صحة.
      // ولو جزء من الكود بلا صف مقيس، التفرّد مقبول بس بيتعدّ ويظهر — مش بيدخل ساكت.
      if (cover === 1) {
        autoResolvable++; autoResolvedIds.push(`${c.unit_id}(كود ${code} · ص ${pg})`);
        if (incompleteMulti.has(code)) uniqueButIncomplete++;
      } else if (c.derivation === "inference") {
        // قرار المالك (٩ ديسمبر ٢٠٢٦): بطاقة «استنتاج» بتفضل شايلة إسناد الصفحة —
        // الإسناد بيقول من فين، والتصنيف بيقول إن الصياغة استنتاج. الحالة شرعية،
        // بس بتتعدّ وتتطبع بالاسم: القبول مش بيتحول لصمت.
        inferenceWithPage.push(`${c.unit_id}(كود ${code} · ص ${pg == null ? "?" : pg})`);
      } else if (pg == null && codesOnlySet.has(c.unit_id)) {
        // مسجّل بالاسم في docs/source-code-only.txt: استثناء معدود ومطبوع، مش صمت.
      } else {
        // استشهاد بلا صفحة: لو ده إثبات غياب فمكانه نوع `absence` بحقوله، مش مرساة غريبة.
        const hint = pg == null ? " ⟵ بلا صفحة: لو ده إثبات غياب اكتبه type=absence مع scope/scanned/terms/method، وإلا اكتب الصفحة" : "";
        multiBad.push(`${c.unit_id}(كود ${code} · ص ${pg == null ? "?" : pg})${hint}`);
        needHuman++;
      }
    }
  }
}
if (!SOURCED) { notes.push(`نوع الفصل: ${CHAPTER_TYPE} — بنود ٤ · ٤ب · ٤ج · ٦ · ٧ معفاة`); }
// ٤ج-ب: بطاقة بتستشهد بكود 78 لازم بابها يكون من الأبواب السبعة في docs/doc-78-toc.md — مش اسم مخترع.
{
  let tocNames = [];
  try {
    const toc = fs.readFileSync(path.join(process.cwd(), "docs/doc-78-toc.md"), "utf8");
    tocNames = [...toc.matchAll(/^\|\s*([IVX]+|APPENDIX)\s*\|\s*([^|]+?)\s*\|/gm)].map((m) => `الباب ${m[1]} — ${m[2]}`);
  } catch { /* مفيش فهرس: البوابة تسكت وتقول */ }
  if (tocNames.length) {
    const bad78 = cards.filter((c) => /كود\s+78\b/.test(String(c.source_ref || ""))).filter((c) => {
      const ref = String(c.source_ref || "");
      const m = /الباب\s+([IVX]+|APPENDIX)\s*—\s*([^·]+)/.exec(ref);
      if (!m) return true;
      return !tocNames.some((n) => n.startsWith(`الباب ${m[1]} —`) && n.includes(m[2].trim()));
    });
    if (bad78.length) {
      // الرقم لازم يبقى المجموع، مش «الباقي بعد الستة». «… و١٦» كانت بتتقري ١٦ إجمالي وهي ٢٢.
      bad("4ج-ب", `بطاقات كود 78 بلا باب من الفهرس السبعة: ${bad78.length} بطاقة`);
      for (const c of bad78) {
        const ref = String(c.source_ref || "");
        const m = /الباب\s+([IVX]+|APPENDIX)\s*—\s*([^·]+)/.exec(ref);
        const why = m ? `الباب «${m[1]} — ${m[2].trim()}» مش من السبعة` : "source_ref بلا «الباب <رقم> — <اسم>»";
        console.log(`    · ${c.unit_id} — ${why} — «${ref.slice(0, 70)}»`);
      }
    }
  }
}
// البند ١٥: مفتاح الفصل في cards.json هو اللي بيحدد مسار الصفحة — لازم يطابق اسم المجلد.
// عيب ٩ في DEFECTS.md: ch04–ch09 في v13 كان فيها "04" بدل "ch04"، والبناء نجح،
// والصفحات كانت هتتولد على مسار غلط من غير ما أي بوابة تقول حاجة.
{
  const mism = [];
  const volRoot = path.join(process.cwd(), "content/encyclopedia");
  for (const dir of fs.readdirSync(volRoot).sort()) {
    if (!/^v\d+$/.test(dir)) continue;
    const vdir = path.join(volRoot, dir);
    if (!fs.statSync(vdir).isDirectory()) continue;
    for (const ch of fs.readdirSync(vdir).sort()) {
      const f = path.join(vdir, ch, "cards.json");
      if (!fs.existsSync(f)) continue;
      let d;
      try { d = JSON.parse(fs.readFileSync(f, "utf8")); } catch { continue; }
      if (d.chapter !== undefined && String(d.chapter) !== ch) mism.push(`${dir}/${ch}→«${d.chapter}»`);
    }
  }
  if (mism.length) bad(15, `مفتاح الفصل مش مطابق لاسم المجلد — بيكسر مسار الصفحة: ${mism.slice(0, 8).join(" · ")}${mism.length > 8 ? ` … و${mism.length - 8}` : ""}`);
  else ok(15, "مفتاح الفصل في كل cards.json مطابق لاسم المجلد (مسار الصفحة سليم)");
}
// عدّاد الطريق اللي بيعدّي بالتفرّد: لازم يتقال بالرقم، وإلا القبول اللي اتوسّع بيبقى مخفي.
if (autoResolvedIds.length || uniqueButIncomplete)
  console.log(`تفرّد الصفحة: ${autoResolvedIds.length} استشهاد عدّى لأن الصفحة المطبوعة بتقع في صف واحد · منهم ${uniqueButIncomplete} في كود فيه جزء بلا صف مقيس (التفرّد محسوب على المقيس وحده)`);
// ---------- ٤ج-ج. إثبات الغياب: المدى المفحوص والكلمات والطريقة ----------
// «اتفحص الكود كله — مش موجود» مش ادعاء له صفحة، دليله البحث. ولو الاستشهاد حمل «ص 1–662»
// بس، الجملة تبقى غير قابلة للتكذيب: محدش يعرف إتفحص إيه ولا بأي كلمات.
const absenceBad = [];
const scanConflict = [];
// «فحص كود N كاملًا» بلا صفحة = إثبات غياب، حتى لو مكتوب بنوع عادي.
// اللي بيفلت دلوقتي هو اللي كوده ذو إزاحة واحدة: بوابة ٤ج مابتبصّش له أصلًا، فالادعاء بيمرّ
// من غير ما حد يسأله على إيه اتقال. فالتعرّف هنا بالشكل، مش بالنوع.
const ABSENCE_SHAPE = /فحص\s+كود\s*\d+\s*كاملًا/;
// عدّاد الدين: إثبات الغياب اللي «مسحه» منقول من استشهاد البطاقة نفسها مش مقيس على
// الوثيقة. البطاقة اللي بقت دليل نفسها مش دليل — والرقم ده هو حجم الدين الحقيقي.
{
  const ab = cards.filter((c) => isAbsence(c));
  if (ab.length) {
    const fromCard = ab.filter((c) => String(c.scanned_source || "").trim() === "from_card").length;
    const measured = ab.filter((c) => String(c.scanned_source || "").trim() === "measured").length;
    console.log(`ℹ إثبات غياب: ${ab.length} · مقيس ${measured} · منقول من البطاقة ${fromCard} · بلا مصدر ${ab.length - fromCard - measured}`);
  }
}
const absenceLike = cards.filter((c) => isAbsence(c) || (ABSENCE_SHAPE.test(String(c.source_ref || "")) && !/ص\s*[\d\u0660-\u0669]/.test(String(c.source_ref || ""))));
for (const c of absenceLike) {
  if (!isAbsence(c)) { absenceBad.push(`${c.unit_id}: مكتوب بنوع «${c.type}» — إثبات غياب لازم type=absence`); continue; }
  const miss = [];
  // الغياب الكامل بس هو اللي يتقال بثقة. الجزئي مسموح، بس لازم يقول مداه.
  const sc = String(c.scope || "").trim();
  if (!/^whole_document$/.test(sc) && !/^part_\d+_of_\d+$/.test(sc)) miss.push(`scope=${sc || "?"} (لازم whole_document أو part_N_of_M)`);
  // «مسحنا 662 صفحة» رقم في نص حر — مفيش حاجة بتمنعه يكون منقول. فبيتقارن بالمدى المسجل.
  const scannedNum = Number((String(c.scanned || "").match(/[\d\u0660-\u0669]+/) || ["0"])[0].replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x660)));
  const regCode = String((String(c.source_ref || "").match(/كود\s+(\d+)/) || [])[1] || "");
  const registered = MANIFEST_PAGES.get(normCode(regCode)) || 0;
  // تناقض بين اللي البطاقة بتقوله واللي المانيفست مسجله: البوابة مش طرف فيه،
  // فبتسجّله كملاحظة باسمها بدل ما تحكم. لو حكمت هنا، هتفشّل ادعاء صح لو المانيفست هو الغلط.
  if (scannedNum && registered && scannedNum > registered)
    scanConflict.push(`${c.unit_id}: scanned=${scannedNum} والمسجل للكود ${regCode} ${registered}`);
  if (!String(c.scanned || "").trim()) miss.push("scanned (المدى المفحوص)");
  if (!Array.isArray(c.terms) || !c.terms.some((x) => String(x || "").trim())) miss.push("terms (الكلمات اللي دوّرت بيها)");
  if (!String(c.method || "").trim()) miss.push("method (نص ولا عين)");
  if (miss.length) absenceBad.push(`${c.unit_id}: ناقص ${miss.join(" · ")}`);
}
if (SOURCED) {
  if (scanConflict.length) notes.push(`تناقض مدى الغياب: ${scanConflict.join(" · ")}`);
  absenceBad.length
    ? bad("4ج-ج", `إثبات غياب بلا دليل بحث: ${absenceBad.slice(0, 6).join(" | ")}${absenceBad.length > 6 ? ` … و${absenceBad.length - 6}` : ""}`)
    : ok("4ج-ج", absenceLike.length ? `إثبات غياب (${absenceLike.map((c) => c.unit_id).join(" · ")}) كل واحد فيه المدى والكلمات والطريقة` : "مفيش بطاقات إثبات غياب");
}
multiBad.length && SOURCED
  ? bad("4ج", `استشهاد بصفحة بتقع في أكتر من مدى أو بره كل المدايا: ${multiBad.slice(0, 10).join(" · ")}${multiBad.length > 10 ? ` … و${multiBad.length - 10}` : ""} — محتاج بشر: ${needHuman}`)
  : ok("4ج", multiOffset.size ? `أكواد متعددة الإزاحات (${[...multiOffset.keys()].sort().join(" · ")}) كل استشهاد بها يذكر القسم/الباب` : "لا أكواد متعددة الإزاحات");
if (inferenceWithPage.length) console.log(`4ج · استنتاج بسند صفحة على كود متعدد الإزاحات (${inferenceWithPage.length}): ${inferenceWithPage.slice(0, 12).join(" · ")}${inferenceWithPage.length > 12 ? ` … و${inferenceWithPage.length - 12}` : ""}`);

// عدّادات الرقم — تلاتة منفصلة، مش رقم واحد: «متحقق» و«غير مفحوص» و«معلّق» حالات مختلفة،
// وجمعهم بيخلّي الفحص يبان أقوى أو أضعف من حقيقته.
if (SOURCED && cards.length) {
  console.log(`ℹ رقم الوثيقة: متحقق ${numVerified} · غير مفحوص ${numUnchecked} · معلّق ${pendingCards.length}`
    + (pendingCards.length ? ` — ${pendingCards.slice(0, 6).join(" · ")}${pendingCards.length > 6 ? ` … و${pendingCards.length - 6}` : ""}` : ""));
}

// ---------- ١٣. توكن محسوب مجهول · قيمة ترخيص مش في الجدول ----------
// الرقم المحسوب بيتكتب {{…}} والبناء بيستبدله. التوكن الغلط لو عدّى بيكتب نفسه
// على الصفحة حرفيًا — والقارئ يشوف {{manifest.codez}} بدل رقم.
{
  const { unknownTokens, licenseBuckets } = await import("./lib/manifest-tokens.mjs");
  const badTok = [];
  for (const c of cards) for (const u of unknownTokens(c.body)) badTok.push(`${c.unit_id}: {{${u}}}`);
  // التوكن الغلط غلط في أي فصل: البناء بيستبدل اللي يعرفه ويسيب الباقي حرفيًا على الصفحة.
  if (badTok.length) bad(13, `توكن مش معروف: ${badTok.slice(0, 8).join(" · ")}`);
  else ok(13, "كل توكن محسوب معروف");
  {
    const buckets = licenseBuckets(root);
    const badLic = [...new Set(srcManifest.slice(1).map((r) => String(r[LIC_COL] || "").trim().toLowerCase()).filter((v) => !buckets.has(v)))];
    // قرار المالك ١١ ديسمبر ٢٠٢٦: «القيمة اللي مش في القاموس = unverified وhost = no».
    // يعني القيمة الغريبة حالة معروفة ومحصورة، مش عيب: بتتعدّ unverified وبتتطبع بعدّادها،
    // ولو عدّادها زاد عن آخر بناء معروف الفاحص بيقوله. العيب الحقيقي هو اللي مخفي.
    const licRows = srcManifest.slice(1);
    const licCount = new Map();
    for (const r of licRows) {
      const v = String(r[LIC_COL] || "").trim().toLowerCase();
      if (!buckets.has(v)) licCount.set(v, (licCount.get(v) || 0) + 1);
    }
    const licUnknownRows = [...licCount.values()].reduce((a, b) => a + b, 0);
    if (badLic.length) nm(14, `قيم ترخيص بره docs/license-buckets.csv بتتحسب unverified: ${badLic.length} قيمة في ${licUnknownRows} صف — ${badLic.slice(0, 6).map((v) => `«${v}»`).join(" · ")}${badLic.length > 6 ? ` … و${badLic.length - 6}` : ""}`);
    else ok(14, `كل قيم الترخيص في الجدول (${buckets.size} قيمة)`);
  }
}

// ---------- ١٢. نوع المحتوى مقابل إذن الترخيص ----------
// البطاقة تعلن ما تنقله (نص/جدول/شكل)، والبوابة تقارن بإذن المصدر.
const licOf = (code) => String(licenseOf.get(normCode(code)) || "").trim();
// بند ١٢ موسّع: تصنيف الحاكم هو الحكم، ولافتة المانيفست لوحدها مش دليل.
const govOf = (code) => { const g = governingClass(code); return g ? String(g).trim() : null; };
const isCitationOnly = (code) => { const g = govOf(code); return g ? g === "محمي (استشهاد فقط)" : licOf(code) === "citation-only"; };
const kindBad = [], kindCounter = { جدول: 0, شكل: 0, "جدول-citation": 0, "شكل-citation": 0, نص: 0 };
const QUOTE_CAP = 60;
for (const c of cards) {
  const kind = String(c.content_kind || "نص").trim();
  if (!["نص", "جدول", "شكل"].includes(kind)) { kindBad.push(`${c.unit_id}: content_kind غير معروف «${kind}»`); continue; }
  if (kind === "نص") {
    kindCounter["نص"] += 1;
    const m = /كود\s+(\d+)/.exec(String(c.source_ref || ""));
    if (m && isCitationOnly(m[1])) {
      const quotes = [...String(c.body || "").matchAll(/[«"]([^»"]{1,400})[»"]/g)].map(x => x[1]);
      const over = quotes.find(q => q.trim().split(/\s+/).length > QUOTE_CAP);
      if (over) kindBad.push(`${c.unit_id}: اقتباس ${over.trim().split(/\s+/).length} كلمة من مصدر citation-only (السقف ${QUOTE_CAP})`);
    }
    continue;
  }
  kindCounter[kind] += 1;
  const m = /كود\s+(\d+)/.exec(String(c.source_ref || ""));
  if (!m) continue;
  const lic = licOf(m[1]);
  const gov = govOf(m[1]);
  if (gov && /^(public-domain|public domain|free-license|free licence)/i.test(lic) && !PUBLISH_SAFE.has(gov))
    kindBad.push(`${c.unit_id}: المانيفست بيقول «${lic}» والحاكم بيقول «${gov}» (كود ${m[1]}) — ${kind} على لافتة مش مدعومة`);
  if (isCitationOnly(m[1])) { kindCounter[`${kind}-citation`] += 1; kindBad.push(`${c.unit_id}: نقل ${kind} من مصدر citation-only (كود ${m[1]})`); }
  else if (lic === "reproduce-with-attribution" || governingRaw(m[1]) === "reproduce-with-attribution") {
    if (!/Crown copyright|بإسناد|Attribution|إسناد كامل/i.test(String(c.body || ""))) kindBad.push(`${c.unit_id}: نقل ${kind} من كود ${m[1]} بلا سطر إسناد كامل`);
  }
}
kindBad.length ? bad(12, kindBad.slice(0, 6).join(" · ") + (kindBad.length > 6 ? ` … و${kindBad.length - 6}` : ""))
  : ok(12, `نوع المحتوى: جدول ${kindCounter["جدول"]} · شكل ${kindCounter["شكل"]} · نص ${kindCounter["نص"]} — ومنها من citation-only: جدول ${kindCounter["جدول-citation"]} · شكل ${kindCounter["شكل-citation"]}`);

// ---------- ٥. الترخيص والمنشأ ----------
const badLicense = [...usedCodes].filter(x => !licenseOf.get(x));
badLicense.length
  ? bad(5, `أكواد بلا ترخيص في المانيفست: ${badLicense.join(" · ")}`)
  : ok(5, "لكل كود مستخدم ترخيص مسجّل في المانيفست");

// ---------- ٦. هوية الملف: الاسم والحجم والبصمة ----------
// الملفات في المكتبة لا في الشجرة، فالبند يفحص هوية كل ملف: الاسم فيه الكود،
// والحجم بالبايت والبصمة sha256 مكتوبان في صف الإزاحة المتحقق.
// العمود بيتقرا بالاسم: عمود بيتقرا بالرقم بيكسر في صمت أول ما عمود يتضاف قبله.
const offHead = parseCsv(path.join(process.cwd(), "docs/page-offsets.csv"))[0].map(x => String(x).trim());
const EQ_I = offHead.indexOf("equation_layer");
if (EQ_I < 0) { console.log("RESULT: CRASHED — عمود equation_layer مش موجود في page-offsets.csv"); process.exit(2); }
const idBad = [];
const idUnmeasured = [];
const missingFiles = [];
const idSoft = [];
const idNameWarn = [];
// حالة missing_file: صف في المانيفست بيوعد بوثيقة مش موجودة على الديسك. مش «هوية ناقصة»
// ومش وثيقة: بيتفصل في حالته، والبوابة بتقوله بالاسم بدل ما ترميه في سلة «مش مقيس».
const mfRows = fs.existsSync(path.join(root, "docs/source-manifest.csv"))
  ? fs.readFileSync(path.join(root, "docs/source-manifest.csv"), "utf8").split("\n").filter(l => l.trim()).map(parseCsvLine) : [];
const mfHead = mfRows.length ? mfRows.shift() : [];
const mfStateI = mfHead.indexOf("file_state"), mfCodeI = mfHead.indexOf("code");
const missingFileCodes = new Set();
if (mfStateI >= 0) for (const rr of mfRows) if (String(rr[mfStateI] || "").trim() === "missing_file") missingFileCodes.add(String(rr[mfCodeI] || "").trim());
const missingFileSeen = [];
for (const code of [...usedCodes].sort()) {
  const rows = offsets.filter(r => String(r[0] || "").trim() === code && r.some(c => String(c).trim() === "متحقق"));
  if (missingFileCodes.has(code)) { missingFileSeen.push(code); continue; }
  if (!rows.length) {
    // صف جزئي/غير متحقق = WARNING على الهوية، مش FAIL
    if (offsetPartial.has(code) || offsetUnmeasured.has(code) || offsetContradicted.has(code)) { idSoft.push(code); continue; }
    // قرار المالك ١١ ديسمبر ٢٠٢٦: «مفيش صف إزاحة» يعني «متقاسش»، مش «غلط».
    // الكود اللي دخل المانيفست من المكتبة ولسه مفيش له صف إزاحة بيتعدّ unmeasured
    // وبيطلع بعدّاده — الإخفاء هو العيب، مش الغياب.
    idSoft.push(code); continue;
  }
  const r = rows[rows.length - 1];
  // حكم المالك: الكود اللي المكتبة حاملة ملفه (قياس مكتبة مسجّل) ⇒ الهوية الناقصة عيب في الصف = FAIL.
  // والكود اللي ملفه مش عندنا ⇒ WARN بعدّاد + سطر في docs/missing-files.csv (متقدرش تعمل hash لملف مش موجود).
  const libraryHolds = String(r[9] || "").trim() !== "";
  if (!libraryHolds) {
    idSoft.push(code);
    missingFiles.push([code, String(r[1] || "").trim()]);
    continue;
  }
  // الهوية بتتقرا من كل صفوف الكود مش من آخر صف بس: كود ٢٤٦ عنده ٦ صفوف أبواب، الهوية
  // (اسم الملف والحجم والبصمة) مكتوبة فيها كلها ما عدا صف واحد — والقارئ كان بياخد الأخير
  // فيعلن «اسم الملف + حجم + بصمة» غايبة وهي مسجلة. نفس صنف الحالة ١٦: قيمة واحدة من عدة.
  const pick = (i) => {
    for (const rr of rows) { const v = String(rr[i] || "").trim(); if (v && v !== "—") return v; }
    return "";
  };
  const file = pick(11);
  const bytes = pick(12);
  const sha = pick(13);
  // الرقم الغلط = FAIL، والغياب = NOT_MEASURED. الحجم بيتقاس من الملف نفسه (stat -c%s)،
  // فحجم مش مسجّل مش «رقم غلط» — ده «مش عارف»، وبيبان في ملف البناء كرقم مش كحالة مؤقتة.
  // الكود هويته عمود code. اسم الملف وصف مش هوية — والشرط اللي بيطلب الكود في الاسم
  // بيعاقب الملف على إن حد سمّاه وصفًا. الاسم اللي مش شايل الكود تحذير، والفشل لما عمود الكود نفسه ناقص.
  if (file && !(file.includes(code) || String(r[1] || "").includes(code))) idNameWarn.push(code);
  if (bytes && !/^[0-9]+$/.test(bytes)) idBad.push(code + ": حجم بالبايت مش رقم");
  if (sha && !/^[0-9a-fA-F]{64}$/.test(sha)) idBad.push(code + `: بصمة sha256 لازم ٦٤ خانة (المسجل ${sha.length})`);
  const absent = [];
  if (!file) absent.push("اسم الملف");
  if (!bytes) absent.push("حجم بالبايت");
  if (!sha) absent.push("بصمة sha256");
  if (absent.length) idUnmeasured.push(`${code}: ${absent.join(" + ")}`);
}
if (missingFiles.length) {
  const mf = path.join(root, "docs/missing-files.csv");
  const seen = new Set();
  const keep = fs.existsSync(mf)
    ? fs.readFileSync(mf, "utf8").split("\n").filter(l => l.trim() && !l.startsWith("code,") && !seen.has(parseCsvLine(l)[0]) && seen.add(parseCsvLine(l)[0]))
    : [];
  const merged = new Set(keep.map(l => parseCsvLine(l)[0]));
  for (const [c, d] of missingFiles) if (!merged.has(c)) { keep.push(`${c},"${d.replace(/"/g, "'")}"`); merged.add(c); }
  fs.writeFileSync(mf, "code,doc\n" + keep.join("\n") + "\n");
}
if (SOURCED && idBad.length) bad(6, "هوية ملف غلط: " + idBad.join(" · "));
else if (SOURCED && idUnmeasured.length) nm(6, `هوية مش مسجّلة (مش غلط): ${idUnmeasured.join(" · ")} — الحجم بيتقاس من الملف نفسه (stat -c%s)، ومش مسجّل في الصف`);
else ok(6, "هوية كل ملف مسجلة: الاسم يحمل الكود، والحجم بالبايت، وبصمة sha256");
(() => { const f = path.join(root, "docs/catalog-missing-file.csv");
  if (!fs.existsSync(f)) return; const rows = fs.readFileSync(f, "utf8").split("\n").filter(l => l.trim()).slice(1);
  rows.length && console.log(`حالة missing_file: ${rows.length} صف في كتالوج المكتبة — مسار بيوعد بوثيقة مش موجودة (مفيش ملف، مفيش بصمة). مش «بيانات ناقصة» ومش وثيقة.`);
})();
missingFileSeen.length && console.log(`حالة missing_file: ${missingFileSeen.length} كود — ${missingFileSeen.join(" · ")} — صف بيوعد بوثيقة مش موجودة، مش وثيقة ومش «هوية ناقصة».`);
idNameWarn.length && warn(6, `اسم الملف مش شايل الكود (تحذير مش فشل): ${idNameWarn.length} كود — الكود مقروء من عمود code`);
idSoft.length && warn(6, `هوية مؤجلة (صف جزئي/غير متحقق): ${idSoft.join(" · ")}`);

// ---------- ٦ب. بصمة المانيفست: مكررة أو فاضية ----------
const manRows6 = fs.readFileSync(path.join(root, "docs/source-manifest.csv"), "utf8").replace(/^\uFEFF/, "")
  .split("\n").slice(1).map(l => parseCsvLine(l)).filter(r => r[0] && r[0].trim());
const bySha6 = new Map();
let emptySha6 = 0;
for (const r of manRows6) {
  const sha = COL_SHA >= 0 ? String(r[COL_SHA] || "").trim().toLowerCase() : "";
  if (!sha) { emptySha6 += 1; continue; }
  if (!bySha6.has(sha)) bySha6.set(sha, []);
  bySha6.get(sha).push(r[0].trim());
}
const dupSha6 = [...bySha6.entries()].filter(([, cs]) => new Set(cs).size > 1)
  .map(([sha, cs]) => `${[...new Set(cs)].join("·")} (${sha.slice(0, 8)})`);
// عيب على مستوى المانيفست كله: يتقال مرة في التقرير، مش يتكرر ١٤٤ مرة على الفصول.
if (dupSha6.length) notes.push(`المانيفست: بصمات مكررة — ${dupSha6.join(" · ")}`);
if (emptySha6) notes.push(`المانيفست: ${emptySha6} صفًا بلا بصمة sha256`);

// ---------- ٧. كود في الجسم بلا استشهاد بصفحة ----------
const bodyCodeBad = [];
for (const c of cards) {
  if (isGapAcq(c)) continue;
  // إثبات الغياب مالوش صفحة بطبيعته: «الوثيقة مش بتشرح X» مستحيل يتقال بصفحة.
  // والاستثناء مش تسهيل — البطاقة اللي بتذكر الكود أقوى من اللي بتذكر اسم الوثيقة،
  // لأن الكود بيربط بالمانيفست والبصمة.
  if (isAbsence(c)) continue;
  const text = `${c.title} ${c.body}`;
  for (const m of text.matchAll(/كود\s+(\d+)/g)) {
    // الصفحة تتحسب موجودة لو هي في نفس الاستشهاد — مش لازم ملزوقة بالكود.
    // «ص» لازم تكون كلمة لوحدها (جوّه «الفصل» فيه ص).
    const rest = text.slice(m.index + m[0].length);
    const seg = rest.split(/كود\s+\d+/)[0].slice(0, 140);
    if (!/(?:^|[\s·|])ص\s*[0-9A-Za-z\u0621-\u064A]/i.test(seg)) bodyCodeBad.push(`${c.unit_id}: كود ${m[1]} بلا صفحة`);
  }
}
bodyCodeBad.length && SOURCED ? bad(7, bodyCodeBad.join(" | ")) : ok(7, SOURCED ? "لا ذكر لكود في العنوان أو الجسم بلا صفحة" : `معفى (${CHAPTER_TYPE})`);

// ---------- ٨. أرقام بالخانات لا بالكلمات ----------
const numBad = [];
for (const c of cards) {
  const text = `${c.title} ${c.body}`;
  for (const [re, why] of NUMBER_WORDS) if (re.test(text)) numBad.push(`${c.unit_id}: ${why}`);
  // أسماء المستندات فيها شرطة جوّه الاسم (جدول 5-1 · EM 1110-2-1417 · F1-01) — تتشال قبل الاختبار،
  // لأن تحويلها لـ«من … إلى …» بيخرّب الرقم نفسه.
  // الرقم المركّب X-Y بعد كلمة اسم (جدول · شكل · ملحق · معادلة · مثال · رقم · ص · صفحة · قسم · باب · فصل) اسمٌ لموضع، مش مدى.
  // وكذلك أي نص مطابق لـsource_ref: الموضع مش نص حر.
  const srcRef = String(c.source_ref || "").trim();
  const refText = srcRef ? text.split(srcRef).join(" ") : text;
  // الرابط فيه شرطات وأرقام (https://…/2073-4441/16/2/356) — يتشال قبل الفحص.
  // وسلسلة حسابية فيها / أو × أو ÷ أو + أو * مش مدى: 25400/85 - 254 · (118 - 96) / 96.
  // الروابط والـDOI وأرقام ISSN/ISBN مش مدى: 2072-4292 · 10.3390/w16120356
  const noUrl = refText
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/10\.\d{4,}\/\S+/g, " ")
    .replace(/\b\d{4}-\d{3}[\dXx]\b/g, " ")
    // مراجع الصفحات والأقسام والملاحق مش مدى: ص I.2-25 · I.2-25 · §4.2 · Appendix B-3
    .replace(/\b[IVXLC]+\.\d+-\d+\b/g, " ")
    .replace(/ص\s*[IVXLC][\d.\-]*/g, " ")
    .replace(/§\s*\S+/g, " ")
    .replace(/\b(?:Appendix|App\.)\s*[A-Z]?[\d.\-]*/g, " ");
  const chainFree = noUrl.replace(/\d+(?:\.\d+)?(?:\s*[\/×÷*+\-−]\s*\d+(?:\.\d+)?)+/g, (m) => (/[\/×÷*+=]/.test(m) ? " " : m));
  // « - » بمسافة على الجنبين = طرح (m = 0.916 - 0.91)، مش مدى.
  const stripped = chainFree.replace(/\d\s+-\s+\d/g, " ")
    .replace(/(جدول|جداول|شكل|الأشكال|الشكل|معادلة|المعادلة|ملحق|الملحق|مثال|رقم|رقمه|الرقم|قسم|بند|باب|فصل|الفصل|لوحة|صفحة|ص)(?:[^\d\u0660-\u0669\n]{0,14})[\d\u0660-\u0669][\d\u0660-\u0669.\-]*/g, " ")
    .replace(/\b(EM|TM|ER|EP|FHWA|USBR|HEC|TR|CPD|DS|FEMA|NFPA|ACI|ASCE|ISO|EN|BS|DIN|OSHA)\s*[\d\u0660-\u0669][\d\u0660-\u0669.\-]*/g, " ")
    .replace(/\b[A-Z]{1,3}\d?-\d+[A-Za-z]?\b/g, " ");
  if (hasNumericRange(stripped)) {
    // رسالة الفشل بتقول السبب والبديل: «3-1» في المتن نطاق مكتوب بالشرطة، والقاعدة
    // إن النطاق في المتن يتكتب «من … إلى …». رفض بلا سبب بيخلّي الوكيل يخمّن.
    const hit = (stripped.match(/\d+\s*[-–]\s*\d+/) || [""])[0];
    numBad.push(`${c.unit_id}: نطاق في المتن «${hit}» — استخدم (من … إلى …) مش (${hit || "3-1"})`);
  }
}
numBad.length ? bad(8, numBad.join(" | ")) : ok(8, "لا أرقام بالكلمات ولا شرطة بين رقمين في العنوان أو الجسم");

// ---------- ادعاء ممارسة مسند لدليل برنامج (تقرير WARN، مش حكم) ----------
// دليل البرنامج بيوصف اللي البرنامج بيعمله، مش اللي المهندسين بيعملوه. الكود والصفحة صح والكلام مش فيه.
const SOFTWARE_CODES = new Set(["49", "50", "51"]);
const PRACTICE_WORDS = /ممارسة|يُتَّبع|يتبع|المعتاد|عادة|في التصميم|يُصمَّم|التحقق من/;
const practiceWarn = [];
for (const c of cards) {
  const ref = String(c.source_ref || "");
  const m = ref.match(/كود\s+(\d+)/);
  if (!m || !SOFTWARE_CODES.has(m[1])) continue;
  const text = `${c.title} ${c.body}`;
  if (PRACTICE_WORDS.test(text)) practiceWarn.push(`${c.unit_id}: ادعاء ممارسة على دليل برنامج (كود ${m[1]})`);
}
if (practiceWarn.length) notes.push(`ادعاء ممارسة مسند لدليل برنامج (تقرير، مش حكم): ${practiceWarn.join(" | ")}`);

// ---------- ٩. نص الشكل يُقرأ نصاً ----------
const figBad = [];
for (const c of cards) {
  if (!c.figure) continue;
  const f = path.join(root, "content/encyclopedia", vol, "figures", c.figure);
  if (!fs.existsSync(f)) figBad.push(`${c.unit_id}: ${c.figure} غير موجود`);
}
figBad.length ? bad(9, figBad.join(" | ")) : ok(9, "كل شكل مُشار إليه موجود في مجلد الأشكال (أو لا أشكال)");

// ---------- ١١. صيغ مقطوعة ----------
// القاعدة: أي بطاقة فيها = أو × أو ÷ لازم تكون صيغة كاملة: قوسين متوازنين، ما ينتهيش بس بعامل، و= لازم يتبعه ناتج رقمي.
// مش فحص تناقض داخلي — ده اتجرب وأتقال (17.058 كان صح و0.8^1.5 هى اللى غايبة).
const formulaBad = [];
for (const c of cards) {
  const text = `${c.title} ${c.body}`;
  if (!/[=×÷]/.test(text)) continue;
  const open = (text.match(/[（(]/g) || []).length, close = (text.match(/[）)]/g) || []).length;
  if (open !== close) formulaBad.push(`${c.unit_id}: قوسين غير متوازنين (${open} فتح · ${close} غلق)`);
  for (const raw of text.split(/[\n؛;]|\.\s/)) {
    const t = raw.trim();
    if (!/[0-9\u0660-\u0669]/.test(t)) continue;
    if (/[×÷+−\-=]\s*$/.test(t)) formulaBad.push(`${c.unit_id}: سطر ينتهي بعامل — الصيغة مكمّلة في مكان تاني`);
    if (/=/.test(t) && !/=[^=]*[0-9\u0660-\u0669]/.test(t)) formulaBad.push(`${c.unit_id}: «=» بلا ناتج رقمي`);
  }
}
if (formulaBad.length) notes.push(`صيغ مقطوعة (تقرير، مش حكم): ${formulaBad.join(" | ")}`);

// ---------- ١٠. عدد الفصل من الخريطة لا من الطلب ----------
const mapCh = (volManifest.chapters || []).find(x => x.path === `${ch}/` || x.order === cardsDoc.order);
const sumCount = (volManifest.chapters || []).reduce((a, b) => a + (b.count || 0), 0);
if (!mapCh) bad(10, `الفصل ${target} غير موجود في خريطة ${volManifest.volume}`);
else if (mapCh.count !== cards.length || (typeof cardsDoc.count === "number" && cardsDoc.count !== cards.length))
  bad(10, `العدد لا يطابق: الخريطة ${mapCh.count} · الترويسة ${cardsDoc.count === undefined ? "لا يوجد حقل count" : cardsDoc.count} · البطاقات ${cards.length}`);
else if (sumCount !== volManifest.card_count)
  bad(10, `مجموع الفصول ${sumCount} لا يطابق card_count ${volManifest.card_count}`);
else ok(10, `عدد البطاقات ${cards.length} مطابق للخريطة والترويسة والمجموع الكلي ${sumCount}`);

// ---------- ١١. كل مصدر خارجي ----------
const nonExternal = [...usedCodes].filter(x => INTERNAL_CODES.has(x) || /داخلي|internal|مسودة/i.test(licenseOf.get(x) || ""));
nonExternal.length
  ? bad(11, `أكواد غير خارجية: ${nonExternal.join(" · ")}`)
  : ok(11, "كل مصدر مستخدم خارجي النشر");

// ---------- بنود مساندة للشكل ----------
// نوع خامس: «إثبات غياب» — دليله البحث نفسه مش صفحة، وله حقوله الإلزامية تحت.
// advisory = تعليق من فريق المنصة، مش مقتبس من الوثيقة (قرار المالك ٢٠٢٦-١٢-٠٩).
const TYPES = cardTypesFor(volManifest.types || []);
// البوابة بتقرا المصدر، والبناء بيقرا خريطة الأسماء. لازم الاتنين يمرّوا على نفس الدالة،
// وإلا البوابة بترفض `figure` والبناء بينشرها `concept` — وهما بيتكلموا عن نفس البطاقة.
const typeBad = cards
  .map((c) => ({ c, rt: resolveCardType(c.type) }))
  .filter(({ rt }) => !TYPES.has(rt.type))
  .map(({ c }) => `${c.unit_id}:${c.type}`);
// الملاحق مسارها apxB مش chNN — فالبادئة V4.B مش V4.NaN (فشل كاذب ×18 كان من هنا).
const chSlug = String(target).split("/")[1] || "";
const isApx = /^apx/i.test(chSlug);
const chOrder = isApx
  ? chSlug.replace(/^apx/i, "").toUpperCase()
  : (mapCh && mapCh.order ? mapCh.order : parseInt(chSlug.replace(/^ch/, ""), 10));
const PREFIX = `V${volManifest.volume}.${chOrder}`;
// قرار المالك (١٢ ديسمبر ٢٠٢٦): البطاقة اللي اتنقلت لفصل تاني بيفضل معرّفها القديم في إحالة
// صغيرة في فصلها الأصلي (`moved_out`)، وبتدخل فصلها الجديد ومعاها `moved_from`.
// البند B بيسمح بالحالتين بس لما الإعلان مكتوب في المحتوى نفسه — مفيش استثناء بالسكوت.
// ترقيم المجلد ممكن يجي بادئة بلا صفر (V15.1.001) أو بصفر (V15.03.001) — الاتنين نفس الفصل.
// قرار المالك ١٥ ديسمبر ٢٠٢٦: البادئة بتقارن عدديًا، والفجوات مسموحة (أثر حذف/دمج، مش كسر روابط).
const _chNum = Number(chOrder);
const _chPat = Number.isFinite(_chNum) ? `0*${_chNum}` : chOrder;
const numOf = (id) => {
  const m = new RegExp(`^V${volManifest.volume}\\.${_chPat}\\.(\\d{3})$`).exec(String(id || ""));
  return m ? parseInt(m[1], 10) : null;
};
const declaredHoles = new Set((Array.isArray(cardsDoc.moved_out) ? cardsDoc.moved_out : []).map(m => numOf(m.unit_id)).filter(n => n !== null));
// قرار المالك (١٤ ديسمبر ٢٠٢٦): ثغرة ترقيم ليها سبب مكتوب في docs/card-number-gaps.md مش عيب.
// `numOf` مقصور على مجلد الفصل الحالي، فثغرة مسجّلة لفصل تاني مش بتنفع تعفي هذا الفصل.
{
  const GAPS_DOC = path.join(process.cwd(), "docs/card-number-gaps.md");
  const excused = [];
  try {
    for (const line of fs.readFileSync(GAPS_DOC, "utf8").split("\n")) {
      if (!line.trim().startsWith("|")) continue;
      const cell = (line.split("|")[2] || "").trim();
      const m = /^V\d+\.\d+\.\d+$/.exec(cell);
      if (!m) continue;
      const n = numOf(cell);
      if (n !== null && !declaredHoles.has(n)) { declaredHoles.add(n); excused.push(cell); }
    }
  } catch {}
  if (excused.length) console.log(`ثغرات ترقيم معلنة (docs/card-number-gaps.md): ${excused.length} — ${excused.join(" · ")}`);
}
const locals = cards.filter(c => !c.moved_from);
const seqBad = [];
const seenNum = new Set();
let maxNum = 0;
for (const c of locals) {
  const n = numOf(c.unit_id);
  if (n === null) { seqBad.push(`${c.unit_id} (مش من ترقيم الفصل)`); continue; }
  if (seenNum.has(n)) { seqBad.push(`${c.unit_id} (مكرر)`); continue; }
  seenNum.add(n);
  if (n > maxNum) maxNum = n;
}
// قرار المالك ١٥ ديسمبر ٢٠٢٦: الفجوة مش عيب — البطاقات بتتشال وبتتدمج بأوامر موثّقة،
// والمهم إن المعرّفات فريدة وبادئتها فصلها. الفجوات بتتطبع كملاحظة مش كفشل.
const gapNums = [];
for (let n = 1; n <= maxNum; n++) if (!seenNum.has(n) && !declaredHoles.has(n)) gapNums.push(n);
if (gapNums.length) notes.push(`فجوات ترقيم مسموحة (${gapNums.length}): ${gapNums.slice(0, 8).map(n => `${PREFIX}.${String(n).padStart(3, "0")}`).join(" · ")}`);
const relocated = cards.filter(c => c.moved_from).map(c => c.unit_id);
// قرار المالك (١٠ ديسمبر ٢٠٢٦): بطاقة `hidden: true` أو `merged_into` مش بتنشر، ومتنها مقصود
// يكون قصير (ملاحظة تدقيق أو «اندمجت مع …»). البند بيتطبق على المنشور بس.
const published = cards.filter(c => c.hidden !== true && !c.merged_into);
// بطاقة مخفية بلا هدف = حذف بلبس تاني. لازم merged_into يشاور على وحدة موجودة وظاهرة.
{
  const visible = new Set(published.map(c => c.unit_id));
  const orphan = cards.filter(c => (c.hidden === true || c.merged_into) && !visible.has(String(c.merged_into || "").trim()));
  if (orphan.length && SOURCED) bad(4, `بطاقة مخفية بلا هدف ظاهر: ${orphan.slice(0, 6).map(c => `${c.unit_id}→${c.merged_into || "—"}`).join(" · ")}`);
  if (orphan.length) console.log(`تقرير مخفي-بلا-هدف: ${orphan.length} — ${orphan.map(c => c.unit_id).join(" · ")}`);
}

const shortBody = published.filter(c => { const b = String(c.body || "").trim(), t = String(c.title || "").trim(); return !t || !b || b.length < 25; }).map(c => c.unit_id);
const titles = cards.map(c => c.title);
const dupTitles = [...new Set(titles.filter((t, i) => titles.indexOf(t) !== i))];
const objectives = cards.filter(c => /أهداف التعلم/.test(c.title)).map(c => c.unit_id);
// فصل بيقيس مكتبتنا: «المصدر غير متاح» فيه **إعلان حالة** عن خطوة فحص، مش مصدر مزعوم.
const unavailable = internalMeasure.has(target)
  ? []
  : cards.filter(c => /مصدر غير متاح/.test(c.body)).map(c => c.unit_id);
if (internalMeasure.has(target)) notes.push("فصل قياس داخلي: بند F معفى — «المصدر غير متاح» هنا حالة فحص معلنة، مش مصدر مزعوم");

if (typeBad.length) bad("A", `أنواع خارج المجموعة: ${typeBad.join(" · ")}`); else ok("A", "كل الأنواع من مجموعة الأنواع المعلنة");
if (seqBad.length) bad("B", `ترقيم غير متصل: ${seqBad.join(" · ")}`);
else ok("B", relocated.length ? `ترقيم الوحدات متصل، وفيه ${relocated.length} بطاقة منقولة معلنة (moved_from): ${relocated.join(" · ")}` : `ترقيم الوحدات متصل من ${PREFIX}.001`);
// الرسالة كانت بتقول ٦٠ والكود بيفحص ٢٥ — الرسالة اتظبطت على الكود، والرفع لـ٦٠ قرار محتوى مش إصلاح أداة.
if (shortBody.length) bad("C", `أجسام أقصر من 25 حرفاً (أو فاضية): ${shortBody.join(" · ")}`); else ok("C", "لا بطاقة بجسم أقصر من 25 حرفاً");
if (dupTitles.length) bad("D", `عناوين مكررة: ${dupTitles.join(" · ")}`); else ok("D", "لا عناوين مكررة");
if (objectives.length) bad("E", `عناوين أهداف تعلم: ${objectives.join(" · ")}`); else ok("E", "لا بطاقة عنوانها «أهداف التعلم»");
if (unavailable.length) bad("F", `عبارة «مصدر غير متاح»: ${unavailable.join(" · ")}`); else ok("F", "لا استخدام لعبارة «مصدر غير متاح»");

// فئة عيب مسمّاة: الإحالة الدائرية بتتعدّ وتتطبع كسطر لوحده، مش تتدفن في «الوسوم».
// مش بوابة فاشلة (قرار محتوى، مش إصلاح أداة) — بس الرقم لازم يبان عشان يتحسب.
console.log(`📊 فئة عيب مسمّاة: إحالة داخلية دائرية «المجلد N · ص X» = ${byTag["دائري"].length} بطاقة من ${cards.length} — بتشاور على مكان تاني في الموسوعة، ومش مصدر خارجي.`);
for (const n of notes) console.log(`📌 ${n}`);
console.log("");
// بصمة الأداة مع الحكم: «عدّى» بلا هوية أداة جملة مش قابلة للتحقق.
let selfSha = "غير معروف";
try {
  selfSha = crypto.createHash("sha256").update(fs.readFileSync(process.argv[1])).digest("hex");
} catch {}
let selfCommit = "غير معروف";
try { const { execFileSync: ex } = await import("node:child_process"); selfCommit = ex("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(); } catch {}
const stamp = `(checker ${selfSha} on commit ${selfCommit})`;
  // ---------- ١٣. نوع الإسناد: وثيقة أو مرجع خارجي ----------
  // المصدر مش لازم يكون ملف في مكتبتنا عشان يكون مصدر. لازم يكون قابل للتحقق.
  {
    const EXT_TYPES = new Set(["تصريح مسئول", "خبر", "بيان جهة", "ورقة محكّمة"]);
    const extBad = [];
    let extCount = 0;
    for (const c of cards) {
      const kind = String(c.source_kind || "document").trim();
      if (kind === "external") {
        extCount += 1;
        const miss = ["external_url", "external_date", "external_type", "external_issuer"].filter((k) => !String(c[k] || "").trim());
        if (miss.length) extBad.push(`${c.unit_id}: ناقص ${miss.join(" + ")}`);
        if (!EXT_TYPES.has(String(c.external_type || "").trim())) extBad.push(`${c.unit_id}: نوع «${c.external_type}» مش في القاموس`);
        if (/كود\s*\d+|(?:^|[\s·])ص\s*\d/.test(String(c.source_ref || ""))) extBad.push(`${c.unit_id}: مرجع خارجي وفيه كود أو صفحة`);
      } else if (!["document", "definition"].includes(kind))
        extBad.push(`${c.unit_id}: source_kind «${kind}» مش في القاموس`);
      // «definition» = تعريف عام بديهي مش محتاج سند وثيقة، وquote اختياري معاه.

    }
    if (extBad.length) bad(13, "مرجع خارجي ناقص أو غلط: " + extBad.join(" · "));
    else ok(13, `نوع الإسناد سليم — مراجع خارجية ${extCount}، والباقي وثائق`);
  }
// ---------- ١٤. طبقة المعادلة: نص أو صورة أو مختلط ----------
// HEC-RAS بيطبع معادلاته صور: الرقم مطبوع على الصفحة ومش في طبقة النص.
// أي بوابة بتدوّر على رقم في النص هتقول «مش موجود» على وثيقة سليمة.
{
  const EQ = new Set(["text", "image", "mixed"]);
  const eqBad = [];
  let eqFilled = 0;
  for (const code of [...usedCodes].sort()) {
    const rows = offsets.filter(r => String(r[0] || "").trim() === code);
    if (!rows.length) continue;
    const v = rows.map(r => String(r[EQ_I] || "").trim()).find(x => x) || "";
    if (!v) continue;
    eqFilled += 1;
    if (!EQ.has(v)) eqBad.push(`${code}: «${v}» مش في القاموس (text · image · mixed)`);
  }
  if (eqBad.length) bad(14, "طبقة المعادلة غلط: " + eqBad.join(" · "));
  else ok(14, `طبقة المعادلة مسجّلة لـ${eqFilled} كود، والباقي مش مسجّل (مش «نص» وليس «صورة»)`);
}

if (fail.length) { console.log(`RESULT: FAIL (${fail.length}) — ${fail.join(", ")} ${stamp}`); process.exit(1); }
if (notMeasured.length) { console.log(`RESULT: NOT_MEASURED (${notMeasured.length}) — ${notMeasured.join(", ")} — مفيش رقم غلط، بس فيه حاجة مش مقاسة ${stamp}`); process.exit(0); }
console.log(`RESULT: OK ${stamp}`);
