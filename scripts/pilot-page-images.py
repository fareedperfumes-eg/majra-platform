#!/usr/bin/env python3
"""pilot-page-images.py — تجربة التحقق البصري على عيّنة الصفحات اللي المكتبة بعتها.

المدخل: صور صفحات (خاصة) + صفوف الاقتباسات، والمخرج: حكم لكل صف على الصفحة المصوّرة.

الطريقة: لكل صورة نعرف الكود والصفحة المطبوعة من اسم الملف. ولأن مفيش OCR موثوق هنا،
الحكم بيتكتب بإيد القارئ بعد مقارنة نص الاقتباس بنص الصورة، وبيتسجل في CSV بسببه.
السكربت بيجهّز الصفوف المرشحة لكل صورة ويطبعها للمقارنة، وبيقرا ملف الأحكام المكتوبة
(`docs/pilot-page-images-verdicts.csv`) ويطلع الملخص. فالفصل بين «القياس» و«الحكم» صريح.

الأحكام المسموحة:
  match           الاقتباس مطابق للصورة حرفيًا
  damaged         الفكرة موجودة على الصفحة لكن نص الاقتباس فيه تلف استخراج (رموز/كلمات ملزوقة)
  head_extra      الاقتباس فيه رأس صفحة أو رقم صفحة زيادة، والمتن مطابق
  not_on_page     النص مش على الصفحة المصوّرة
"""
import csv
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUOTES = "/downloads/quotes-v9-ch05-2026-12-11-edb06197.csv"
VERDICTS = os.path.join(ROOT, "docs/pilot-page-images-verdicts.csv")
OUT = os.path.join(ROOT, "docs/pilot-page-images-2026-12-12.csv")

# الصور الخمس اللي وصلت: (اسم الملف، الكود، الصفحة المطبوعة)
IMAGES = [
    ("sample-code55-p10-fa0449ec.png", "55", "10"),
    ("sample-code57-p35-49e7782d.png", "57", "35"),
    ("sample-code104-p268-2b4ad32e.png", "104", "268"),
    ("sample-code104-p299-b8a3efbf.png", "104", "299"),
    ("sample-code104-p367-4204670b.png", "104", "367"),
]


def main():
    rows = list(csv.DictReader(open(QUOTES, encoding="utf-8-sig")))
    verdicts = {}
    if os.path.exists(VERDICTS):
        for v in csv.DictReader(open(VERDICTS, encoding="utf-8-sig")):
            verdicts[(v["unit_id"])] = v

    out = []
    for img, code, page in IMAGES:
        sel = [r for r in rows if r["code"] == code and r["printed_page"] == page]
        print(f"\n=== {img} · كود {code} · ص {page} · {len(sel)} صف")
        for r in sel:
            v = verdicts.get(r["unit_id"], {})
            verdict = v.get("our_verdict", "unreviewed")
            reason = v.get("our_reason", "")
            print(f"  {r['unit_id']} · مكتبة={r['check']}/{r['verify'] or '—'} · حكمنا={verdict} · {reason[:70]}")
            out.append({
                "image": img, "code": code, "printed_page": page,
                "unit_id": r["unit_id"], "library_check": r["check"], "library_verify": r["verify"],
                "our_verdict": verdict, "our_reason": reason,
                "quote": (r["quote"] or "")[:200],
            })
    with open(OUT, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(out[0].keys()))
        w.writeheader()
        w.writerows(out)

    from collections import Counter
    c = Counter(r["our_verdict"] for r in out)
    print("\nملخص حكمنا على العيّنة:", dict(c))
    lib_ok = [r for r in out if r["library_check"] == "OK"]
    lib_ok_pass = [r for r in lib_ok if r["our_verdict"] in ("match",)]
    print(f"المكتبة قالت OK على {len(lib_ok)} صف في العيّنة · منها {len(lib_ok_pass)} مطابق حرفيًا للصورة")
    print("الملف:", os.path.relpath(OUT, ROOT))
    return 0


if __name__ == "__main__":
    sys.exit(main())
