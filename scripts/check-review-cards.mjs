#!/usr/bin/env node
/**
 * check-review-cards.mjs — بوابة بطاقات المراجعة.
 *
 * الحكم: كل بطاقة في public/data/review-cards.json لازم يكون لها أصل حقيقي في الشجرة —
 * بطاقة موسوعة موجودة بنفس المعرّف، وعندها دليل (اقتباس أو مراجعة بصرية)، ومرجع صفحة.
 * والدليل في ملف المراجعة لازم يطابق دليل البطاقة الأصلية حرفيًا، مش نسخة معدّلة.
 *
 * اختبار الفشل: `node scripts/check-review-cards.mjs --selftest`
 * بيبني مجلد وهمي فيه تلات حالات (سليمة · بلا اقتباس · اقتباس مبدَّل) وبيتأكد إن
 * السليمة بتعدّي والاتنين التانيين بيترفضوا. من غير الاختبار ده البوابة مش مقاسة.
 */
import fs from "node:fs";
import path from "node:path";
import { notMeasured } from "./lib/gate.mjs";

const ROOT = process.cwd();
const DATA = path.join(ROOT, "public/data/review-cards.json");
const ENC = path.join(ROOT, "content/encyclopedia");

const hasPage = (ref) => /ص\s*[0-9٠-٩]/.test(String(ref || ""));

function evidenceOf(c) {
  const q = String(c.quote || "").trim();
  if (q) return q;
  const qv = c.quote_verified_visual;
  if (qv && typeof qv === "object" && String(qv.note || "").trim()) return String(qv.note).trim();
  return "";
}

/** يقرأ بطاقات الموسوعة من مجلد موسوعة معيّن → Map(id → card) */
function loadTree(encDir) {
  const map = new Map();
  if (!fs.existsSync(encDir)) return map;
  for (const vol of fs.readdirSync(encDir).filter((d) => /^v\d+$/.test(d))) {
    const vdir = path.join(encDir, vol);
    for (const ch of fs.readdirSync(vdir).filter((d) => /^ch\d+$/.test(d))) {
      const f = path.join(vdir, ch, "cards.json");
      if (!fs.existsSync(f)) continue;
      let doc;
      try {
        doc = JSON.parse(fs.readFileSync(f, "utf8"));
      } catch {
        continue;
      }
      for (const c of doc.cards || []) map.set(String(c.unit_id), c);
    }
  }
  return map;
}

/** يحكم على ملف مراجعة مقابل الشجرة → {ok, bad[]} */
export function judge(reviewDoc, tree) {
  const bad = [];
  const items = reviewDoc.items || [];
  for (const it of items) {
    const src = tree.get(String(it.id));
    if (!src) {
      bad.push([it.id, "مش في الشجرة"]);
      continue;
    }
    const ev = evidenceOf(src);
    if (!ev) {
      bad.push([it.id, "البطاقة الأصلية بلا دليل (لا اقتباس ولا مراجعة بصرية)"]);
      continue;
    }
    if (!hasPage(src.source_ref)) {
      bad.push([it.id, "البطاقة الأصلية بلا مرجع صفحة"]);
      continue;
    }
    if (String(it.evidence || "").trim() !== ev) {
      bad.push([it.id, "الدليل في ملف المراجعة مش مطابق للأصل"]);
      continue;
    }
    if (String(it.source_ref || "").trim() !== String(src.source_ref || "").trim()) {
      bad.push([it.id, "المرجع مختلف عن الأصل"]);
    }
  }
  return { ok: bad.length === 0, bad };
}

function selftest() {
  const tmp = fs.mkdtempSync("/tmp/revgate-");
  const enc = path.join(tmp, "enc");
  fs.mkdirSync(path.join(enc, "v99/ch01"), { recursive: true });
  const cards = {
    volume: 99,
    chapter: 1,
    order: 1,
    count: 3,
    cards: [
      { unit_id: "V99.1.001", type: "concept", title: "سليمة", body: "متن.", quote: "نص مقتبس حرفي.", source_ref: "كود 9 · ص 12", verified_by: "x" },
      { unit_id: "V99.1.002", type: "concept", title: "بلا اقتباس", body: "متن.", source_ref: "كود 9 · ص 13", verified_by: "x" },
      { unit_id: "V99.1.003", type: "concept", title: "اقتباس مبدَّل", body: "متن.", quote: "نص مقتبس حرفي.", source_ref: "كود 9 · ص 14", verified_by: "x" },
    ],
  };
  fs.writeFileSync(path.join(enc, "v99/ch01/cards.json"), JSON.stringify(cards));
  const tree = loadTree(enc);
  const doc = {
    items: [
      { id: "V99.1.001", evidence: "نص مقتبس حرفي.", source_ref: "كود 9 · ص 12" },
      { id: "V99.1.002", evidence: "نص مختلق.", source_ref: "كود 9 · ص 13" },
      { id: "V99.1.003", evidence: "نص مقتبس حرفي مبدَّل", source_ref: "كود 9 · ص 14" },
    ],
  };
  const { bad } = judge(doc, tree);
  const flagged = new Set(bad.map((b) => b[0]));
  const pass = flagged.size === 2 && flagged.has("V99.1.002") && flagged.has("V99.1.003") && !flagged.has("V99.1.001");
  for (const [id, why] of bad) console.log(`✗ ${id} · ${why}`);
  console.log(pass ? "✓ السليمة عدّت · ✗ البلا اقتباس · ✗ الاقتباس المبدَّل" : "✗ الاختبار مقلوب");
  console.log(pass ? "RESULT: OK — البوابة بترفض بلا دليل وبترفض الدليل المبدَّل، وبتعدّي السليم" : "RESULT: FAIL — اختبار الفشل مقلوب");
  fs.rmSync(tmp, { recursive: true, force: true });
  return pass ? 0 : 1;
}

function main() {
  if (process.argv.includes("--selftest")) return selftest();
  if (!fs.existsSync(DATA)) {
    notMeasured("check-review-cards", "public/data/review-cards.json مش موجود — مفيش ملف مراجعة اتولّد", { count: 0 });
    return 0;
  }
  const doc = JSON.parse(fs.readFileSync(DATA, "utf8"));
  const items = doc.items || [];
  if (!items.length) {
    notMeasured("check-review-cards", "ملف المراجعة فاضي — صفر بطاقة مش دليل على إن كله سليم", { count: 0 });
    return 0;
  }
  const tree = loadTree(ENC);
  if (!tree.size) {
    notMeasured("check-review-cards", "الشجرة مش مقروءة — الحكم مش ممكن", { count: 0 });
    return 0;
  }
  const { ok, bad } = judge(doc, tree);
  for (const [id, why] of bad.slice(0, 20)) console.log(`✗ ${id} · ${why}`);
  if (!ok) {
    console.log(`RESULT: FAIL — ${bad.length} بطاقة مراجعة بلا أصل سليم (من ${items.length})`);
    return 1;
  }
  console.log(`RESULT: OK — ${items.length} بطاقة مراجعة، كل واحدة بأصلها ودليلها ومرجع صفحتها`);
  return 0;
}

process.exit(main());
