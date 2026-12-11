#!/usr/bin/env python3
"""scripts/rebuild-ref-latin.py — يعيد بناء السطور اللاتينية/الرياضية في نص مرجعي من طبقة الـPDF.

المشكلة المقيسة (١١ ديسمبر ٢٠٢٦، كود 02): النص المرجعي `docs/reference-text/02.txt` اتبنى
بخطوة بتفك استبدال خريطة الحروف، فالعربي طلع سليم والسطور اللاتينية (المعادلات وروابط
يوتيوب) طلعت مقلوبة أو ناقصة. الاستخراج الخام من الـPDF فيه السطور دي صح، بس العربي فيه مشوّه
(٥٤٩٨٤ حرف عربي خام مقابل ١١٤٧٢٢ في النص الحالي، و٦٩٥٨ علامة «حُ» من الاستبدال المكسور).
فالإصلاح مش إعادة بناء للنص كله: العربي بيفضل زي ما هو، والسطور اللاتينية بس بتتبني تاني
من إحداثيات الحروف.

الطريقة: `pdftotext -bbox` بيدي كل كلمة بمربعها. السطر بيتجمع بتداخل المحاور الرأسية،
والكلمة اللي ارتفاعها أقل من ٨٠٪ من ارتفاع السطر وطلعت فوق خط القاعدة = أُس (²)،
واللي نزلت تحته = دليل (₂). الترتيب بالأفقي، وأرقام الهامش اليمين بتتشال.

  python3 scripts/rebuild-ref-latin.py --code 02                      # تقرير بس، مش بيكتب
  python3 scripts/rebuild-ref-latin.py --code 02 --write               # يكتب النص المرجعي
  python3 scripts/rebuild-ref-latin.py --code 02 --pages 27,33,37      # صفحات محددة
"""
import argparse
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF_CSV = os.path.join(ROOT, "docs/reference-text.csv")
PDF_DIRS = ["/downloads", os.path.join(ROOT, "library")]

AR = re.compile(r"[\u0621-\u064A]")
BIDI = "\u202a\u202b\u202c\u200e\u200f\u2066\u2067\u2068\u2069"
SUP = str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹")
SUB = str.maketrans("0123456789", "₀₁₂₃₄₅₆₇₈₉")
PAGE_RE = re.compile(r"(?m)^===== صفحة ([0-9\u0660-\u0669]+)\s*$")
AR_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")

# سطر «لاتيني» = سطر مفيهوش حرف عربي، وفيه علامة معادلة أو رابط أو صيغة.
LATIN_SIG = re.compile(r"=|https?|CaCO|Log|pH|π|→")


def find_pdf(code):
    """ملف الـPDF: من بصمة صف الكود في docs/page-offsets.csv، وإلا بالبحث في /downloads."""
    import csv
    import hashlib
    want = str(code).lstrip("0") or "0"
    shas = set()
    offs = os.path.join(ROOT, "docs/page-offsets.csv")
    if os.path.exists(offs):
        with open(offs, encoding="utf-8-sig") as f:
            for r in csv.DictReader(f):
                if (str(r.get("code") or "").lstrip("0") or "0") == want:
                    h = str(r.get("file_sha256") or "").strip().lower()
                    if h:
                        shas.add(h)
    cands = []
    for d in PDF_DIRS:
        if not os.path.isdir(d):
            continue
        for name in sorted(os.listdir(d)):
            if name.lower().endswith(".pdf") and name.startswith("%02d" % int(want)):
                cands.append(os.path.join(d, name))
    if shas:
        for p in cands:
            h = hashlib.sha256(open(p, "rb").read()).hexdigest()
            if h in shas:
                return p
    return cands[0] if cands else None


def page_words(pdf, page):
    out = subprocess.run(
        ["pdftotext", "-f", str(page), "-l", str(page), "-bbox", pdf, "-"],
        capture_output=True, timeout=120,
    )
    if out.returncode != 0:
        raise SystemExit("pdftotext فشل على صفحة %d: %s" % (page, out.stderr.decode("utf-8", "ignore")[:200]))
    txt = out.stdout.decode("utf-8", "ignore")
    ws = []
    for m in re.finditer(
        r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</word>', txt
    ):
        t = m.group(5)
        for ch in BIDI:
            t = t.replace(ch, "")
        t = (t.replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
              .replace("&quot;", '"').replace("&apos;", "'"))
        ws.append({
            "x0": float(m.group(1)), "y0": float(m.group(2)),
            "x1": float(m.group(3)), "y1": float(m.group(4)), "t": t,
        })
    return ws


def cluster_lines(words):
    groups = []
    for w in sorted(words, key=lambda w: w["y0"]):
        for g in groups:
            if not (w["y1"] < min(z["y0"] for z in g) - 2 or w["y0"] > max(z["y1"] for z in g) + 2):
                g.append(w)
                break
        else:
            groups.append([w])
    groups.sort(key=lambda g: min(z["y0"] for z in g))
    return groups


def render_line(group, page_width):
    """سطر واحد كنص، والأُس والدليل من إحداثيات الحروف، وأرقام الهامش بتتشال."""
    hs = sorted(z["y1"] - z["y0"] for z in group)
    body_h = hs[len(hs) // 2]
    by0 = sorted(z["y0"] for z in group)[len(group) // 2]
    by1 = sorted(z["y1"] for z in group)[len(group) // 2]
    margin_x = page_width - 60 if page_width else None
    parts = []
    for z in sorted(group, key=lambda z: z["x0"]):
        t = z["t"]
        if not t:
            continue
        # رقم الهامش اليمين (رقم المعادلة المطبوعة) مش جزء من السطر
        if margin_x and re.fullmatch(r"\d+", t) and z["x0"] > margin_x:
            continue
        h = z["y1"] - z["y0"]
        if h < 0.8 * body_h and re.fullmatch(r"\d+", t):
            if z["y1"] < by1 - 0.15 * body_h:
                parts.append(("mark", t.translate(SUP)))
                continue
            if z["y0"] > by0 + 0.15 * body_h:
                parts.append(("mark", t.translate(SUB)))
                continue
        parts.append(("word", t))
    out = ""
    prev_kind = None
    for kind, t in parts:
        if not out:
            out = t
        elif kind == "mark":
            out += t
        elif out.endswith("(") or (prev_kind == "mark" and (re.match(r"[0-9A-Za-z\u0621-\u064A]", t) or t in "-\u2212")):
            out += t
        else:
            out += " " + t
        prev_kind = kind
    # مسافة قبل علامات الترقيم الختامية مش موجودة في المطبوع
    out = re.sub(r"\s+([)\],.;:])", r"\1", out)
    return out.strip()


def page_width(pdf, page):
    out = subprocess.run(["pdftotext", "-f", str(page), "-l", str(page), "-bbox", pdf, "-"],
                         capture_output=True, timeout=120)
    m = re.search(r'<page width="([\d.]+)" height="([\d.]+)"', out.stdout.decode("utf-8", "ignore"))
    return float(m.group(1)) if m else None


def latin_lines(pdf, page):
    return [render_line(g, page_width(pdf, page)) for g in cluster_lines(page_words(pdf, page))
            if not AR.search(" ".join(z["t"] for z in g))
            and LATIN_SIG.search(" ".join(z["t"] for z in g))]


def is_corrupt_latin(line):
    """سطر لاتيني في النص الحالي: مفيهوش عربي وفيه علامة معادلة/رابط."""
    s = line.strip()
    if not s or AR.search(s) or len(s) < 6:
        return False
    return bool(LATIN_SIG.search(s)) or bool(re.search(r"https?\d", s))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--code", required=True)
    ap.add_argument("--ref", default=None)
    ap.add_argument("--pdf", default=None)
    ap.add_argument("--pages", default="")
    ap.add_argument("--write", action="store_true")
    a = ap.parse_args()

    ref = a.ref or os.path.join(ROOT, "docs/reference-text/%s.txt" % str(a.code).zfill(2))
    pdf = a.pdf or find_pdf(a.code)
    if not pdf:
        raise SystemExit("مش لاقي PDF للكود %s" % a.code)
    if not os.path.exists(ref):
        raise SystemExit("مش لاقي النص المرجعي %s" % ref)

    raw = open(ref, encoding="utf-8").read()
    parts = PAGE_RE.split(raw)
    pages = {}
    for i in range(1, len(parts), 2):
        pages[int(parts[i].translate(AR_DIGITS))] = parts[i + 1]

    only = [int(x) for x in re.split(r"[,\s]+", a.pages) if x.strip()] if a.pages else None
    changed = 0
    report = []
    for pno in sorted(pages):
        if only and pno not in only:
            continue
        lines = pages[pno].split("\n")
        idx = [i for i, ln in enumerate(lines) if is_corrupt_latin(ln)]
        if not idx:
            continue
        fresh = latin_lines(pdf, pno)
        if len(fresh) != len(idx):
            report.append((pno, "تخطّي", "سطور النص الحالي %d · السطور المعاد بناؤها %d" % (len(idx), len(fresh))))
            continue
        for i, new in zip(idx, fresh):
            old = lines[i]
            if old.strip() == new.strip():
                continue
            lines[i] = new
            changed += 1
            report.append((pno, old.strip(), new))
        pages[pno] = "\n".join(lines)

    for pno, old, new in report:
        print("— ص %d" % pno)
        print("   قبل: %s" % old)
        print("   بعد: %s" % new)
    print("")
    print("سطور اتغيرت: %d · صفحات: %d · ملف: %s" % (changed, len({r[0] for r in report}), os.path.basename(ref)))

    if a.write and changed:
        out = parts[0] + "".join("===== صفحة %d\n%s" % (n, pages[n]) for n in sorted(pages))
        open(ref, "w", encoding="utf-8").write(out)
        print("اتكتب: %s" % ref)
    elif changed:
        print("(تقرير بس — استخدم --write للكتابة)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
