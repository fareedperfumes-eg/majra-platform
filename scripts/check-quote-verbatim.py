#!/usr/bin/env python3
"""scripts/check-quote-verbatim.py — الاقتباس لازم يكون موجود حرفيًا في الصفحة المستشهد بها.

السبب (٨ ديسمبر ٢٠٢٦): V9.10.018 و V9.10.072 الشق الأول منهم مؤكد على الصفحة،
والشق التاني مش موجود لا في الصفحة ولا اللي بعدها. المرجع حقيقي، والصفحة بتدعم
نص البطاقة، والبطاقة بتقول أكتر من الصفحة. مفيش فاحص بيصطاد ده غير النص الحرفي.

القواعد:
- كل حقل اقتباس في البطاقة (quote · quote2 · quoteN) بيتفحص، مش quote بس.
- المطابقة: substring بعد تطبيع المسافات والشرطات والتشكيل. مش تشابه، مش معنى.
- الوثيقة مش عندنا أو ملهاش طبقة نص = NOT_MEASURED، مش OK ومش FAIL.
- عدّاد منفصل: «ادعاءين · اقتباس واحد» — body فيه أكتر من جملة مستقلة وفيه
  اقتباس واحد بس. مش FAIL في الأول، بس لازم الرقم يبان.
- تحذير: quote2 موجود من غير ادعاءين (وسم زيادة).

الاستخدام:
  python3 scripts/check-quote-verbatim.py            # التشغيل العادي
  python3 scripts/check-quote-verbatim.py --selftest # يحقن اقتباس مستحيل ويتوقع FAIL
"""
import csv
import glob
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARDS = os.path.join(ROOT, "content/encyclopedia")
OFFSETS = os.path.join(ROOT, "docs/page-offsets.csv")
PDF_DIRS = ["/downloads", os.path.join(ROOT, "library")]

AR_TASHKEEL = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]")
DASHES = "\u2010\u2011\u2012\u2013\u2014\u2015\u2212"


def norm(s):
    s = AR_TASHKEEL.sub("", str(s or ""))
    s = s.translate(str.maketrans(DASHES, " " * len(DASHES)))
    s = re.sub("[إأآا]", "ا", s)
    s = s.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    s = re.sub(r"[^\u0621-\u064A0-9A-Za-z ]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def ar_digits(s):
    return re.sub("[٠-٩]", lambda d: str(ord(d.group()) - 0x0660), str(s or ""))


def quote_fields(card):
    out = []
    for k, v in card.items():
        if re.fullmatch(r"quote\d*", str(k)) and str(v or "").strip():
            out.append((k, str(v)))
    return out


def code_of(card):
    m = re.search(r"كود\s*(\d+)", str(card.get("source_ref") or ""))
    return m.group(1) if m else None


def _int(num):
    """الصفحة ممكن تتكتب 36.2 أو 6-40 أو 634-4.2 — بناخد الجزء الصحيح من أول رقم."""
    try:
        return int(float(num))
    except (TypeError, ValueError):
        return None


def printed_page(card):
    ref = ar_digits(card.get("source_ref") or "")
    m = re.search(r"ص\s*(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)", ref)
    if m:
        a, b = _int(m.group(1)), _int(m.group(2))
        return (a, b) if a is not None and b is not None else None
    m = re.search(r"ص\s*(\d+(?:\.\d+)?)", ref)
    if m:
        a = _int(m.group(1))
        return (a, a) if a is not None else None
    return None


def load_offsets():
    rows = list(csv.DictReader(open(OFFSETS, encoding="utf-8-sig")))
    by_code = {}
    for r in rows:
        code = (r.get("code") or "").strip()
        if not code:
            continue
        by_code.setdefault(code, []).append(r)
    return by_code


def find_pdf(name):
    if not name:
        return None
    base = os.path.basename(name.strip())
    stem = re.sub(r"-[0-9a-f]{8,}\.pdf$", ".pdf", base)
    for d in PDF_DIRS:
        for cand in (os.path.join(d, base), os.path.join(d, stem)):
            if os.path.exists(cand):
                return cand
    # مطابقة بالاسم بعد التطبيع (الملفات بتنزل ببصمة في الاسم)
    key = re.sub(r"[^a-z0-9\u0621-\u064A]", "", stem.lower())
    for d in PDF_DIRS:
        if not os.path.isdir(d):
            continue
        for p in glob.glob(os.path.join(d, "*.pdf")):
            k = re.sub(r"[^a-z0-9\u0621-\u064A]", "", os.path.basename(p).lower())
            if k.startswith(key[:40]) or key.startswith(k[:40]):
                return p
    return None


def page_text(pdf, page):
    try:
        out = subprocess.run(
            ["pdftotext", "-f", str(page), "-l", str(page), "-layout", pdf, "-"],
            capture_output=True, timeout=60,
        )
    except Exception:
        return None
    if out.returncode != 0:
        return None
    return out.stdout.decode("utf-8", "ignore")


def sentences(body):
    t = str(body or "").strip()
    if not t:
        return 0
    parts = [p for p in re.split(r"[.!؟]\s+|\n+", t) if len(p.strip()) > 12]
    return max(1, len(parts))


def main(selftest=False):
    by_code = load_offsets()
    files = sorted(glob.glob(os.path.join(CARDS, "v*", "*", "cards.json")))
    tree_files = len([p for p in glob.glob(os.path.join(CARDS, "v*", "*", "cards.json"))])

    cards = []
    for f in files:
        try:
            doc = json.load(open(f, encoding="utf-8"))
        except Exception:
            continue
        for c in doc.get("cards") or []:
            cards.append((f, c))

    if selftest:
        # اختبار في الاتجاهين على صفحة حقيقية: اقتباس حرفي من نص الصفحة لازم يعدّي،
        # واقتباس مستحيل لازم يفشل. لو الاقتباس الحرفي فشل، الفاحص نفسه بايظ.
        picked = None
        for code, rows in by_code.items():
            for r in rows:
                try:
                    off = int(ar_digits(r.get("offset") or 0))
                    pf = int(ar_digits(r.get("page_from") or 0))
                except ValueError:
                    continue
                pdf = find_pdf(r.get("file") or "")
                if not pdf or not pf:
                    continue
                t = page_text(pdf, max(1, pf + off))
                if t and len(norm(t)) > 200:
                    picked = (code, pf, norm(t))
                    break
            if picked:
                break
        if not picked:
            print("RESULT: NOT_MEASURED — الـselftest مش لاقي صفحة حقيقية بنص")
            return 0
        code, pg, page_norm = picked
        verbatim = " ".join(page_norm.split()[20:32])
        cards.append(("<selftest>", {
            "unit_id": "SELFTEST.OK",
            "source_ref": f"كود {code} · ص {pg}",
            "body": "اقتباس حرفي من نفس الصفحة.",
            "quote": verbatim,
        }))
        cards.append(("<selftest>", {
            "unit_id": "SELFTEST.BAD",
            "source_ref": f"كود {code} · ص {pg}",
            "body": "اقتباس مش موجود. جملة تانية.",
            "quote": "هذا نص مستحيل الوجود في اي صفحة 1234567890",
        }))
        print(f"selftest على كود {code} ص {pg}: اقتباس حرفي ({len(verbatim.split())} كلمة) + اقتباس مستحيل")

    with_quote = [(f, c) for f, c in cards if quote_fields(c)]
    # الرقم اللي المنصة بتتابعه: بطاقات ليها رقم صفحة ومفيش عليها quote = دين.
    page_ref = [(f, c) for f, c in cards if code_of(c) and printed_page(c)]
    debt = [(f, c) for f, c in page_ref if not quote_fields(c)]
    bad = []
    measured = 0
    not_measured = 0
    two_claims = []
    warn_q2 = []

    for f, c in with_quote:
        code = code_of(c)
        pg = printed_page(c)
        if not code or not pg:
            not_measured += 1
            continue
        rows = by_code.get(code) or []
        row = None
        for r in rows:
            try:
                pf = int(ar_digits(r.get("page_from") or 0))
                pt = int(ar_digits(r.get("page_to") or 0))
            except ValueError:
                pf = pt = 0
            if pf and pt and pf <= pg[0] <= pt:
                row = r
                break
        row = row or (rows[0] if rows else None)
        if row is None:
            not_measured += 1
            continue
        pdf = find_pdf(row.get("file") or "")
        if not pdf:
            not_measured += 1
            continue
        try:
            offset = int(ar_digits(row.get("offset") or 0))
        except ValueError:
            offset = 0
        text = page_text(pdf, max(1, pg[0] + offset))
        if text is None or len(norm(text)) < 40:
            not_measured += 1
            continue
        page_norm = norm(text)
        measured += 1
        qs = quote_fields(c)
        missing = [k for k, v in qs if norm(v) not in page_norm]
        if missing:
            bad.append((c.get("unit_id"), ", ".join(missing), (qs[0][1] or "")[:70]))
        if len(qs) == 1 and sentences(c.get("body")) > 1:
            two_claims.append(c.get("unit_id"))
        if any(k != "quote" for k, _ in qs) and sentences(c.get("body")) < 2:
            warn_q2.append(c.get("unit_id"))

    print(f"ملفات في الشجرة: {tree_files} · ملفات اتفحصت: {len(files)}")
    print(f"بطاقات ليها رقم صفحة: {len(page_ref)} — منها {len(with_quote)} عليها quote و{len(debt)} بلا quote (دين)")
    print(f"بطاقات فيها اقتباس: {len(with_quote)} · اتقاس منها: {measured} · مش قابلة للقياس: {not_measured}")
    print(f"ادعاءين · اقتباس واحد: {len(two_claims)}" + (f" — {two_claims[:8]}" if two_claims else ""))
    if warn_q2:
        print(f"تحذير · quote2 بلا ادعاءين: {len(warn_q2)} — {warn_q2[:8]}")
    for uid, fields, sample in bad[:20]:
        print(f"✗ {uid}: {fields} مش في نص الصفحة — «{sample}…»")

    if tree_files != len(files):
        print(f"RESULT: NOT_MEASURED — النمط مش شامل ({len(files)} من {tree_files})")
        return 1
    if selftest:
        uids = {b[0] for b in bad}
        if uids == {"SELFTEST.BAD"} and measured >= 2:
            print("SELFTEST: عدّى الحرفي وفشّل المستحيل — الفاحص بيشوف في الاتجاهين")
            return 0
        print(f"SELFTEST: مقلوب — الفاشل {sorted(uids)} · اتقاس {measured}")
        return 1
    if bad:
        print(f"RESULT: FAIL — {len(bad)} بطاقة اقتباسها مش في صفحتها (اتقاس {measured})")
        return 1
    if measured == 0:
        print("RESULT: NOT_MEASURED — مفيش اقتباس واحد قابل للقياس (صفر قياس مش صفر عيب)")
        return 0
    print(f"RESULT: OK — {measured} بطاقة اتقاست · صفر اقتباس مش في صفحته")
    return 0


if __name__ == "__main__":
    sys.exit(main("--selftest" in sys.argv))
