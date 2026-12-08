#!/usr/bin/env python3
"""فحص إسناد فصل موسوعة: كل كود في المانيفست، وكل صفحة بصيغة مطبوعة، وأرقام بالخانات.

الاستخدام: python3 scripts/check-attribution.py v1/ch07
النتيجة المطلوبة: RESULT: OK
"""
import csv, json, re, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAN = os.path.join(ROOT, "docs", "source-manifest.csv")
TYPES = {"concept", "rule", "number", "example", "mistake", "check"}
AR = "٠١٢٣٤٥٦٧٨٩"

def codes():
    out = set()
    with open(MAN, encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            c = (row.get("الكود") or "").strip()
            if c:
                out.add(c)
    return out

def main(arg):
    vol, ch = arg.split("/")
    path = os.path.join(ROOT, "content", "encyclopedia", vol, ch, "cards.json")
    d = json.load(open(path, encoding="utf-8"))
    cards = d["cards"]
    man = codes()
    bad = []
    def fail(m): bad.append(m)

    if d.get("count") != len(cards):
        fail(f"count={d.get('count')} ≠ عدد البطاقات {len(cards)}")

    ids, titles = [], set()
    for i, c in enumerate(cards, 1):
        uid = c.get("unit_id", "")
        want = f"V{int(vol[1:])}.{int(ch[2:])}.{i:03d}"
        if uid != want:
            fail(f"{uid}: المتوقع {want}")
        ids.append(uid)
        if c.get("type") not in TYPES:
            fail(f"{uid}: نوع غير مسموح {c.get('type')}")
        t = c.get("title", "")
        if t in titles:
            fail(f"{uid}: عنوان مكرر — {t}")
        titles.add(t)
        if len(t) > 60:
            fail(f"{uid}: عنوان {len(t)} حرفًا")
        if len(c.get("body", "")) < 200:
            fail(f"{uid}: جسم {len(c.get('body',''))} حرفًا — أقصر من المعيار")
        blob = t + " " + c.get("body", "") + " " + c.get("source_ref", "")
        for code in re.findall(r"كود\s+(\d+)", blob):
            if code not in man:
                fail(f"{uid}: كود {code} غير موجود في المانيفست")
        ref = c.get("source_ref", "")
        if not (re.match(r"^كود\s+\d+\s+·\s+ص\s+[٠-٩0-9]+(-[٠-٩0-9]+)?$", ref)
                or ref.startswith("فحص ")):
            fail(f"{uid}: صيغة مصدر غير مطابقة — {ref}")
        if "المجلد" in ref and "ص" in ref:
            fail(f"{uid}: إحالة داخلية للمجلد — {ref}")
        digits = re.sub(r"كود\s+\d+", "", t + " " + c.get("body", ""))
        digits = re.sub(r"E-\d{2}", "", digits)
        digits = re.sub(r"\d+-\d+", "", digits)
        if re.search(r"[0-9]", digits):
            fail(f"{uid}: أرقام لاتينية في العنوان أو الجسم")
        if "بيانات تجريبية" in c.get("body", ""):
            fail(f"{uid}: معطى تجريبي مخترع")
        for w in ("مئة مرة", "ألف مرة", "عشرين", "ثلاثين", "خمسين", "مائة"):
            if re.search(r"\b" + w + r"\b", c.get("body", "")):
                fail(f"{uid}: رقم بالحروف — {w}")
        # مدى بشرطة بدل «من … إلى …»
        if re.search(r"[٠-٩]\s*[–-]\s*[٠-٩]", c.get("body", "")):
            fail(f"{uid}: مدى بشرطة بدل «من … إلى …»")

    print(f"{vol}/{ch}: {len(cards)} بطاقة · {len(titles)} عنوانًا فريدًا")
    if bad:
        for b in bad:
            print("✗", b)
        print(f"RESULT: FAIL ({len(bad)})")
        return 1
    print("RESULT: OK")
    return 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "v1/ch07"))
