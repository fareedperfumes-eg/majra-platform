#!/usr/bin/env python3
"""بوابة صفحة المعادلة: البطاقة اللي بتقتبس معادلة لازم تكون صفحتها فيها علامة معادلة مرقّمة.

القاعدة: بطاقة فيها «=» أو «√» ⇒ الصفحة اللي بيشاور عليها رقمها لازم تحتوي على علامة
معادلة مرقّمة — (3.5) · (6.45) · (5-25) · (A.1) · (3). مفيش علامة ⇒ fail.

الاستخدام:
  python3 scripts/check-equation-pages.py            # كل الموسوعة
  python3 scripts/check-equation-pages.py v9/ch09    # فصل واحد

يقرأ: docs/equation-pages.csv (فهرس مولّد) · docs/page-offsets.csv (إزاحات متحققة)
      docs/page-offsets-auto.csv (إزاحات مشتقة، تُستخدم لو مفيش متحققة)
يكتب: reports/equation-page-gate.csv — كل بطاقة بحالتها، والـunresolved بالسبب
الخروج: غير صفر لما فيه fail. البوابة اللي مش بتفشل مش بوابة.
"""
import csv
import glob
import json
import os
import re
import sys

ROOT = os.getcwd()
EQ_BODY = re.compile(r"[=\u221a]")
CODE = re.compile(r"\u0643\u0648\u062f\s*(\d+)")
PAGE = re.compile(r"^(\d{1,2}|(?:I{1,3}|IV|V)\.\d+|[A-Z])[.\-](\d{1,3})$")
# صفحة مركّبة: «630-4.25» = مفتاح الوثيقة «630-4» + الصفحة 25 جوّاه.
COMPOSITE_PAGE = re.compile(r"^(\d+-\d+)\.(\d+)$")


def load_cards(target):
    if target:
        paths = [os.path.join(ROOT, "content/encyclopedia", target, "cards.json")]
    else:
        paths = sorted(glob.glob(os.path.join(ROOT, "content/encyclopedia/v*/**/cards.json"), recursive=True))
    out = []
    for p in paths:
        if not os.path.exists(p):
            continue
        for c in json.load(open(p, encoding="utf-8")).get("cards", []):
            c["_path"] = os.path.relpath(p, ROOT)
            out.append(c)
    return out


def page_token(source_ref):
    for seg in re.split("\u00b7", source_ref or ""):
        seg = seg.strip()
        if seg.startswith("\u0635"):
            return re.sub(r"\(.*", "", seg[1:]).strip()
    return None


def load_index():
    idx = {}
    path = os.path.join(ROOT, "docs/equation-pages.csv")
    if not os.path.exists(path):
        return idx
    with open(path, encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            idx[(r["code"], int(r["pdf_page"]))] = (r["has_text"] == "1", r["marker"])
    return idx


def load_offsets():
    verified, auto = {}, {}
    path = os.path.join(ROOT, "docs/page-offsets.csv")
    if os.path.exists(path):
        with open(path, encoding="utf-8-sig", newline="") as f:
            for r in csv.DictReader(f):
                if (r.get("status") or "").strip() != "\u0645\u062a\u062d\u0642\u0642":
                    continue
                m = re.search(r"([+-]?\d+)$", (r.get("offset") or "").strip())
                ch = (r.get("chapter") or "").strip()
                if m and ch:
                    verified[(r["code"].strip(), ch)] = int(m.group(1))
    path = os.path.join(ROOT, "docs/page-offsets-auto.csv")
    if os.path.exists(path):
        with open(path, encoding="utf-8", newline="") as f:
            for r in csv.DictReader(f):
                auto[(r["code"].strip(), r["chapter"].strip())] = int(r["offset"])
    return verified, auto


def main():
    target = sys.argv[1] if len(sys.argv) > 1 else ""
    cards = load_cards(target)
    idx = load_index()
    verified, auto = load_offsets()

    rows = []
    tally = {"pass": 0, "fail": 0, "unresolved": 0}
    reasons = {}
    eq_cards = 0
    for c in cards:
        ref = c.get("source_ref") or ""
        if not EQ_BODY.search(c.get("body") or ""):
            continue
        m = CODE.search(ref)
        if not m:
            continue
        eq_cards += 1
        code = m.group(1)
        tok = page_token(ref)
        pm = PAGE.match(tok or "")
        cm = None if pm else COMPOSITE_PAGE.match(tok or "")
        if pm:
            ch, printed = pm.group(1), int(pm.group(2))
        elif cm:
            ch, printed = cm.group(1), int(cm.group(2))
        else:
            tally["unresolved"] += 1
            reasons["page_shape_not_parsed"] = reasons.get("page_shape_not_parsed", 0) + 1
            rows.append([c.get("unit_id"), code, tok or "", "", "", "unresolved", "page_shape_not_parsed"])
            continue
        if (code, ch) in verified:
            off, how = verified[(code, ch)], "verified"
        elif (code, ch) in auto:
            off, how = auto[(code, ch)], "auto"
        else:
            tally["unresolved"] += 1
            reasons["no_offset"] = reasons.get("no_offset", 0) + 1
            rows.append([c.get("unit_id"), code, tok, "", "", "unresolved", "no_offset"])
            continue
        pdf_page = off + printed
        entry = idx.get((code, pdf_page))
        if entry is None or not entry[0]:
            tally["unresolved"] += 1
            reasons["no_text_layer"] = reasons.get("no_text_layer", 0) + 1
            rows.append([c.get("unit_id"), code, tok, pdf_page, how, "unresolved", "no_text_layer"])
            continue
        marker = entry[1]
        if marker:
            tally["pass"] += 1
            rows.append([c.get("unit_id"), code, tok, pdf_page, how, "pass", f"marker:{marker}"])
        else:
            tally["fail"] += 1
            rows.append([c.get("unit_id"), code, tok, pdf_page, how, "fail", "no_equation_marker_on_page"])

    checkable = tally["pass"] + tally["fail"]
    pct = (100.0 * checkable / eq_cards) if eq_cards else 0.0
    print(f"المقام: {eq_cards} بطاقة بتقتبس معادلة" + (f" في {target}" if target else " في الموسوعة كلها"))
    print(f"  قابلة للفحص: {checkable} ({pct:.0f}%) · عدّت: {tally['pass']} · فشلت: {tally['fail']}")
    print(f"  unresolved: {tally['unresolved']}" + (" — " + " · ".join(f"{k}={v}" for k, v in sorted(reasons.items())) if reasons else ""))
    if tally["fail"]:
        print("  الفاشلة: " + " · ".join(r[0] for r in rows if r[5] == "fail"))

    os.makedirs(os.path.join(ROOT, "reports"), exist_ok=True)
    out = os.path.join(ROOT, "reports/equation-page-gate.csv")
    with open(out, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["card_id", "code", "page_claimed", "pdf_page", "offset_source", "result", "reason"])
        w.writerows(rows)
    print(f"  المخرج: {os.path.relpath(out, ROOT)} ({len(rows)} صف)")
    # خط الأساس: المعروف بعدده بيتطبع كل بناء، والزيادة بس هي اللي بتفشل.
    base = {}
    try:
        with open(os.path.join(ROOT, "docs/gate-status.json"), encoding="utf-8") as f:
            base = (json.load(f).get("baselines") or {}).get("check-equation-pages") or {}
    except Exception:
        base = {}
    b_fail = base.get("fail")
    b_unres = base.get("unresolved")
    new_fail = tally["fail"] if b_fail is None else max(0, tally["fail"] - b_fail)
    new_unres = tally["unresolved"] if b_unres is None else max(0, tally["unresolved"] - b_unres)
    print(f"  فشلت: {tally['fail']} (خط الأساس {b_fail if b_fail is not None else 'غير معروف'} · جديد {new_fail})"
          f" · unresolved: {tally['unresolved']} (خط الأساس {b_unres if b_unres is not None else 'غير معروف'} · جديد {new_unres})")
    print("RESULT: " + ("FAIL" if (new_fail or new_unres) else "OK — مفيش زيادة على خط الأساس"))
    return 1 if (new_fail or new_unres) else 0


if __name__ == "__main__":
    sys.exit(main())
