#!/usr/bin/env python3
"""apply-v10-batch.py — يحط دفعة المكتبة في أبواب v10 بالصفحة، ويسيب البوابات تحكم.

الاستخدام:
  python3 /downloads/apply-v10-batch.py /downloads/batch-XX.csv [--dry-run] [--repo PATH]

القواعد:
· الباب بيتحدد من رقم الصفحة في `source_ref` حسب حدود الفهرست (docs/v10-plan-328.csv
  هو خطة الـ٣٢٨، والحدود هنا هي نفسها اللي في manifest v10).
· `unit_id` بيتولد بترتيب التسليم جوّه الباب (V10.<ch>.<nnn>) — مش من ملف المكتبة.
· `type` عربي من المكتبة → نوع المنصة (مفهوم/عملية/تفصيل/جدول/مستنتج).
· `source_kind` من المكتبة → `quote_form` (short_item · long_sentence)،
  و`source_kind` نفسه بيفضل لنوع الإسناد (بوابة ١٣).
· `derived` = `type=derived` واقتباس فاضي، وأي `derived` باقتباس نص = البوابة ترفضه.
· بطاقة بنفس `card_id` موجودة = تخطّي (مش تكرار)، وبيتطبع العدد.
· الأعداد في ملف الباب وفي `manifest.json` بتتحدّث في نفس الخطوة.
"""
import argparse
import csv
import json
import os
import re
import sys

# حدود الأبواب من الفهرست (المكتبة، ١٠ ديسمبر ٢٠٢٦). آخر باب مفتوح لآخر الوثيقة.
CHAPTERS = [
    (1, 4, 54, "مصادر المياه العذبة للحصول علي مياه الشرب في القري و المناطق الصحراوية و المنعزلة"),
    (2, 55, 56, "إمداد القرى المتناثرة بمياه الشرب من محطة رئيسية (المحطة الأم)"),
    (3, 57, 61, "أزالة العسر المؤقت من المياه الجوفية"),
    (4, 62, 123, "أزالة العسر الدائم من المياه الجوفية"),
    (5, 124, 136, "محطات معالجة المياه الجوفية من العسر سابقة التصنيع"),
    (6, 137, 999, "تحلية المياه المالحة"),
]
TYPE_MAP = {"مفهوم": "concept", "عملية": "rule", "تفصيل": "example", "جدول": "concept", "مستنتج": "derived"}
QUOTE_FORMS = {"short_item", "long_sentence"}
AR = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")


def chapter_of(page):
    for n, lo, hi, _t in CHAPTERS:
        if lo <= page <= hi:
            return n
    return None


def page_of(ref):
    m = re.search(r"ص\s*([0-9\u0660-\u0669]+)", str(ref or ""))
    return int(m.group(1).translate(AR)) if m else None


def ar_ascii(s):
    return str(s or "").translate(AR)


def normalise_ref(ref, code):
    """يكمّل الوسم: «ص٦٢» → «كود 02 · ص 62».

    قرار المالك ١١ ديسمبر ٢٠٢٦: إكمال حقل ناقص من عمود `code` في نفس الصف،
    مش تعديل محتوى. أي شكل تاني بيتساب زي ما هو بعد توحيد الأرقام.
    """
    t = ar_ascii(str(ref or "")).strip()
    if re.fullmatch(r"ص\s*\d+", t):
        page = re.search(r"(\d+)", t).group(1)
    else:
        m = re.fullmatch(r"كود\s*(\d+)\s*·\s*ص\s*(\d+)", t)
        if not m:
            return t
        page = m.group(2)
    c = ar_ascii(code).strip()
    if not re.fullmatch(r"\d+", c or ""):
        return t
    return "كود %02d · ص %s" % (int(c), page)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv")
    ap.add_argument("--repo", default="/downloads/majra-platform")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    V = os.path.join(a.repo, "content/encyclopedia/v10")
    man_path = os.path.join(V, "manifest.json")
    if not os.path.exists(man_path):
        sys.exit("مفيش content/encyclopedia/v10/manifest.json — بنية المجلد مش في الشجرة")
    man = json.load(open(man_path, encoding="utf-8"))

    rows = list(csv.DictReader(open(a.csv, encoding="utf-8-sig")))
    if not rows:
        sys.exit("الملف فاضي")

    # البطاقات الموجودة بالفعل — للحماية من التكرار
    have = {}
    for n, _lo, _hi, _t in CHAPTERS:
        p = os.path.join(V, "ch%02d/cards.json" % n)
        if not os.path.exists(p):
            continue
        d = json.load(open(p, encoding="utf-8"))
        for c in d.get("cards") or []:
            have[str(c.get("ref") or "")] = (n, c.get("unit_id"))

    added, skipped, problems = [], [], []
    per_ch = {}
    for r in rows:
        cid = str(r.get("card_id") or "").strip()
        ref = str(r.get("source_ref") or "").strip()
        page = page_of(ref)
        if not cid:
            problems.append("صف بلا card_id")
            continue
        if cid in have:
            skipped.append((cid, have[cid][1]))
            continue
        if page is None:
            problems.append("%s: مفيش صفحة في source_ref «%s»" % (cid, ref))
            continue
        ch = chapter_of(page)
        if ch is None:
            problems.append("%s: صفحة %d بره حدود الأبواب" % (cid, page))
            continue
        t_raw = str(r.get("type") or "").strip()
        kind = str(r.get("source_kind") or "").strip()
        quote = str(r.get("quote") or "").strip()
        # قرار المالك ١١ ديسمبر ٢٠٢٦: `source_kind` هو مصدر الحقيقة للنوع.
        # derived = اقتباس فاضي وbody من صياغتنا. عمود `type` العربي مش مرجع للنوع.
        if kind == "derived":
            ctype = "derived"
        elif quote:
            ctype = TYPE_MAP.get(t_raw, "concept")
        else:
            problems.append("%s: اقتباس فاضي وsource_kind «%s» — مش derived" % (cid, kind or "فاضي"))
            continue
        if ctype == "derived" and quote:
            problems.append("%s: derived باقتباس فيه نص — البوابة بترفضه" % cid)
            continue
        per_ch.setdefault(ch, []).append({
            "ref": cid,
            "type": ctype,
            "title": str(r.get("title") or "").strip(),
            "body": str(r.get("body") or "").strip(),
            "source_ref": normalise_ref(ref, str(r.get("code") or "").strip()),
            "quote": quote,
            "quote_form": kind if kind in QUOTE_FORMS else "",
        })

    for ch in sorted(per_ch):
        path = os.path.join(V, "ch%02d/cards.json" % ch)
        d = json.load(open(path, encoding="utf-8"))
        cards = d.get("cards") or []
        nxt = 1 + max([int(str(c["unit_id"]).split(".")[-1]) for c in cards if str(c.get("unit_id", "")).count(".") == 2] or [0])
        for c in per_ch[ch]:
            c = dict(c)
            c["unit_id"] = "V10.%d.%03d" % (ch, nxt)
            nxt += 1
            if not c["quote_form"]:
                c.pop("quote_form")
            cards.append({k: c[k] for k in ("unit_id", "ref", "type", "title", "body", "source_ref", "quote", "quote_form") if k in c})
            added.append((ch, c["unit_id"], c["ref"], c["type"], len(c["quote"].split())))
        d["cards"] = cards
        d["count"] = len(cards)
        if not a.dry_run:
            json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    total = sum(len(v) for v in per_ch.values())
    if not a.dry_run:
        for e in man.get("chapters") or []:
            p = os.path.join(V, e["file"])
            e["count"] = len(json.load(open(p, encoding="utf-8")).get("cards") or [])
        man["card_count"] = sum(e["count"] for e in man.get("chapters") or [])
        json.dump(man, open(man_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    print("صفوف: %d · داخل: %d · متخطّى (موجود قبل كده): %d · مشاكل: %d%s"
          % (len(rows), total, len(skipped), len(problems), " [DRY-RUN]" if a.dry_run else ""))
    for ch in sorted(per_ch):
        print("  باب %d: %d بطاقة" % (ch, len(per_ch[ch])))
    for ch, uid, ref, t, w in added[:40]:
        print("   + %s · %s · %s · %s · %d كلمة" % (uid, ref, t, "ch%02d" % ch, w))
    if skipped:
        print("  متخطّى: " + " · ".join("%s(%s)" % (c, u) for c, u in skipped[:10]))
    for p in problems:
        print("  ✗ " + p)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
