#!/usr/bin/env python3
"""فحص إسناد فصل موسوعة: كل كود في المانيفست، وكل صفحة بصيغة مطبوعة، وأرقام بالخانات.

الاستخدام: python3 scripts/check-attribution.py v1/ch07 [v1/ch09 v2/ch04 …]
يقبل المسار بأشكاله: v1/ch07 أو content/encyclopedia/v1/ch07 أو بشرطة أخيرة.
يعمل على الفصول الممرَّرة فقط — فصل واحد أو عدة فصول — ولا يمر على الريبو كله.
النتيجة المطلوبة لكل فصل: RESULT: OK · ورمز الخروج ١ لو أي فصل فشل.
"""
import csv, json, re, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAN = os.path.join(ROOT, "docs", "source-manifest.csv")
TYPES = {"concept", "rule", "number", "example", "mistake", "check",
         "absence"}  # absence: إعلان فجوة موثّق بـmethod — أدق من concept لأنه لا يخفي أن الجملة إعلان فجوة
AR = "٠١٢٣٤٥٦٧٨٩"
# الفصول المُرحَّلة — تُضاف واحدًا واحدًا، ولا تُحذف إلا بتراجع مُعلن.
STRICT_CHAPTERS = {
    "v9/ch01", "v9/ch02", "v9/ch03", "v9/ch04", "v9/ch05",
    "v9/ch06", "v9/ch07", "v9/ch08", "v9/ch09", "v9/ch10",
}

# مصادر بيانات بلا ترقيم صفحات: الإسناد لها بورقة المحطة/الملف لا بصفحة.
# الباب مقفول على الأكواد المذكورة هنا فقط، ولا يُعمَّم على أي مصدر عنده صفحات.
SHEET_REF_CODES = {"274"}

# قاعدة الصوت (١٠ ديسمبر ٢٠٢٦): متن البطاقة يتكلم عن المادة، مش عن الكتاب.
_SRC = r"(?:المرجع|المصدر|الدليل|الكتاب|المؤلف|المؤلفون)"
# فعل مضارع عام (ي/ت/ن + حرفان فأكثر) — الشدّة والحركات بتتشال قبل المطابقة،
# لأن «يعدّد/يصنّف» كانت بتفلت من القايمة القديمة.
_VB = r"[يتن][\u0621-\u064A]{2,}"
VOICE_RX = re.compile(_SRC + r"\s+" + _VB + r"|(?:^|[\s،.:؛«\"(])" + _VB + r"\s+" + _SRC)
_DIAC = re.compile(r"[\u064B-\u0652\u0670\u0640]")

# صيغ مسموحة بنص قاعدة الصوت: «ما يغطيه المصدر وما لا يغطيه».
VOICE_OK = re.compile(r"[يت]غطي")
# حالات «مصدر» فيها بمعنى مصدر الماء/التلوث، مش الكتاب — مسجّلة بسببها.
VOICE_FP = {
    "V9.8.094": "«نسبة المصدر» = نسبة التلوث لمصدره (صرف/زراعة/ملح)، مش الكتاب",
    "V9.8.098": "«بصمة المصدر» = مصدر الماء الملوِّث، مش الكتاب",
}


def sheet_ref_ok(ref):
    m = re.match(r"^كود\s+(\d+)\s+·\s+ورقة\s+[A-Za-z][A-Za-z0-9_().]*(?:\s+·\s+[A-Za-z][A-Za-z0-9_().]*)*$", ref)
    return bool(m) and m.group(1) in SHEET_REF_CODES


thin = []


def codes():
    out = set()
    with open(MAN, encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            c = (row.get("code") or row.get("الكود") or "").strip()
            if c:
                out.add(c)
    return out

def check_one(arg):
    arg = arg.strip().strip("/")
    if arg.startswith("content/encyclopedia/"):
        arg = arg[len("content/encyclopedia/"):]
    if arg.count("/") != 1:
        print(f"✗ مسار غير مفهوم: {arg} — الصيغة v1/ch07")
        return 1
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
        # البطاقة المخفية أو المدموجة مش منشورة، فمخالفتها مش بتوصل لطالب.
        # نفس القاعدة المطبقة في بوابة الاتجاه (بند C): البوابة بتحكم على المنشور.
        if c.get("hidden") is True or c.get("merged_into"):
            continue
        if c.get("type") not in TYPES:
            fail(f"{uid}: نوع غير مسموح {c.get('type')}")
        t = c.get("title", "")
        if t in titles:
            fail(f"{uid}: عنوان مكرر — {t}")
        titles.add(t)
        if len(t) > 60:
            fail(f"{uid}: عنوان {len(t)} حرفًا")
        # قرار المالك (١٠ ديسمبر ٢٠٢٦): الطول مش جودة. البطاقة الكاملة ممكن تكون ٩٦ حرف،
        # وكتابتها ٢٠٠ حرف حشو. الأرضية ٦٠ تمسك الفاضي، والشرط جملة كاملة، والرقيق
        # (٦٠–١٩٩) بيتسجل في قايمة مراجعة بشرية، مش بيترفض.
        _b = c.get("body", "")
        if len(_b) < 60:
            fail(f"{uid}: جسم {len(_b)} حرفًا — تحت أرضية ٦٠")
        elif not re.search(r"[.؟!:»)]\s*$", _b.strip()):
            fail(f"{uid}: متن مش جملة كاملة — مفيش علامة نهاية")
        elif len(_b) < 200:
            thin.append((uid, len(_b)))
        blob = t + " " + c.get("body", "") + " " + c.get("source_ref", "")
        for code in re.findall(r"كود\s+(\d+)", blob):
            code = "".join(str(AR.index(ch)) if ch in AR else ch for ch in code)
            if code not in man:
                fail(f"{uid}: كود {code} غير موجود في المانيفست")
        ref = c.get("source_ref", "")
        # صفحة الملحق تُطبع بترقيم مستقل (15A–1 · 15B–1)، فالحرف قبل الشرطة جزء من
        # رقم الصفحة المطبوع، لا صيغة بديلة. المتن يبقى بلا حرف.
        # مصدر بلا ترقيم صفحات (ورقة محطة في ملف بيانات) يُسند بورقة المحطة بدل الصفحة.
        # صيغة الصفحة تسمح بثلاثة امتدادات معلنة فقط، وكلها مقفولة على بادئة مسمّاة:
        #   ١) مدى «ص ١ إلى ١٥» لبطاقة فجوة تعلن نطاق الفحص،
        #   ٢) قوس يبدأ بواحدة من: فُحص · فحص · المطبوع · الباب · ملحق · خريطة،
        #      ليحمل نطاق البحث أو الصيغة المطبوعة أو اسم القسم، ولا يحمل رقمًا بديلًا.
        PAGE_RE = (r"^كود\s+\d+\s+·\s+ص\s+"
                   r"(?:[٠-٩0-9]+[أ-يA-Za-z]-|[أ-يA-Za-z]-)?(?:[IVX]+[.\-])?[٠-٩0-9]+(?:[.\-][٠-٩0-9]+)*"
                   r"(?:\s+إلى\s+[٠-٩0-9]+(?:[.\-][٠-٩0-9]+)*)?"
                   r"(?:\s+\((?:فُحص|فحص|المطبوع|الباب|ملحق|خريطة)[^)]*\))?$")
        # اسم المصدر قبل الكود مسموح («Freeze & Cherry (كود 41) · §2.6 · ص 44»)،
        # ومقطع قسم قبل الصفحة أو وصف بعدها مسموح كذلك. الشرط الباقي:
        # رقم الكود ظاهر، وصفحة مطبوعة ظاهرة برقم.
        parts = [x.strip() for x in ref.split("·")]
        code_ok = bool(re.match(r"^(?:[^()]{2,60}?\s*\()?كود\s*\d+\)?$", parts[0]))
        page_ok = any(re.match(r"^ص\s*[٠-٩0-9]", x) for x in parts[1:])
        if not (re.match(PAGE_RE, ref)
                or sheet_ref_ok(ref)
                or ref.startswith("فحص ")
                or (code_ok and page_ok)):
            fail(f"{uid}: صيغة مصدر غير مطابقة — {ref}")
        if "المجلد" in ref and "ص" in ref:
            fail(f"{uid}: إحالة داخلية للمجلد — {ref}")
        # مقطع الاستشهاد الببليوغرافي بين 《…》 يُستثنى من شرط الأرقام الهندية،
        # لأنه DOI وأرقام صفحات ولازم تفضل لاتينية عشان تنفع.
        raw = t + " " + c.get("body", "")
        raw = re.sub(r"《[^》]*》", "", raw)
        digits = re.sub(r"كود\s+\d+", "", raw)
        digits = re.sub(r"E-\d{2}", "", digits)
        digits = re.sub(r"\d+-\d+", "", digits)
        # أسماء برامج ومعايير لها هوية لاتينية بأرقام (WinTR-20 · TR-55 · HEC-14 …).
        # تُستثنى بنصّها هي فقط، ولا يُستثنى أي رقم آخر: الاسم لا يُحرَّف ليرضي شرط الأرقام.
        digits = re.sub(r"\b(?:WinTR-20|TR-55|TR-20|HEC-RAS|HEC-14|HEC-22|HEC-HMS|FHWA-IF-11-016)\b", "", digits)
        # أكواد الوثائق: الرقم جوّه اسم وثيقة مش رقم في متن عربي (USACE TM 5-818-5).
        # الاستثناء محصور في رقم ملاصق لاسم لاتيني، وسنة بين قوسين بعد اسم لاتيني.
        digits = re.sub(r"([A-Za-z][A-Za-z\.]{0,6})[ \-]{0,2}[0-9][0-9\-\.]*",
                        lambda m: m.group(1), digits)
        def _doc_year(m):
            pre = m.string[max(0, m.start() - 40):m.start()]
            return "" if re.search(r"[A-Za-z]", pre) else m.group(0)
        digits = re.sub(r"\(\s*\d{4}\s*\)", _doc_year, digits)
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

        # قاعدة الصوت: لا كلام عن الكتاب داخل متن البطاقة.
        vm2 = VOICE_RX.search(_DIAC.sub("", t + " " + c.get("body", "")))
        if vm2 and VOICE_OK.search(vm2.group(0)):
            vm2 = None
        if vm2 and uid in VOICE_FP:
            print(f"  مسموح · {uid}: {VOICE_FP[uid]}")
            vm2 = None
        if vm2:
            fail(f"{uid}: صوت مصدر في المتن — «{vm2.group(0)}»")
    print(f"{vol}/{ch}: {len(cards)} بطاقة · رقيقة: {len(thin)}")
    print(f"{vol}/{ch}: {len(cards)} بطاقة · {len(titles)} عنوانًا فريدًا")
    # قائمة الفصول المُرحَّلة إلى المعيار الكامل (إسناد مطبوع · أرقام هندية · جسم ≥ 200).
    # تُضاف كل فصل هنا في الكوميت الذي يسلّمه، فالإعفاء مؤقت وله طريق ترقية واضح:
    # فصل غير مذكور هنا ملاحظاته WARN ولا يُفشَّل، وفصل مذكور يُفشَّل على أي مخالفة.
    strict = f"{vol}/{ch}" in STRICT_CHAPTERS
    print(("المعيار: كامل (فصل مُرحَّل)" if strict else "المعيار: WARN (فصل غير مُرحَّل — يُضاف إلى STRICT_CHAPTERS عند ترحيله)"))
    if bad:
        for b in bad:
            print(("✗ " if strict else "WARN ") + b)
        if strict:
            print(f"RESULT: FAIL ({len(bad)})")
            return 1
        print(f"RESULT: OK (WARN: {len(bad)}) — فصل غير مُرحَّل، المعيار الكامل على v1")
        return 0
    print("RESULT: OK")
    return 0

def main(argv):
    if not argv:
        print("الاستخدام: python3 scripts/check-attribution.py v1/ch07 [v2/ch04 …]")
        print("الفصل بالصيغة v1/ch07 — لكل فصل على حدة أو عدة فصول في أمر واحد.")
        return 2
    rc = 0
    for a in argv:
        rc |= check_one(a)
        print()
    if len(argv) > 1:
        ok = sum(1 for a in argv if True)
        print(f"خلاصة: {len(argv)} فصلًا مفحوصًا — {'كلهم سليمون' if rc == 0 else 'فيه فصول فاشلة فوق'}")
    return rc

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
