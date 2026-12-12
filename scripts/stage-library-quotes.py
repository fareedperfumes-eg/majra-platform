#!/usr/bin/env python3
"""stage-library-quotes.py — تدقيق اقتباسات المكتبة على الصفحة المطبوعة، بلا ترقية.

المدخل: ملف ترياج من المكتبة (unit_id, code, printed_page, quote, check, verify).
المخرج: نفس الصفوف + حكمنا عليها:
  verified_on_page  الاقتباس موجود حرفيًا على الصفحة المطبوعة بعد إزاحة الكود
  not_on_page       الصفحة اتقرت والاقتباس مش عليها
  page_unresolved   الصفحة المطبوعة بره أي مدى مسجّل في docs/page-offsets.csv (مفيش تخمين)
  no_pdf            ملف الـPDF مش على القرص

قواعد ثابتة:
· الصفحة المطبوعة هي المرجع، مش الطبقة المستخرجة.
· الإزاحة من docs/page-offsets.csv، ولو الكود ليه أجزاء بنختار الصف اللي مداه بيغطي الصفحة.
· مفيش ترقية هنا: الملف ده تدقيق وتجهيز، والترقية بقرار بعد الترخيص.
"""
import csv
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OFFSETS = os.path.join(ROOT, "docs/page-offsets.csv")
PDF_DIR = "/downloads"

AR = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")


def norm(s):
    s = str(s or "").translate(AR)
    s = re.sub(r"[\u064B-\u0652\u0640]", "", s)
    s = s.replace("ـ", "")
    s = re.sub(r"\s+", " ", s)
    return s.strip()


def squash(s):
    return re.sub(r"\s+", "", norm(s)).lower()


def int_or_none(v):
    """رقم صحيح، بالموجب أو بالسالب («+33» · «-207»). غير كده None — مش صفر."""
    t = str(v or "").translate(AR).strip().replace("+", "")
    return int(t) if re.fullmatch(r"-?\d+", t) else None


def load_offsets():
    out = {}
    with open(OFFSETS, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            code = (r.get("code") or "").strip()
            if code:
                out.setdefault(code, []).append(r)
    return out


def pick_row(rows, printed):
    """صف الإزاحة اللي مداه بيغطي الصفحة المطبوعة — بلا تخمين."""
    for r in rows:
        a, b = int_or_none(r.get("page_from")), int_or_none(r.get("page_to"))
        if a is None:
            continue
        b = b if b is not None else a
        if a <= printed <= b:
            off = int_or_none(str(r.get("offset") or "").replace("+", ""))
            if off is None:
                return None
            return r, off
    return None


def pdf_path(name):
    if not name:
        return None
    p = os.path.join(PDF_DIR, os.path.basename(name))
    return p if os.path.exists(p) else None


def page_text(pdf, page):
    parts = []
    for mode in ("-raw", "-layout"):
        try:
            out = subprocess.run(["pdftotext", "-f", str(page), "-l", str(page), mode, pdf, "-"],
                                 capture_output=True, timeout=60)
        except Exception:
            continue
        if out.returncode == 0:
            parts.append(out.stdout.decode("utf-8", "ignore"))
    return "\n".join(parts) if parts else ""


def main(src):
    offsets = load_offsets()
    rows = list(csv.DictReader(open(src, encoding="utf-8-sig")))
    out_rows = []
    counts = {}
    for r in rows:
        code = str(r.get("code") or "").strip()
        printed = int_or_none(r.get("printed_page"))
        quote = r.get("quote") or ""
        verdict, why, pdf_page, part = "page_unresolved", "", "", ""
        if printed is None:
            why = "مفيش صفحة مطبوعة في الصف"
        else:
            picked = pick_row(offsets.get(code, []), printed)
            if not picked:
                why = f"الصفحة {printed} بره أي مدى مسجّل لكود {code}"
            else:
                row, off = picked
                part = str(row.get("part") or "")
                pdf = pdf_path(row.get("file"))
                if not pdf:
                    # المصادر دي مش على جهاز المنصة: التحقق منها لازم يجي من المكتبة
                    # (صورة الصفحة + بصمة الملف)، ومش بنرقّي صف مش مقيس عندنا.
                    verdict, why = "no_pdf", f"المصدر مش على جهاز المنصة ({row.get('library_root')}/…)"
                else:
                    pdf_page = printed + off
                    txt = page_text(pdf, max(1, pdf_page))
                    if not txt.strip():
                        verdict, why = "page_unresolved", f"صفحة PDF {pdf_page} مالهاش نص"
                    elif squash(quote) and squash(quote) in squash(txt):
                        verdict, why = "verified_on_page", ""
                    else:
                        # احتمال فصل شرطة في نهاية السطر: نجرب بعد شيل كل الشرطات
                        q2 = squash(quote).replace("-", "")
                        t2 = squash(txt).replace("-", "")
                        if q2 and q2 in t2:
                            verdict, why = "verified_on_page", "بعد شيل الشرطات"
                        else:
                            verdict = "not_on_page"
                            nums = re.findall(r"\d+(?:[.,]\d+)?", norm(quote))
                            why = "أرقام في الاقتباس: " + " ".join(nums[:4]) if nums else ""
        counts[verdict] = counts.get(verdict, 0) + 1
        out_rows.append({**r, "pdf_page_resolved": pdf_page, "part": part,
                         "our_verdict": verdict, "our_note": why})

    dst = os.path.join(ROOT, "docs/library-quotes-stage-v9ch05.csv")
    with open(dst, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(out_rows[0].keys()))
        w.writeheader()
        w.writerows(out_rows)
    print("الصفوف:", len(out_rows), "·", counts)
    lib_ok = [r for r in out_rows if (r.get("check") or "").strip() == "OK"]
    lib_ok_verified = [r for r in lib_ok if r["our_verdict"] == "verified_on_page"]
    print(f"المكتبة قالت OK على {len(lib_ok)} · منها {len(lib_ok_verified)} اتأكدت عندنا على الصفحة")
    others = [r for r in out_rows if (r.get("check") or "").strip() != "OK"]
    others_verified = [r for r in others if r["our_verdict"] == "verified_on_page"]
    print(f"المكتبة ما قالتش OK على {len(others)} · منها {len(others_verified)} اتأكدت عندنا على الصفحة")
    print("الملف:", os.path.relpath(dst, ROOT))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "/downloads/quotes-v9-ch05-2026-12-11-fff6a4a3.csv"))
