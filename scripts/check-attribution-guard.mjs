#!/usr/bin/env node
/**
 * حارس الإسناد — بوابة وقت الكتابة.
 *
 * فين الوجع: مولّد بيكتب `verified_by` وقع على تعارض بصمة، وإعادة تشغيله بترجّع
 * صفوف مسندة إلى `none` بصمت. الصف مش بيختفي، الإسناد هو اللي بيتمسح.
 *
 * القاعدة: صف عنده اقتباس وصفحة مايتحولش لـ`none`. لو حصل، البوابة تفشل وتصرخ
 * وبتقول الصفوف بالاسم. مايمسحش ومابيصلحش — القرار لبني آدم.
 *
 * أربع قواعد:
 *  ١) مسح إسناد: صف كان مسندًا وبقى none = FAIL.
 *  ٢) سقف none في v9: كل فصل مايزيدش عن عدده المسجّل، والرقم بينزل لوحده لما يقل.
 *  ٣) اقتباس بلا أي طريقة تحقق: دَين مسجّل بالبصمة، وأي واحد جديد فوق السقف = FAIL.
 *  ٤) إسناد بلا نص: verified_by بيدّعي طريقة تحقق واقتباسه فاضي = ادعاء على الهوا.
 *     الادعاء = page_image · pdf_layer · decoded_text · official_web بس.
 *     unverified / none / gap إقرارات إن الحاجة مش متحققة، مش ادعاء — فمش محتاجة اقتباس.
 *  ٥) «اقتباس + صفحة» رقم نجاح، ماينزلش: عدد البطاقات اللي عندها اقتباس ورقم صفحة.
 *  ٦) نوع الاقتباس لازم يتقال: quote_kind ∈ {original, supporting}، والمساند لازم اقتباس مش فاضي. البطاقة اللي
 *     بتقول «متحقق» ومفيهاش نص تتتحقق منه أسوأ من none، لأنها بتطمّن القارئ على الفاضي.
 *     دَين قديم مسجّل بالبصمة، وأي واحد جديد = FAIL. والصف مايتصلحش لوحده.
 *
 * الخروج: 0 = OK · 1 = FAIL · 2 = NOT_MEASURED
 *   node scripts/check-attribution-guard.mjs --write   ← يحدّث اللقطات بعد تشغيل نضيف
 */
import fs from "node:fs";
import { emitCoverage } from "./lib/gate-coverage.mjs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();
const SELF = "scripts/check-attribution-guard.mjs";
const SRC = path.join(ROOT, "content/encyclopedia");
const SNAP = path.join(ROOT, "docs/attribution-snapshot.json");
const V9BASE = path.join(ROOT, "docs/v9-none-baseline.json");
const VQBASE = path.join(ROOT, "docs/verified-by-quote-baseline.json");
const WRITE = process.argv.includes("--write");
const sha = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, SELF))).digest("hex");

if (!fs.existsSync(SRC)) {
  console.log("RESULT: NOT_MEASURED — مفيش content/encyclopedia");
  process.exit(2);
}

// \b في JS بيعتبر الحرف العربي «مش حرف»، فـ«\bص» مايتطابقش أبدًا — كان بيسقط كل صفحة عربية ويعدّ ٦٩ بدل ١٢٢٧.
const PAGE = /p\.\s*\d+|ص\s*[0-9٠-٩]+|PDF\s*[0-9٠-٩]+/i;
const CLAIM_FULL = new Set(["page_image", "pdf_layer", "decoded_text", "official_web"]);
const fp = (c) => crypto.createHash("sha1").update(`${c.unit_id}|${(c.quote || "").trim()}`).digest("hex").slice(0, 16);

const cards = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === "cards.json") {
      const d = JSON.parse(fs.readFileSync(p, "utf8"));
      const parts = path.relative(ROOT, p).split(path.sep);
      const vol = parts[2];
      const ch = parts[3];
      for (const c of d.cards || []) cards.push({ ...c, _file: path.relative(ROOT, p), _vol: vol, _ch: ch });
    }
  }
};
walk(SRC);
if (!cards.length) {
  console.log("RESULT: NOT_MEASURED — صفر بطاقة");
  process.exit(2);
}

const snapshot = fs.existsSync(SNAP) ? JSON.parse(fs.readFileSync(SNAP, "utf8")) : { cards: {} };
const v9base = fs.existsSync(V9BASE) ? JSON.parse(fs.readFileSync(V9BASE, "utf8")) : { chapters: {} };
const vqbase = fs.existsSync(VQBASE) ? JSON.parse(fs.readFileSync(VQBASE, "utf8")) : { rows: null };

// مقياسان: «اقتباس + مرجع صفحة» (نص وصفحة بأي verified_by غير none) و«إسناد متحقق» (بالقيم الأربعة بس)
const hasQuoteAndPage = (c) =>
  (c.verified_by || "none") !== "none" && !!(c.quote || "").trim() && PAGE.test(c.source_ref || "");
const isVerifiedAttribution = (c) =>
  CLAIM_FULL.has(c.verified_by || "none") && !!(c.quote || "").trim() && PAGE.test(c.source_ref || "");

// ١) مسح إسناد
const erased = [];
for (const c of cards) {
  const prev = (snapshot.cards || {})[fp(c)];
  if (!prev) continue;
  if (prev !== "none" && (c.verified_by || "none") === "none") erased.push({ id: c.unit_id, file: c._file, was: prev });
}

// ٢) سقف none في v9
const v9 = new Map();
for (const c of cards.filter((x) => x._vol === "v9")) {
  const k = `${c._vol}/${c._ch}`;
  const cur = v9.get(k) || { none: 0, total: 0 };
  cur.total += 1;
  if ((c.verified_by || "none") === "none") cur.none += 1;
  v9.set(k, cur);
}
const v9Up = [];
for (const [k, v] of v9) {
  const prev = (v9base.chapters || {})[k];
  if (typeof prev === "number" && v.none > prev) v9Up.push({ chapter: k, was: prev, now: v.none });
}

// ٣) اقتباس بلا طريقة تحقق
const quotedNone = cards.filter((c) => (c.quote || "").trim() && (c.verified_by || "none") === "none");
const qnBase = Array.isArray(snapshot.quoted_none) ? snapshot.quoted_none : null;
const qnNew = qnBase ? quotedNone.filter((c) => !qnBase.includes(fp(c))) : [];

// ٤) إسناد بلا نص — الادعاء بس، مش الإقرار
const CLAIM = new Set(["page_image", "pdf_layer", "decoded_text", "official_web"]);
const vbNoQuote = cards.filter((c) => CLAIM.has(c.verified_by || "none") && !(c.quote || "").trim());
const vqRows = Array.isArray(vqbase.rows) ? vqbase.rows : null;
// ١٨ ديسمبر ٢٠٢٦: بطاقة اتشال اقتباسها بقرار ترخيص (quote_removed + info_on_page) مش «متحقق بلا اقتباس».
// التحقق حصل، والنص مش منقول عن قصد. الحالة دي دَين معلن، مش عيب جديد.
const declaredRemoval = (c) => String(c.quote_removed || "").trim() && String(c.info_on_page || "").trim();
const declaredCount = vbNoQuote.filter(declaredRemoval).length;
const vqNew = (vqRows ? vbNoQuote.filter((c) => !vqRows.includes(fp(c))) : []).filter((c) => !declaredRemoval(c));
// الرقم لكل مجلد مش رقم واحد للموسوعة: مجلد بينزل ومجلد واقف مايتغطّاش
const vqVol = new Map();
// الإزالة المعلنة (quote_removed + info_on_page) مش «إسناد بلا نص» — متعدّش في سقف المجلد.
for (const c of vbNoQuote) if (!declaredRemoval(c)) vqVol.set(c._vol, (vqVol.get(c._vol) || 0) + 1);
const vqVolPrev = (vqbase.volumes && typeof vqbase.volumes === "object") ? vqbase.volumes : null;
const vqVolUp = [];
for (const [k, n] of vqVol) {
  const prev = vqVolPrev ? vqVolPrev[k] : undefined;
  if (typeof prev === "number" && n > prev) vqVolUp.push({ vol: k, was: prev, now: n });
}

// ٦) نوع الاقتباس
const badKind = cards.filter((c) => c.quote_kind && !["original", "supporting", "supporting-partial"].includes(String(c.quote_kind)));
const supNoQuote = cards.filter((c) => String(c.quote_kind || "").startsWith("supporting") && !(c.quote || "").trim());
const attributedCount = cards.filter(hasQuoteAndPage).length;
const verifiedAttrCount = cards.filter(isVerifiedAttribution).length;
const allowDrop = (() => { const i = process.argv.indexOf("--allow-drop"); return i > 0 ? String(process.argv[i + 1] || "") : ""; })();
const attributedPrev = typeof snapshot.attributed_count === "number" ? snapshot.attributed_count : null;
const verifiedPrev = typeof snapshot.verified_attribution === "number" ? snapshot.verified_attribution : null;
const attributedDrop = (attributedPrev !== null && attributedCount < attributedPrev && !allowDrop) ? { was: attributedPrev, now: attributedCount } : null;
const verifiedDrop = (verifiedPrev !== null && verifiedAttrCount < verifiedPrev && !allowDrop) ? { was: verifiedPrev, now: verifiedAttrCount } : null;
console.log(`▶ حارس الإسناد: ${cards.length} بطاقة · مسندة (اقتباس+صفحة) ${attributedCount} · اقتباس بلا طريقة ${quotedNone.length} · v9 فصول ${v9.size}`);
console.log(`  محفوظ في اللقطة: ${Object.keys(snapshot.cards || {}).length} صف`);
console.log(`  إسناد بلا نص (verified_by != none واقتباس فاضي): ${vbNoQuote.length} · منها جديد ${vqNew.length}`);
console.log(`  اقتباس+مرجع صفحة ${attributedCount} · إسناد متحقق ${verifiedAttrCount}`);
console.log(`  نوع الاقتباس: مساند ${cards.filter((c) => c.quote_kind === "supporting").length} · أصلي ${cards.filter((c) => c.quote_kind === "original").length} · بلا تصنيف ${cards.filter((c) => !c.quote_kind && (c.quote || "").trim()).length}`);
if (vqVolPrev) {
  const vols = [...new Set([...Object.keys(vqVolPrev), ...vqVol.keys()])].sort();
  const parts = vols.map((k) => {
    const now = vqVol.get(k) || 0;
    const was = vqVolPrev[k];
    const d = typeof was === "number" ? now - was : 0;
    const tag = typeof was !== "number" ? "جديد" : d < 0 ? `↓${-d}` : d > 0 ? `↑${d}` : "واقف";
    return `${k} ${now}${typeof was === "number" && d ? ` (${was}→${now} ${tag})` : ` (${tag})`}`;
  });
  console.log(`  لكل مجلد: ${parts.join(" · ")}`);
}

const problems = [];
if (erased.length) {
  problems.push(`FAIL · ${erased.length} صف إسناده اتمسح (كان مسندًا وبقى none):`);
  for (const e of erased.slice(0, 20)) console.log(`  ✗ ${e.id} (${e.file}) · كان ${e.was} → none`);
}
if (v9Up.length) {
  problems.push(`FAIL · ${v9Up.length} فصل في v9 زاد فيه none فوق السقف:`);
  for (const e of v9Up.slice(0, 10)) console.log(`  ✗ سقف المجلد · ${e.chapter} · كان ${e.was} → ${e.now} — ده عدّ مجلد، مش بطاقة`);
}
// تناقض: بطاقة بتقول «اقتباسي اتشال» وبتقول «اقتباسي هنا» في نفس الوقت.
// فحص حقل واحد بيمرّيها، فالتناقض لازم يتفحص صراحة (قرار ١٨ ديسمبر ٢٠٢٦).
const contradictory = [];
for (const c of cards) {
  const qr = String(c.quote_removed || "").trim();
  const q = String(c.quote || c.quote_text || "").trim();
  if (qr && q) contradictory.push(c);
}
if (contradictory.length) {
  problems.push(`FAIL · ${contradictory.length} بطاقة فيها quote_removed واقتباس في نفس الوقت (تناقض)`);
  for (const c of contradictory.slice(0, 10)) console.log(`  ✗ ${c.unit_id} (${c._file}) · quote_removed + quote`);
}

if (qnNew.length) {
  problems.push(`FAIL · ${qnNew.length} بطاقة جديدة باقتباس بلا أي طريقة تحقق:`);
  for (const c of qnNew.slice(0, 10)) console.log(`  ✗ ${c.unit_id} (${c._file}) · اقتباس وverified_by=none`);
}

if (vqNew.length) {
  problems.push(`FAIL · ${vqNew.length} بطاقة جديدة بتقول «متحقق» ومفيهاش اقتباس تتتحقق منه:`);
  for (const c of vqNew.slice(0, 20)) console.log(`  ✗ ${c.unit_id} (${c._file}) · verified_by=${c.verified_by || "none"} · quote فاضي`);
}
if (vqVolUp.length) {
  problems.push(`FAIL · ${vqVolUp.length} مجلد زاد فيه «إسناد بلا نص» فوق رقمه المسجّل:`);
  for (const e of vqVolUp) console.log(`  ✗ ${e.vol} · كان ${e.was} → ${e.now}`);
}
if (badKind.length) {
  problems.push(`FAIL · ${badKind.length} بطاقة quote_kind مش معروف:`);
  for (const c of badKind.slice(0, 10)) console.log(`  ✗ ${c.unit_id} · ${c.quote_kind}`);
}
if (supNoQuote.length) {
  problems.push(`FAIL · ${supNoQuote.length} اقتباس مساند بلا نص:`);
  for (const c of supNoQuote.slice(0, 10)) console.log(`  ✗ ${c.unit_id}`);
}
if (verifiedDrop) {
  problems.push(`FAIL · «إسناد متحقق» نزل: كان ${verifiedDrop.was} → بقى ${verifiedDrop.now}`);
}
if (attributedDrop) {
  problems.push(`FAIL · «اقتباس + صفحة» نزل: كان ${attributedDrop.was} → بقى ${attributedDrop.now}`);
}
if (problems.length) {
  console.log(problems.join("\n"));
  console.log(`RESULT: FAIL (${erased.length + v9Up.length + qnNew.length + vqNew.length + vqVolUp.length + (attributedDrop ? 1 : 0) + badKind.length + supNoQuote.length}) — مفيش حاجة اتمسحت، القرار لبني آدم (${SELF} · checker ${sha})`);
  process.exit(1);
}

const newSnap = { note: "لقطة الإسناد — بتتحدّث بالـ--write بعد تشغيل نضيف. مفتاحها بصمة (unit_id|quote).", cards: {}, quoted_none: [] };
for (const c of cards) if (hasQuoteAndPage(c) || (c.quote || "").trim()) newSnap.cards[fp(c)] = c.verified_by || "none";
newSnap.quoted_none = quotedNone.map(fp).sort();
newSnap.attributed_count = allowDrop ? attributedCount : Math.max(attributedCount, attributedPrev === null ? attributedCount : attributedPrev);
newSnap.verified_attribution = allowDrop ? verifiedAttrCount : Math.max(verifiedAttrCount, verifiedPrev === null ? verifiedAttrCount : verifiedPrev);
if (allowDrop) { newSnap.drop_reason = allowDrop; newSnap.drop_at = new Date().toISOString(); }
const newV9 = { note: "سقف none في v9 لكل فصل — بينزل لوحده لما يقل، وزيادته = FAIL.", chapters: {} };
for (const [k, v] of v9) newV9.chapters[k] = v.none;

const newVqVol = {};
for (const k of [...vqVol.keys()].sort()) newVqVol[k] = vqVol.get(k);
const newVq = { note: "بطاقات verified_by != none واقتباسها فاضي — دَين قديم مسجّل بالبصمة ولكل مجلد. بينزل لوحده لما يقل، وأي صف أو مجلد جديد فوق رقمه = FAIL.", rows: vbNoQuote.map(fp).sort(), volumes: newVqVol };

if (WRITE) {
  fs.writeFileSync(SNAP, JSON.stringify(newSnap, null, 1) + "\n");
  fs.writeFileSync(V9BASE, JSON.stringify(newV9, null, 1) + "\n");
  fs.writeFileSync(VQBASE, JSON.stringify(newVq, null, 1) + "\n");
  console.log("  اللقطات اتحدّثت (--write)");
} else {
  if (snapshot.attributed_count !== newSnap.attributed_count || snapshot.verified_attribution !== newSnap.verified_attribution) {
    fs.writeFileSync(SNAP, JSON.stringify(newSnap, null, 1) + "\n");
    console.log(`  خط أساس «اقتباس + صفحة» اترسّخ: ${snapshot.attributed_count ?? "—"} → ${newSnap.attributed_count}`);
  }
  if (!vqRows || vqRows.length !== newVq.rows.length || !vqVolPrev || Object.entries(newVqVol).some(([k, n]) => vqVolPrev[k] !== n)) {
    fs.writeFileSync(VQBASE, JSON.stringify(newVq, null, 1) + "\n");
    console.log(`  دَين «إسناد بلا نص» نزل: ${vqRows ? vqRows.length : "—"} → ${newVq.rows.length}`);
  }
  const lowered = Object.entries(newV9.chapters).filter(([k, n]) => typeof (v9base.chapters || {})[k] === "number" && n < v9base.chapters[k]);
  if (lowered.length) {
    fs.writeFileSync(V9BASE, JSON.stringify(newV9, null, 1) + "\n");
    console.log(`  سقف v9 نزل في ${lowered.length} فصل`);
  }
}

console.log(`تغطية: ${cards.length} بطاقة (100٪) · الحكم يخص الدَّين الجديد بس — الدَّين القائم ${quotedNone.length + vbNoQuote.length} (${quotedNone.length} اقتباس بلا طريقة · ${vbNoQuote.length - declaredCount} ادعاء بلا نص بعد استثناء ${declaredCount} إزالة معلنة)`);
emitCoverage({ gate: "attribution-guard", measured: cards.length, total: cards.length, status: "ok", reason: `الحكم يخص الدَّين الجديد بس — الدَّين القائم ${quotedNone.length + vbNoQuote.length}` });
console.log(`RESULT: OK — صفر إسناد ممسوح · سقف none في v9 محترم · ${quotedNone.length} اقتباس بلا طريقة (دَين مسجّل) · ${vbNoQuote.length - declaredCount} ادعاء بلا نص (دَين مسجّل، صفر جديد — بعد استثناء ${declaredCount} إزالة معلنة) · اقتباس+مرجع صفحة ${attributedCount} · إسناد متحقق ${verifiedAttrCount}${allowDrop ? ` · نزول مُبرَّر: ${allowDrop}` : ""} · إزالة معلنة بقرار ترخيص ${declaredCount} (quote_removed + info_on_page، مش عيب) (checker ${sha})`);
process.exit(0);
