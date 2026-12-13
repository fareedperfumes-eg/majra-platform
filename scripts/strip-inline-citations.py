#!/usr/bin/env python3
"""ينضّف الاستشهادات اللي جوّه نص الاقتباس (دين docs/quote-inline-citation-baseline.txt).

القاعدة التحريرية: الاقتباس = نص المصدر بالحرف. الاستشهاد (ص30) أو (p.112) أو
(كود 59، ص5) مرجع، مش جزء من النص، ومكانه source_ref مش جوّه الاقتباس.

أمان:
- بيشيل بس الاستشهاد اللي في آخر الاقتباس. استشهاد في النص معناه إن الاقتباس
  بيقفز على كلام؛ شيله كان هيخفي القفزة (نفس عيب «القفزة الصامتة»). دول
  بيروحوا طابور مراجعة يدوية.
- لو الاقتباس بقى فاضي أو أقصر من 40 محرف بعد التنضيف → مراجعة يدوية، مش حذف.
- --dry-run (الافتراضي): يطبع قبل/بعد ومش بيكتب حاجة. --apply بيكتب.
"""
import json, re, glob, os, sys, argparse

INLINE_CITATION = re.compile(r"\((?=[^()]*?(?:\bp\.\s*\d+|ص\s*\d+))[^()]*\)")
QUOTE_KEYS = ("quote", "verify_quote") + tuple(f"quote{i}" for i in range(2, 9))
MIN_LEN = 40
DANGLING = re.compile(r"(?:^|\s)(?:و|من|في|على|عن|إلى|أن|إن|التي|الذي|with|and|of|the|to|in|for|that|is|are)\s*$", re.I)

def strip_one(text):
    """يرجّع (نص_جديد, حالة) — الحالة: ok / mid / too_short / dangling."""
    m = INLINE_CITATION.search(text)
    if not m:
        return text, "clean"
    if text[m.end():].strip():
        return text, "mid"
    new = (text[:m.start()] + text[m.end():]).strip()
    new = re.sub(r"\s{2,}", " ", new)
    # الحارس: شيل استشهاد مايقصّش الاقتباس. بطاقات الجداول قصيرة بطبعها،
    # فالعتبة على النسبة مش على الطول وحده: نقص أكبر من ٤٠٪ = مراجعة يدوية.
    if len(new) < MIN_LEN and len(new) < 0.6 * len(text):
        return new, "too_short"
    if DANGLING.search(new):
        return new, "dangling"
    return new, "ok"

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", default=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--sample", type=int, default=0, help="يطبع أول N قبل/بعد بس")
    ap.add_argument("--report", default=None)
    ap.add_argument("--allow", default=None, help="ملف مراجعة يدوية: uid في كل سطر (المرفوض آليًا والمقبول بالعين)")
    a = ap.parse_args()
    root = a.root
    allow = set()
    if a.allow and os.path.exists(a.allow):
        for line in open(a.allow, encoding="utf-8"):
            line = line.split("#")[0].strip()
            if line:
                allow.add(line)
    counts = {"ok": 0, "mid": 0, "too_short": 0, "dangling": 0}
    rows = []
    for f in sorted(glob.glob(os.path.join(root, "content/encyclopedia/v*/*/cards.json"))):
        raw = open(f, encoding="utf-8").read()
        data = json.loads(raw)
        edits = []
        for c in data["cards"]:
            for k in QUOTE_KEYS:
                v = c.get(k)
                if not isinstance(v, str) or not v or not INLINE_CITATION.search(v):
                    continue
                new, state = strip_one(v)
                counts[state] = counts.get(state, 0) + 1
                uid = c.get("unit_id") or c.get("id")
                if state in ("too_short", "mid", "dangling") and uid in allow:
                    state = state + "+مراجعة"
                rows.append({"unit_id": uid, "key": k, "state": state,
                             "file": os.path.relpath(f, root), "before": v, "after": new})
                if state in ("ok", "too_short+مراجعة", "mid+مراجعة", "dangling+مراجعة"):
                    edits.append((v, new))
        if not edits:
            continue
        # تعديل نصي: بيحافظ على تنسيق الملف الأصلي بالحرف (مسافة بادئة، ترتيب، أسطر)
        # JSON round-trip كان بيعيد كتابة الملف كله ويدفن التغيير في ٧ آلاف سطر فرق.
        applied = 0
        for old, new in edits:
            o = json.dumps(old, ensure_ascii=False)[1:-1]
            n = json.dumps(new, ensure_ascii=False)[1:-1]
            cnt = raw.count(o)
            if cnt == 1:
                raw = raw.replace(o, n, 1)
                applied += 1
            elif cnt == 0:
                print(f"تحذير: النص مش موجود في {os.path.relpath(f, root)} — {old[:50]}")
            else:
                # نص مكرر في نفس الملف: replace(count=1) بياخد الأول، يعني ممكن يعدّل
                # بطاقة غير اللي في دماغنا. التعديل بيروح مراجعة يدوية.
                print(f"تحذير: النص مكرر {cnt} مرات في {os.path.relpath(f, root)} — مراجعة يدوية: {old[:60]}")
        if applied != len(edits):
            print(f"تحذير: {os.path.relpath(f, root)} — اتطبّق {applied} من {len(edits)}، الملف مش هيتكتب")
            continue
        if a.apply:
            open(f, "w", encoding="utf-8").write(raw)
    print(f"اقتباسات فيها استشهاد: {len(rows)}")
    for s in ("ok", "mid", "too_short", "dangling"):
        print(f"  {s}: {counts.get(s,0)}")
    if a.report:
        json.dump(rows, open(a.report, "w"), ensure_ascii=False, indent=1)
    if a.sample:
        for r in [x for x in rows if x["state"] == "ok"][:a.sample]:
            print(f"\n--- {r['unit_id']} · {r['key']} · {r['file']}")
            print("BEFORE:", r["before"])
            print("AFTER :", r["after"])
    print("\n" + ("APPLIED" if a.apply else "DRY RUN — مفيش كتابة"))

if __name__ == "__main__":
    main()
