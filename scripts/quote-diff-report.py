#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/quote-diff-report.py — فرق الاقتباس المنشور عن صفحته، مصنّف.

الملف اللي كان مرجع العيب (د) — `docs/c-diff-platform-vs-me.csv` — مش موجود في الشجرة
(كان مرفق محادثة). التقرير ده بيتولّد من اللي عندنا بدلًا منه، وبنفس الاسم:
لكل اقتباس بنقدر نقيسه على صفحته (نفس آلة `check-quote-verbatim.py`)، لو مش مطابق
حرفيًا بيتكتب صف، ومعاه **تصنيف الفرق** — مش بس «مش مطابق».

التصنيفات:
  not_on_page    الاقتباس مش موجود على الصفحة (head_missing / tail_missing)
  number_order   نفس الأرقام بترتيب مختلف («6-8» مقابل «8-6»)
  period_added   نقطة في آخر الاقتباس مش موجودة على الصفحة
  glued          كلمة في الاقتباس = كلمتين ملزوقين على الصفحة (أو العكس) — مسافة ناقصة
  multi_sentence معلّم long_sentence وفيه أكتر من جملة
  letter_diff    فرق حرف واحد في كلمة (تقرير، مش حكم)

المرجع: الصفحة المطبوعة. الطبقة المفكوكة مساعد، واللي بيتقاس عليها بيتعلّم عليه.
"""
import csv
import glob
import importlib.util
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "docs/c-diff-platform-vs-me.csv")

spec = importlib.util.spec_from_file_location("qv", os.path.join(ROOT, "scripts/check-quote-verbatim.py"))
qv = importlib.util.module_from_spec(spec)
sys.argv = ["check-quote-verbatim.py"]
spec.loader.exec_module(qv)
qv.REF_TEXT.update(qv.load_reference_text())


def glued_pairs(q, page):
    """كلمة في الاقتباس = كلمتين متجاورين على الصفحة (مسافة ناقصة في الطبقة أو في الاقتباس)."""
    qw = [w for w in qv.norm(q).split() if len(w) >= 6]
    pw = qv.norm(page).split()
    if not qw or not pw:
        return []
    pairs = {pw[i] + pw[i + 1] for i in range(len(pw) - 1)}
    return [w for w in qw if w in pairs][:3]


def word_mismatches(q, page):
    """كلمات الاقتباس اللي مش على الصفحة بعد تطبيع `norm`، بسماحية حرف واحد لكل كلمة.

    ده مش تساهل في الحكم: التطبيع بيغطي (أ/إ/آ→ا · ة→ه · ى→ي · التشكيل · الأقواس · الأرقام)،
    والسماحية دي بتغطي غلطة OCR واحدة في الكلمة (الريفيه/الريقيه). اللي بيفضل بعدها
    مش تطبيع — ده اقتباس مختلف أو صفحة غلط، وبيطلع في قايمة «غير محسوم».
    """
    qw = qv.norm(q).split()
    pw = set(qv.norm(page).split())
    if not qw:
        return []
    bad = []
    for w in qw:
        if w in pw or len(w) < 4:
            continue
        if any(qv._one_edit(w, c) for c in pw if abs(len(c) - len(w)) <= 1):
            continue
        bad.append(w)
    return bad


def order_check(q, page, window=6):
    """كلمات الاقتباس **بالترتيب** على الصفحة، بسماحية كلمة زيادة/ناقصة بين كل كلمتين.

    ده اللي بيفرّق «ضجيج طبقة» عن «اقتباس اتعاد صياغته»: الضجيج بيحطّ كلمة أو رقم
    بين كلمتين (فالترتيب بيتحقق لو سِبنا نافذة)، وإعادة الصياغة بتقلب الترتيب أو
    بتستبدل كلمات — والاتنين مش حاجة واحدة.
    """
    qw = [w for w in qv.norm(q).split() if w]
    pw = qv.norm(page).split()
    if not qw or not pw:
        return 0.0, qw
    def walk(start):
        cur, matched, missing = start, 0, []
        for w in qw:
            hit = -1
            for k in range(cur, min(len(pw), cur + window)):
                if pw[k] == w or (len(w) >= 4 and abs(len(pw[k]) - len(w)) <= 1 and qv._one_edit(w, pw[k])):
                    hit = k
                    break
            if hit >= 0:
                matched += 1
                cur = hit + 1
            else:
                missing.append(w)
        return matched / float(len(qw)), missing

    # الكلمة الأولى بتتكرر على الصفحة في جمل تانية — لازم نجرّب كل مواضعها وناخد أفضل ترتيب،
    # وإلا أول «تصلح» في الصفحة بتقفل الطريق على الجملة الصح وتطلع «ترتيب مكسور» غلط.
    starts = [i for i, t in enumerate(pw) if t == qw[0]]
    if not starts:
        starts = [0]
    best = (0.0, qw)
    for st in starts:
        r, miss = walk(st)
        if r > best[0]:
            best = (r, miss)
    return best


def classify(c, q, page, state):
    classes = []
    if state in ("head_missing", "tail_missing"):
        classes.append("not_on_page")
    try:
        if not qv.number_order_ok(q, page):
            classes.append("number_order")
    except Exception:
        pass
    try:
        if qv.added_period(q, page):
            classes.append("period_added")
    except Exception:
        pass
    if glued_pairs(q, page):
        classes.append("glued")
    if (c.get("quote_form") == "long_sentence") and not qv.is_single_sentence(q, page):
        classes.append("multi_sentence")
    if not classes:
        try:
            if qv.letter_diff_hits(q, page):
                classes.append("letter_diff")
        except Exception:
            pass
    return classes


def main():
    rows = []
    seen = 0
    for f in sorted(glob.glob(os.path.join(ROOT, "content/encyclopedia/*/*/cards.json"))):
        doc = json.load(open(f, encoding="utf-8"))
        vol = doc.get("volume") or f.split(os.sep)[-3]
        ch = doc.get("chapter") or f.split(os.sep)[-2]
        for c in doc.get("cards") or []:
            code = qv.code_of(c)
            pg = qv.printed_page(c)
            if not code or not pg:
                continue
            page = qv.ref_page(code, pg[0])
            if not page:
                continue
            pnorm = qv.norm(page)
            for key, val in qv.quote_fields(c):
                q = str(val or "").strip()
                if not q:
                    continue
                seen += 1
                state, detail = qv.compare(q, pnorm, page)
                if state in ("ok",):
                    continue
                classes = classify(c, q, page, state)
                nwords = len(q.split())
                # الحالة: مطابق-بعد-تطبيع (OCR) · قصير (< ٨ كلمات) · غير محسوم (الباقي)
                bad_words = word_mismatches(q, page)
                if nwords < 8:
                    status = "قصير"
                elif len(bad_words) <= 2 and not ("not_on_page" in classes and not bad_words):
                    status = "مطابق بعد تطبيع"
                elif not bad_words:
                    ratio, missing = order_check(q, page)
                    if ratio >= 0.9:
                        status = "ضجيج — الترتيب متحقق"
                    else:
                        status = "ترتيب مكسور — إعادة صياغة"
                elif all(re.match(r"^[A-Za-z0-9.\-]+$", w) for w in bad_words):
                    # اللي ناقص لاتيني بس، والعربي متطابق بالترتيب: الطبقة بتكتب اللاتيني
                    # بحروف مقلوبة («Sodrening Acridlo» مقابل «Actiflo Softening»).
                    # ده عيب طبقة مش اقتباس — والحكم بيتقرا من الصورة.
                    status = "مطابق بعد تطبيع — اللاتيني في الطبقة مشوّه"
                else:
                    status = "غير محسوم — كلمات ناقصة"
                if not classes:
                    if status == "مطابق بعد تطبيع":
                        continue
                    classes = ["word_diff"]
                rows.append({
                    "status": status,
                    "bad_words": " · ".join(bad_words[:4]),
                    "card_id": c.get("unit_id"),
                    "ref": c.get("ref"),
                    "volume_chapter": "%s/%s" % (vol, ch),
                    "field": key,
                    "code": code,
                    "page": pg[0],
                    "layer": qv.code_kind(code),
                    "state": state,
                    "class": "+".join(classes),
                    "words": len(q.split()),
                    "quote": q,
                    "detail": (detail or "")[:120],
                })
    with open(OUT, "w", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()) if rows else
                           ["status", "card_id", "ref", "volume_chapter", "field", "code", "page",
                            "layer", "state", "class", "words", "bad_words", "quote", "detail"])
        w.writeheader()
        w.writerows(rows)
    from collections import Counter
    print("اقتباسات اتقاست: %d · صفوف الفرق: %d" % (seen, len(rows)))
    print("بالتصنيف:", dict(Counter(r["class"] for r in rows).most_common()))
    print("بالطبقة:", dict(Counter(r["layer"] for r in rows).most_common()))
    print("OUT: docs/c-diff-platform-vs-me.csv")


if __name__ == "__main__":
    main()
