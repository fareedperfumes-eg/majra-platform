"""co_fix_text.py — يشيل أكواد المراجع (زي VI-5-51) من النثر والسكربت والأسئلة.

الفاحص بيرصد أي شرطة بين رقمين في النثر، وأكواد المراجع زي VI-5-51 وI-2-1 بتتحسب
شرطة بين رقمين. الأكواد بتفضل في جدول الأرقام (عمود المصدر) و«ما بتحلوش» بيتكلم وصفًا،
والنثر بيشير للمرجع بالوصف: «الجدول المطبوع» · «المعادلة المطبوعة» · «الشكل المطبوع».
يشتغل بعد التوليد: python3 scripts/co_fix_text.py
"""
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SERIES = "co-s1"

CODE = r"(?:[A-Z]{1,3}-\d+(?:-\d+)?|\d+\.\d+)"
PATTERNS = [
    (re.compile(r"(?:ال)?جدول\s+" + CODE), "الجدول المطبوع"),
    (re.compile(r"(?:ال)?معادلة\s+" + CODE), "المعادلة المطبوعة"),
    (re.compile(r"(?:ال)?معادلات\s+" + CODE), "المعادلات المطبوعة"),
    (re.compile(r"(?:ال)?شكل\s+" + CODE), "الشكل المطبوع"),
]


def fix(text):
    if not isinstance(text, str):
        return text
    out = text
    for pat, rep in PATTERNS:
        out = pat.sub(rep, out)
    return out


def main():
    d = os.path.join(ROOT, "content", "series", SERIES)
    for i in range(1, 16):
        p = os.path.join(d, "e%d.json" % i)
        if not os.path.exists(p):
            continue
        with open(p, encoding="utf-8") as f:
            ep = json.load(f)
        n = 0
        for b in ep.get("transcript", []):
            for k in ("ar", "title"):
                if b.get(k):
                    new = fix(b[k])
                    if new != b[k]:
                        b[k], n = new, n + 1
            for it in b.get("items", []) or []:
                if isinstance(it, dict) and it.get("ar"):
                    new = fix(it["ar"])
                    if new != it["ar"]:
                        it["ar"], n = new, n + 1
        for sc in ep.get("script", {}).get("scenes", []):
            for k in ("vo", "screen"):
                if sc.get(k):
                    new = fix(sc[k])
                    if new != sc[k]:
                        sc[k], n = new, n + 1
        for q in ep.get("quiz", []):
            for k in ("q", "why"):
                if q.get(k):
                    new = fix(q[k])
                    if new != q[k]:
                        q[k], n = new, n + 1
            q["options"] = [fix(o) for o in q.get("options", [])]
        with open(p, "w", encoding="utf-8") as f:
            json.dump(ep, f, ensure_ascii=False, indent=1)
            f.write("\n")
        print("e%d: %d نص متغيّر" % (i, n))


if __name__ == "__main__":
    main()
