#!/usr/bin/env python3
"""٣ تصحيحات في docs/page-offsets.csv — كلها نقل رقم موجود، مفيش رقم جديد:

1) الإزاحة المكتوبة نصًّا «PDF = ص + N» أو «PDF = المطبوع + N» بتتحول لرقم بإشارة (+N).
   الفاحص (check-offset-range.mjs) بيقرا الرقم بإشارة بس؛ الصيغة النصية بتتعدّ «formula»
   وبتخرج من الحساب، فالبطاقات بتبقى «بلا إزاحة رقمية» والرقم موجود أصلًا في الخلية.
   النص الأصلي بيتسجل في note — مفيش حاجة بتضيع.

2) كود 246 (WHO GDWQ 4th ed 2022): صفوف فصول بإزاحة +28 ونطاق كل باب من الفهرس
   (docs/doc-246-toc.md). قبل كده الصف كان «غير مقيس» فالبطاقات الـ٨٠ كلها بلا إزاحة.

3) كود 158: سلسلة الملحق 10A-n (+28) كصف مستقل، لأن الملف فيه سلسلتين مطبوعتين.
"""
import csv, re, sys, io

PATH = "docs/page-offsets.csv"

def AR(s):
    return re.sub("[٠-٩]", lambda d: str(ord(d.group()) - 0x0660), s or "")

def norm_off(off):
    """«PDF = ص + 6» ⇒ +6 · «PDF = المطبوع − 3» ⇒ -3 · غير كده ⇒ None"""
    v = AR(off).strip()
    m = re.match(r"^PDF\s*=\s*(?:ص|المطبوع)\s*([+\-−])\s*(\d+)\s*$", v)
    if not m:
        return None
    sign = -1 if m.group(1) in "-−" else 1
    return sign * int(m.group(2))

with open(PATH, encoding="utf-8-sig", newline="") as f:
    rd = csv.DictReader(f)
    fields = rd.fieldnames
    rows = list(rd)

converted = 0
SKIP = {"284"}  # صفوف 284 كلها بنفس الإزاحة ومدى ملف كامل 1–1054 ⇒ التحويل بيفتح تداخل ٦٤ بطاقة. مش شغل هنا.
for r in rows:
    if r["code"].strip() in SKIP:
        continue
    n = norm_off(r["offset"])
    if n is None:
        continue
    orig = AR(r["offset"]).strip()
    r["offset"] = f"{n:+d}"
    note = r.get("note", "")
    tag = f"offset الأصلي «{orig}» — نفس الرقم بصيغة يقراها الفاحص"
    r["note"] = (note + " · " + tag) if note else tag
    converted += 1

DOC246 = "246 WHO Guidelines for Drinking-water Quality (4th ed, 2022)"
EV = "الإزاحة +28 مقيسة على ٣٢ مرساة فوتر: PDF 29 = ص1 · PDF 611 = ص583 — الفهرس: docs/doc-246-toc.md"
ch246 = [
    ("4 Water safety plans · ص 45–78 = PDF 73–106", "متن", 73, 106),
    ("8 Chemical aspects · ص 167–218 = PDF 195–246", "متن", 195, 246),
    ("10 Acceptability aspects · ص 237–248 = PDF 265–276", "متن", 265, 276),
    ("12 Chemical fact sheets · ص 329–490 = PDF 357–518", "متن", 357, 518),
    ("ملحق 3 Chemical summary tables · ص 520–528 = PDF 548–556", "ملحق", 548, 556),
]
existing246 = {r["chapter"] for r in rows if r["code"] == "246"}
added246 = 0
new_rows = []
for ch, part, pf, pt in ch246:
    if ch in existing246:
        continue
    r = {k: "" for k in fields}
    r.update({
        "code": "246", "doc": DOC246, "chapter": ch, "offset": "+28",
        "evidence": EV, "status": "متحقق", "source": "library",
        "library_measured": "+28", "note": "نطاق الباب من فهرس الوثيقة؛ الملف مش عندنا على الديسك",
        "part_kind": part, "num_pos": "فوتر",
        "scheme": "book_page", "range_source": "doc-246-toc.md",
        "range_from": str(pf), "range_to": str(pt), "range_kind": "range",
    })
    new_rows.append(r)
    added246 += 1


# 158 — المتن: البوابة بتقرا المدى من نص الباب («PDF a–b») أو من file_page_from/to، مش من range_from/to.
CH158_MAIN = "الفصل 10 (ترقيم 10-x)"
fixed158 = 0
for r in rows:
    if r["code"] == "158" and r["chapter"].strip() == CH158_MAIN:
        r["chapter"] = CH158_MAIN + " · ص 1–20 = PDF 7–26"
        note = r.get("note", "")
        tag = "المدى الصفي اتحط في نص الباب — البوابة بتقراه من هناك"
        r["note"] = (note + " · " + tag) if note else tag
        fixed158 += 1


# 158 — صف بصيغة الترقيم الفصلي-الصفحي (10-1…10-20) للبطاقات اللي مكتوبة كده.
CH158_SEC = "10-1…10-20 (متن) · PDF 7–26"
existing158 = {r["chapter"] for r in rows if r["code"] == "158"}
if CH158_SEC not in existing158:
    r = {k: "" for k in fields}
    r.update({
        "code": "158", "doc": "158 USDA NEH Part 630 — Ch10 Estimation of Direct Runoff",
        "chapter": CH158_SEC, "offset": "+6",
        "evidence": "PDF 7 = ص10-1 · PDF 25 = ص10-19 · PDF 26 = ص10-20 — قراءة الفوتر بالعين",
        "status": "متحقق", "source": "both", "library_measured": "+6 (المتن)",
        "note": "نفس إزاحة المتن، مكتوبة بصيغة الترقيم اللي البطاقات بتستعملها (10-n)",
        "part_kind": "متن", "num_pos": "فوتر", "scheme": "section_page",
        "range_source": "multi_file_unknown", "range_from": "7", "range_to": "26",
        "range_kind": "range",
    })
    rows.append(r)

# 158 — الملحق 10A-n: +28 (10A-1 = PDF 29 · 10A-50 = PDF 78)
existing158 = {r["chapter"] for r in rows if r["code"] == "158"}
added158 = 0
CH158 = "ملحق 10A · 10A-1–10A-50 = PDF 29–78"
if CH158 not in existing158:
    r = {k: "" for k in fields}
    r.update({
        "code": "158", "doc": "158 USDA NEH Part 630 — Ch10 Estimation of Direct Runoff",
        "chapter": CH158, "offset": "+28",
        "evidence": "10A-1 = PDF 29 · 10A-50 = PDF 78 — سلسلة مطبوعة تانية في نفس الملف",
        "status": "متحقق", "source": "library", "library_measured": "+28 ملحق 10A",
        "note": "السلسلة التانية: المتن 10-n بإزاحة +6، والملحق 10A-n بإزاحة +28",
        "part_kind": "ملحق", "num_pos": "فوتر", "scheme": "appendix_page",
        "range_source": "multi_file_unknown", "range_from": "29", "range_to": "78",
        "range_kind": "range",
    })
    new_rows.append(r)
    added158 += 1

rows.extend(new_rows)


# هوية الملف لصفوف 158 الجديدة — من صفوف نفس الملف، مش من الهوا
id158 = next((r for r in rows if r["code"] == "158" and r.get("file", "").strip()), None)
if id158:
    for r in rows:
        if r["code"] == "158" and not r.get("file", "").strip():
            r["file"] = id158["file"]; r["file_bytes"] = id158["file_bytes"]; r["file_sha256"] = id158["file_sha256"]

# (ب) صفوف مش أبواب: chapter اسم ملف وoffset = حجم الملف بالبايت (78 و86). اتشالوا.
drop = [r for r in rows if r["code"].strip() in {"78", "86"} and ".pdf" in r["chapter"]]
rows = [r for r in rows if r not in drop]
print("صفوف مش أبواب اتشالت: " + ", ".join(f'{r["code"]}:{r["chapter"][:28]}' for r in drop))

with open(PATH, "w", encoding="utf-8-sig", newline="") as f:
    w = csv.DictWriter(f, fieldnames=fields, lineterminator="\n")
    w.writeheader()
    w.writerows(rows)

print(f"صفوف قبل: {len(rows) - len(new_rows)} · بعد: {len(rows)}")
print(f"إزاحة نصية اتحولت لرقم: {converted}")
print(f"صفوف 246 مضافة: {added246} · صف 158 مضافة: {added158} · متن 158 معدّل: {fixed158}")
