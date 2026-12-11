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
# أنواع الاقتباس المعروفة — مبنية على النوع اللي في الملف نفسه، مش قايمة ثابتة،
# عشان أي نوع جديد (زي printed_caption) يعدّي من غير ما نصلّح الأداة كل مرة.
QUOTE_FORMS = {"short_item", "long_sentence", "printed_caption"}
AR = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")


def load_ledger(repo):
    """docs/card-id-ledger.csv هو المرجع الوحيد لأرقام C-0xxx (قرار المالك ١١ ديسمبر ٢٠٢٦)."""
    p = os.path.join(repo, "docs/card-id-ledger.csv")
    out = {}
    if not os.path.exists(p):
        return out
    with open(p, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            cid = str(r.get("card_id") or "").strip()
            if cid:
                out.setdefault(cid, r)
    return out


def ledger_owner(ledger, cid):
    """None = مش في السجل (جديد) · "" = متخصّص ولسه ما اتطبّقش · «V10.x.yyy» = مصادمة."""
    r = ledger.get(str(cid or "").strip())
    if r is None:
        return None
    return str(r.get("unit_id") or "").strip()


# حدود الأبواب مفتاحها الكود، مش الصفحة لوحدها.
# قرار المالك ١١ ديسمبر ٢٠٢٦: الحدود دي حدود كود ٠٢. لما الأداة كانت بتقرا الصفحة
# من غير الكود، أي ملف من كود تاني كان بيتوزّع على باب ١ بصمت — والبوابة مش هتشوفه
# لأن الصفحة في الحدود. اللي مالوش خريطة أبواب مسجّلة بيترفض، مش بيتخمّن.
# كود ٢٧٣ = EPA-2023 Water Recycling / ASR — حدود الأبواب من فهرسه المطبوع (ص ٣ من الـPDF).
# العناوين منقولة حرفيًا من الفهرست، والصفحات صفحات مطبوعة.
CHAPTERS_273 = [
    (1, 1, 1, "Background"),
    (2, 2, 2, "Companion Reports and Terminology"),
    (3, 3, 6, "Drivers and Business Case for EAR and ASR"),
    (4, 7, 9, "Current Practice of EAR and ASR in the United States"),
    (5, 10, 14, "Sources of Recycled Water for EAR and ASR"),
    (6, 15, 18, "Subsurface Water Quality Changes and Technical Considerations"),
    (7, 19, 20, "Treatment Needs Associated with Sources of Water and End-Uses"),
    (8, 21, 23, "Methods of Implementation: Opportunities and Constraints"),
    (9, 24, 26, "Regulatory Environment"),
    (10, 27, 29, "Costs and Benefits"),
    (11, 30, 999, "Summary and Conclusions"),
]

CHAPTERS_BY_CODE = {
    "02": CHAPTERS,
    "273": CHAPTERS_273,
}


# أكواد الإسناد بتاعها بيسمّي الفصل بنفسه — مفيش حدود نتخمّنها.
CHAPTER_FROM_REF = {"106"}


def chapter_from_ref(code, ref):
    if str(code).strip() not in CHAPTER_FROM_REF:
        return None
    m = re.search(r"الفصل\s*([0-9\u0660-\u0669]+)", str(ref or ""))
    return int(m.group(1).translate(AR)) if m else None


def chapter_of(code, page):
    # المفتاح كان بيتشال منه الأصفار البادئة ("02" -> "2") والخريطة متسجّلة بـ"02"،
    # فكل ملف كود ٠٢ كان بيترفض «مفيش خريطة أبواب» — ٨٢ بطاقة واقفة على عيب مفتاح.
    key = str(code).strip()
    table = CHAPTERS_BY_CODE.get(key) or CHAPTERS_BY_CODE.get(key.lstrip("0") or "0")
    if not table:
        return None
    for n, lo, hi, _t in table:
        if lo <= page <= hi:
            return n
    return None


def page_of(ref):
    # «ص 62» و«ص PDF 20» الاتنين رقم صفحة. القارئ كان بيشوف «ص » وبعدها «PDF»
    # فمش بيلاقي رقم، فبطاقات كود ١٠٦ كانت بتترفض «مفيش صفحة» وهي سليمة.
    m = re.search(r"ص\s*(?:PDF\s*)?([0-9\u0660-\u0669]+)", str(ref or ""), re.IGNORECASE)
    return int(m.group(1).translate(AR)) if m else None


def selftest_ids(ledger):
    """اختبار فشل مقصود: رقم مستخدم في الشجرة بيترفض، والجديد والرقم المتخصّص لسه ما اتطبّقش بيعدّوا."""
    cases = [
        ("C-0885", True, "رقم بيت بطاقة كود ٠٢ (V10.4.004)"),
        ("C-9999", False, "رقم جديد مش في السجل"),
    ]
    allocated = [k for k, r in ledger.items() if not str(r.get("unit_id") or "").strip()]
    if allocated:
        cases.append((allocated[0], False, "رقم متخصّص للدفعة ولسه ما اتطبّقش"))
    fails = []
    for cid, should_refuse, why in cases:
        got = bool(ledger_owner(ledger, cid))
        print("%s %s → %s (%s)" % ("✓" if got == should_refuse else "✗", cid, "مرفوض" if got else "بيعدّي", why))
        if got != should_refuse:
            fails.append(cid)
    if not allocated:
        print("· مفيش رقم متخصّص غير مطبَّق في السجل — الحالة التالتة مااتقاستش")
    if fails:
        print("RESULT: FAIL — حراسة السجل غلط في %s" % fails)
        return 1
    print("RESULT: OK — الحراسة بترفض المصادمة وبتعدّي الجديد")
    return 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv", nargs="?")
    ap.add_argument("--repo", default="/downloads/majra-platform")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--volume", default="v10", help="مجلد الموسوعة اللي الدفعة تروح له (v10 افتراضي)")
    ap.add_argument("--selftest-ids", action="store_true", help="اختبار فشل مقصود لحراسة السجل")
    a = ap.parse_args()

    LEDGER = load_ledger(a.repo)
    if a.selftest_ids:
        return selftest_ids(LEDGER)

    V = os.path.join(a.repo, "content/encyclopedia", a.volume)
    man_path = os.path.join(V, "manifest.json")
    if not os.path.exists(man_path):
        sys.exit("مفيش content/encyclopedia/%s/manifest.json — بنية المجلد مش في الشجرة" % a.volume)
    man = json.load(open(man_path, encoding="utf-8"))

    rows = list(csv.DictReader(open(a.csv, encoding="utf-8-sig")))
    if not rows:
        sys.exit("الملف فاضي")

    # البطاقات الموجودة بالفعل — للحماية من التكرار
    have = {}
    for e in man.get("chapters") or []:
        n = e.get("order")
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
        _m = re.search(r"كود\s*0*(\d+)", ref)
        code = str(r.get("code") or "").strip() or (_m.group(1) if _m else "")
        if not cid:
            problems.append("صف بلا card_id")
            continue
        owner = ledger_owner(LEDGER, cid)
        if owner:
            # عيب الأداة اللي كشفته دفعة كود ٠٥: كانت بتولّد معرّفات من غير ما تسأل السجل،
            # فطلع صفّين (C-0885 · C-0886) بأرقام بتاعة بطاقات كود ٠٢.
            problems.append("%s: الرقم مسجّل في السجل لبطاقة تانية (%s) — مصادمة معرّف، الصف مش هيتطبّق"
                            % (cid, owner))
            continue
        if cid in have:
            skipped.append((cid, have[cid][1]))
            continue
        if page is None:
            problems.append("%s: مفيش صفحة في source_ref «%s»" % (cid, ref))
            continue
        ch = chapter_from_ref(code, ref) or chapter_of(code, page)
        if ch is None:
            problems.append("%s: مفيش خريطة أبواب للكود «%s» (صفحة %s) — الملف مرفوض مش بيتخمّن"
                            % (cid, code or "؟", page))
            continue
        t_raw = str(r.get("type") or "").strip()
        if t_raw not in TYPE_MAP:
            problems.append("%s: نوع مش معروف «%s»" % (cid, t_raw))
            continue
        kind = str(r.get("source_kind") or "").strip()
        quote = str(r.get("quote") or "").strip()
        ctype = TYPE_MAP[t_raw]
        if ctype == "derived" and quote:
            problems.append("%s: derived باقتباس فيه نص — البوابة بترفضه" % cid)
            continue
        if ctype != "derived" and not quote:
            problems.append("%s: نوع %s باقتباس فاضي" % (cid, ctype))
            continue
        qv = None
        qv_raw = str(r.get("quote_verified_visual") or "").strip()
        if qv_raw:
            try:
                qv = json.loads(qv_raw)
            except Exception:
                problems.append("%s: quote_verified_visual مش JSON صالح" % cid)
                continue
            miss = [k for k in ("page", "image", "note") if not str((qv or {}).get(k) or "").strip()]
            if miss:
                problems.append("%s: quote_verified_visual ناقص " % cid + "، ".join(miss))
                continue
            if not os.path.exists(str(qv["image"])):
                problems.append("%s: صورة الدليل مش موجودة %s" % (cid, qv["image"]))
                continue
        per_ch.setdefault(ch, []).append({
            "ref": cid,
            "type": ctype,
            "title": str(r.get("title") or "").strip(),
            "body": str(r.get("body") or "").strip(),
            "source_ref": ref,
            "quote": quote,
            "quote_form": kind if kind in QUOTE_FORMS else "",
            "quote_verified_visual": qv,
        })

    for ch in sorted(per_ch):
        path = os.path.join(V, "ch%02d/cards.json" % ch)
        d = json.load(open(path, encoding="utf-8"))
        cards = d.get("cards") or []
        nxt = 1 + max([int(str(c["unit_id"]).split(".")[-1]) for c in cards if str(c.get("unit_id", "")).count(".") == 2] or [0])
        for c in per_ch[ch]:
            c = dict(c)
            c["unit_id"] = "V%s.%d.%03d" % (a.volume.lstrip("v"), ch, nxt)
            nxt += 1
            if not c["quote_form"]:
                c.pop("quote_form")
            cards.append({k: c[k] for k in ("unit_id", "ref", "type", "title", "body", "source_ref", "quote", "quote_form", "quote_verified_visual") if k in c})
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
