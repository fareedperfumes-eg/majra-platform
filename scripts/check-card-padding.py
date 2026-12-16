#!/usr/bin/env python3
"""scripts/check-card-padding.py — بوابة الحشو في بطاقات الموسوعة.

شرط واحد FAIL:

جملتين في نفس البطاقة نسبة تشابههما > ٠٫٨٥ — النسخ بصياغة تانية.
(٠٫٦ جرّبناه وطلع إيجابيات كاذبة: «ما الخصائص المطلوبة» مقابل «ما دقة الأرقام المطلوبة».)

وبدايات الحشو من docs/card-padding-starts.txt بقت **تحذير في التقرير مش FAIL**:
«ومن هنا أن نسبة الاسترجاع قرار اقتصادي وفني معًا» جملة سليمة بتحمل حقيقة،
والأداة اللي بتكسر على كلام سليم بتتشال.

السقف المسجّل في docs/card-padding-baseline.txt (سطر لكل إصابة تشابه). زيادة = FAIL،
ونزول لازم يتحدّث الملف والثابت في السكربت في نفس الكوميت.
"""
import glob
import json
import os
import re
import sys
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARDS = os.path.join(ROOT, "content/encyclopedia")
STARTS = os.path.join(ROOT, "docs/card-padding-starts.txt")
BASE = os.path.join(ROOT, "docs/card-padding-baseline.txt")
CEILING_MAX = 2  # ١٦ ديسمبر ٢٠٢٦ (قرار المالك): V13.11.024 — مش حشو: تلات حدود رياضية مختلفة في قايمة واحدة، والتشابه جاي من إن الحدود نفسها متشابهة. مفيش جملة مكررة في المتن.  # ١٥ ديسمبر ٢٠٢٦: V15.11.326 — جملة واحدة مكررة في متن بطاقة واحدة (عيب محتوى مسجّل بالاسم، مش بطاقة مكررة). السقف بينزل بس.  # أدنى سقف مسجّل — ينزل بس (البوابات بقت على التشابه بس)
SIM = 0.85
MIN_WORDS = 4
FIELDS = ("title", "body", "note", "support", "method", "derivation", "scope", "terms")

write_baseline = "--write-baseline" in sys.argv


def norm(s):
    s = unicodedata.normalize("NFKC", str(s or "")).lower()
    s = re.sub(r"[\u064B-\u0652\u0670]", "", s)
    for a, b in (("إ", "ا"), ("أ", "ا"), ("آ", "ا"), ("ى", "ي"), ("ة", "ه")):
        s = s.replace(a, b)
    s = re.sub(r"[^\w]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def sentences(text):
    if not isinstance(text, str):
        return []
    out = []
    for part in re.split(r"[.؟!؛\n]+", text):
        n = norm(part)
        if len(n.split()) >= MIN_WORDS:
            out.append((part.strip(), n))
    return out


starts = []
if os.path.exists(STARTS):
    for line in open(STARTS, encoding="utf-8"):
        line = line.strip()
        if line and not line.startswith("#"):
            starts.append(norm(line))


def jaccard(a, b):
    A, B = set(a.split()), set(b.split())
    if not A or not B:
        return 0.0
    return len(A & B) / len(A | B)


hits = []
warns = []
total = 0
for path in sorted(glob.glob(os.path.join(CARDS, "*", "*", "cards.json"))):
    for c in json.load(open(path, encoding="utf-8")).get("cards") or []:
        total += 1
        uid = c.get("unit_id")
        for field in FIELDS:
            sents = sentences(c.get(field))
            for raw, n in sents:
                if any(n.startswith(s) for s in starts):
                    warns.append(f"{uid}|start|{raw[:90].strip()}")
            for i in range(len(sents)):
                # ١٥ ديسمبر ٢٠٢٦: صفوف الجداول القصيرة («L=2000 m, S=0.01» و«S=0.02») بتتقارن
                # وتطلع «حشو» وهي أرقام مختلفة. الحشو جملة متكررة، والجملة أقل من ٨ كلمات
                # مش جملة — بتتخطى. V8.5.152 كان الإيجاب الكاذب الوحيد في الشجرة.
                if len(sents[i][1].split()) < 8:
                    continue
                for j in range(i + 1, len(sents)):
                    if len(sents[j][1].split()) < 8:
                        continue
                    if jaccard(sents[i][1], sents[j][1]) > SIM:
                        hits.append(f"{uid}|dup|{sents[i][0][:70].strip()}")

hits = sorted(set(hits))
warns = sorted(set(warns))

if write_baseline:
    with open(BASE, "w", encoding="utf-8") as f:
        f.write("# إصابات الحشو المسجّلة بالاسم (بطاقة|نوع|نص). السقف ممنوع يزيد: أي إصابة جديدة = FAIL، وأي إصابة بتتشال لازم تتشال من هنا ويتحدّث CEILING_MAX في السكربت في نفس الكوميت.\n")
        for h in hits:
            f.write(h + "\n")
    print("اتكتب السقف: %d إصابة في %d بطاقة (من %d)" % (len(hits), len({h.split("|")[0] for h in hits}), total))
    sys.exit(0)

base = []
if os.path.exists(BASE):
    base = [l.strip() for l in open(BASE, encoding="utf-8") if l.strip() and not l.startswith("#")]
baseset = set(base)
cur = set(hits)
fresh = [h for h in hits if h not in baseset]
fixed = [b for b in base if b not in cur]

print("بطاقات: %d · إصابات تشابه: %d · السقف المسجّل: %s · أدنى سقف مسموح: %d" % (total, len(hits), len(base) if base else "مش متأسس", CEILING_MAX))
print("  تحذير بدايات الحشو (مش FAIL): %d في %d بطاقة" % (len(warns), len({w.split("|")[0] for w in warns})))
for w in warns[:10]:
    print("    ~", w)

fails = []
if not os.path.exists(BASE):
    fails.append("السقف مش متأسس (%s)" % os.path.relpath(BASE, ROOT))
elif len(hits) > CEILING_MAX:
    fails.append("السقف اتزوّد: %d فوق أدنى سقف مسجّل %d" % (len(hits), CEILING_MAX))
elif fresh:
    fails.append("%d إصابة جديدة فوق السقف %d: %s" % (len(fresh), len(base), " · ".join(fresh[:4])))
elif len(hits) < len(base):
    fails.append("السقف نزل %d → %d — حدّث الملف والثابت في نفس الكوميت" % (len(base), len(hits)))

if fails:
    print("")
    for f in fails:
        print("RESULT: FAIL —", f)
    sys.exit(1)
print("")
print("RESULT: OK — صفر حشو جديد (%d مسجّلة بالاسم)" % len(hits))
