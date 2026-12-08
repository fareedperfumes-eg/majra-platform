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
    """إزاحة واحدة مكتوبة نصًّا ⇒ رقم بإشارة. لو الخلية فيها أكتر من إزاحة ⇒ None (مقطعية، مش شغلنا هنا)."""
    v = AR(off).strip()
    # «PDF = ص + 6» · «PDF = المطبوع − 50 (تعليق)» · «PDF = المطبوع (إزاحة صفر)»
    m = re.match(r"^PDF\s*=\s*(?:ص|المطبوع)\s*([+\-−])\s*(\d+)\b", v)
    if m and not re.search(r"·", v):
        return (-1 if m.group(1) in "-−" else 1) * int(m.group(2))
    if re.match(r"^PDF\s*=\s*المطبوع\s*\(?\s*إزاحة\s*(?:صفر|0)\b", v):
        return 0
    # «+16 ثابت، بس الغلاف…» · «+10 ثابت» · «+ 18»
    m = re.match(r"^([+\-−])\s*(\d+)\s*(?:ثابت)?\s*(?:$|[،,])", v)
    if m:
        return (-1 if m.group(1) in "-−" else 1) * int(m.group(2))
    # «صفر (رقم واحد مطبوع فقط على ص15)»
    if re.match(r"^صفر\b", v):
        return 0
    return None

with open(PATH, encoding="utf-8-sig", newline="") as f:
    rd = csv.DictReader(f)
    fields = rd.fieldnames
    rows = list(rd)

converted = 0
SKIP = set()  # مفيش استثناء: كل إزاحة مقيسة مكتوبة نصًّا بتتحول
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
        "scheme": "book_page", "anchor_source": "doc-246-toc.md",
        "anchor_from": str(pf), "anchor_to": str(pt), "anchor_kind": "range",
    })
    new_rows.append(r)
    added246 += 1


# 158 — المتن: البوابة بتقرا المدى من نص الباب («PDF a–b») أو من file_page_from/to، مش من anchor_from/to.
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
        "anchor_source": "multi_file_unknown", "anchor_from": "7", "anchor_to": "26",
        "anchor_kind": "range",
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
        "anchor_source": "multi_file_unknown", "anchor_from": "29", "anchor_to": "78",
        "anchor_kind": "range",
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


# مدى الملف الكامل (1–1054) مش مدى باب. الصفوف اللي مداها الحقيقي مش معروف بتسيب مدى فاضي.
cleared = 0
for r in rows:
    if r["code"].strip() == "284" and not r["anchor_from"].strip() and r["file_page_from"].strip() == "1" and r["file_page_to"].strip() == "1054":
        r["file_page_from"] = ""; r["file_page_to"] = ""
        note = r.get("note", "")
        tag = "مدى الملف الكامل (1–1054) اتشال — ده طول الملف مش مدى باب، والمدى الصفي مش مقيس"
        r["note"] = (note + " · " + tag) if note else tag
        cleared += 1
print("صفوف 284 بلا مدى صفي: " + str(cleared))


# 255: صف تاني لنفس المقال بلا اسم باب، ومداه (1–10) أوسع من مدى الصف المسمّى (1–9) ⇒ تداخل ٩٥ بطاقة.
# مدى صف بلا باب مش مدى باب: بيتشال زي حالة 284.
cleared255 = 0
for r in rows:
    if r["code"].strip() == "255" and not r["chapter"].strip() and r["anchor_from"].strip():
        r["anchor_from"] = ""; r["anchor_to"] = ""; r["anchor_kind"] = ""
        note = r.get("note", "")
        tag = "مدى اتشال — الصف بلا اسم باب، والصف المسمّى «المقال كامل» هو اللي بيحمل المدى (1–9)"
        r["note"] = (note + " · " + tag) if note else tag
        cleared255 += 1
print("صفوف 255 بلا باب اتشال مداها: " + str(cleared255))


# 41 — الجزء ٢ من ٢: مكنش ليه صف خالص. صف ناقص مش مكرر.
CH41 = "الجزء ٢ — من Table 7.8"
if not any(r["code"].strip() == "41" and r["chapter"].strip() == CH41 for r in rows):
    r = {k: "" for k in fields}
    r.update({
        "code": "41", "doc": "41 Groundwater - Freeze and Cherry - الجزء ٢ من ٢",
        "chapter": CH41,
        "offset": "غير مقيس — الملف مش عندنا على الديسك",
        "evidence": "٣٢٤ صفحة · ١٢٫٨ ميجا · بيبدأ عند Table 7.8 · مفيش صفحة عنوان ولا صفحة حقوق (حقوقه حقوق الجزء ١)",
        "status": "غير متحقق", "source": "library",
        "note": "صف ناقص مش مكرر: الجزء ٢ مكنش ليه صف خالص، والبطاقات اللي بتستشهد بيه كانت بتفشل صامت. الملف في المكتبة ومش في بياننا ولا على الديسك، فالإزاحة مش مقاسة. والـ١٨١ بطاقة بتستشهد بكود 41 ولا واحدة فيهم بتسمّي الجزء.",
        "file": "41 Groundwater - Freeze and Cherry - الجزء ٢ من ٢.pdf",
        "part_kind": "جزء ٢", "anchor_source": "not_acquired",
    })
    rows.append(r)
    print("صف 41 الجزء ٢ اتضاف")

with open(PATH, "w", encoding="utf-8-sig", newline="") as f:
    w = csv.DictWriter(f, fieldnames=fields, lineterminator="\n")
    w.writeheader()
    w.writerows(rows)

print(f"صفوف قبل: {len(rows) - len(new_rows)} · بعد: {len(rows)}")
print(f"إزاحة نصية اتحولت لرقم: {converted}")
print(f"صفوف 246 مضافة: {added246} · صف 158 مضافة: {added158} · متن 158 معدّل: {fixed158}")
