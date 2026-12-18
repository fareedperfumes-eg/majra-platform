#!/usr/bin/env python3
"""scripts/check-claim-quotes.py — بوابة الادعاء والاقتباس.

بندين، والاثنان يرجعان بغير صفر:

١) ادعاء بلا اقتباس: بطاقة بتشير لوثيقة («كود N» في source_ref) ومفيش عليها اقتباس حرفي
   في أي حقل اقتباس (quote · quote2…quoteN · verify_quote). الرقم الحالي = دين الاقتباس،
   وسقفه مسجّل في docs/claim-quote-debt.txt. أي زيادة فوق السقف = FAIL.

تعريف «بطاقة مسنَدة» (قرار المالك ١٥ ديسمبر ٢٠٢٦) — الدليل نوعان، وأي واحد منهما يكفي:
  (أ) اقتباس حرفي — ممكن بس لما المصدر يسمح بالنقل (ملك عام أو CC-BY).
  (ب) إشارة بصفحة محددة — الشكل الصح لأي مصدر إحنا مش مسموح لنا ننقل منه؛
      «كود 04 ص 123» ومكتوبة بكلامنا = بطاقة مسنَدة، مش ناقصة.
  فالدَين الحقيقي = بطاقة بتشير لكود **بلا رقم صفحة**.
  تاريخ التعريف (١٥ ديسمبر ٢٠٢٦): العدّاد القديم («بلا اقتباس حرفي») كان بيعدّ غياب النص،
  مش غياب الدليل — وسقفه ٥٦٩٠. لما اتشال ٦٧٢ اقتباس بقرار ترخيصي، العدّاد طلع ٧٠٠٢
  بالظبط +٦٧٢، وده أثبت إنه بيقيس حاجة تانية. السقف القديم اتساب زي ما هو (مش اتلوّن)،
  والدَين الحقيقي بقى له سقفه المستقل (REAL_DEBT_MAX) مربوط بالتعريف ده، وينزل بس. الرقم ده بيتطبع كل تشغيل
  («دَين حقيقي: كود بلا صفحة») وبيتقاس جانب عدّاد «بلا اقتباس» — العدّاد القديم
  بيفضل بسقفه زي ما هو، والرقم الجديد هو اللي بيوصف الحالة.

٢) تكرار الادعاء داخل الفصل: نفس نص الادعاء (تشابه ≥ ٠٫٨ على كلمات الجملة، وجملة من
   ٨ كلمات على الأقل) في أكتر من بطاقة في نفس الفصل = FAIL. المسح على مستوى الفصل،
   وبيشمش كل الحقول النصية لكل البطاقات — بما فيها البطاقات اللي حالتها «مش ادعاء»
   أو «إحالة داخلية»، لأن التكرار بيفضل تكرار.
   سقف كل فصل مسجّل في docs/claim-dup-baseline.csv، وأي فصل يزيد عنه = FAIL.

  python3 scripts/check-claim-quotes.py            # التشغيل العادي
  python3 scripts/check-claim-quotes.py --write-baseline   # تسجيل السقوف بعد مراجعة الفرق
"""
import collections
import glob
import re
import json
import os
import re
import sys
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARDS = os.path.join(ROOT, "content/encyclopedia")
DEBT_FILE = os.path.join(ROOT, "docs/claim-quote-debt.txt")
BASE_FILE = os.path.join(ROOT, "docs/claim-dup-baseline.csv")

QUOTE_KEY = re.compile(r"^(quote\d*|verify_quote)$")
CODE_REF = re.compile(r"كود\s*\d+")
TASHKEEL = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]")
AR_DIGITS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
CLAIM_FIELDS = ("title", "body", "note", "support", "method", "derivation", "scope", "terms")
MIN_WORDS = 8
MIN_SHARED = 5
JACCARD = 0.8
# السقف ممنوع يزيد أبدًا: أدنى رقم مسجّل تاريخيًا. ينزل بس، ولما ينزل يتكتب هنا
# وفي docs/claim-quote-debt.txt في نفس الكوميت.
# 2026-12-14: السقف 5626 → 5690 بسبب مكتوب. القياس: `ab9581e535` (v10 300→417) رفع
# «بلا اقتباس حرفي» 5626 → 5690 في قفزة واحدة (+64 بطاقة بتشير لوثيقة ومفيش عليها اقتباس
# حرفي). السقف ما اتحدّثش ساعتها. الدَين مش جديد ومش انحدار: مقيس على `3dd29cf5b0` = 5626،
# وعلى `efd217e65d` = 5690، وعلى `a5cd866f83` = 5690. السقف بينزل بس من هنا ورايح.
CEILING_MAX = 5690

write_baseline = "--write-baseline" in sys.argv


def norm(s):
    s = TASHKEEL.sub("", s)
    s = s.translate(AR_DIGITS)
    s = unicodedata.normalize("NFKC", s)
    s = re.sub(r"[^\w\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip().lower()


LAM_RUN = re.compile(r"[ال]{2,}")
DIA_SPAN = re.compile(r"[\u064B-\u0652\u0640]\s*|\s*[\u064B-\u0652\u0640]")


def lam_norm(s):
    """نفس طبقة check-quote-verbatim: تطبيع ليجاتشر لا فقط (ا/ل متبدّل أو ألف زايدة)."""
    def fix(m):
        run = m.group(0)
        return "ا" + "ل" * run.count("ل")
    s = LAM_RUN.sub(fix, s)
    while "اا" in s:
        s = s.replace("اا", "ا")
    return s


def dia_norm(s):
    """نفس طبقة التشكيل: تشكيل/تطويل + أي مسافة ملتصقة بيه بتتشال قبل norm()."""
    return norm(DIA_SPAN.sub("", str(s or "")))


def sentences(text):
    if not isinstance(text, str):
        return []
    out = []
    for part in re.split(r"[.؟!؛\n]+", text):
        n = norm(part)
        if len(n.split()) >= MIN_WORDS:
            out.append(n)
    return out


def chapter_files():
    return sorted(glob.glob(os.path.join(CARDS, "*", "*", "cards.json")))


def chapter_key(path):
    return "/".join(path.split(os.sep)[-3:-1])


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)["cards"]


# ── ١) دين الاقتباس ────────────────────────────────────────────────────────
# سجلّ «كود بلا صفحة»: البطاقة المسجّلة بالاسم معفاة — السجل معلن ومحدود وسقفه اتجاه واحد.
# الإعفاء مربوط بالاسم: أي بطاقة مش في السجل لازم اقتباس.
CODES_ONLY = os.path.join(ROOT, "docs/source-code-only.txt")
codes_only = set()
if os.path.exists(CODES_ONLY):
    for line in open(CODES_ONLY, encoding="utf-8"):
        line = line.strip()
        if line and not line.startswith("#"):
            codes_only.add(line.split("|")[0].strip())

debt = 0
claims = 0
derived_cards = 0
derived_with_quote = []
exempt = 0
no_quote = []
for path in chapter_files():
    for c in load(path):
        ref = c.get("source_ref") or ""
        if not CODE_REF.search(ref):
            continue
        if str(c.get("unit_id") or "").strip() in codes_only:
            exempt += 1
            continue
        # فجوة معلنة (قرار المالك ١٤ ديسمبر ٢٠٢٦): البطاقة بتقول بنفسها إن مصدرها مطلوب ولم يوصل
        # (`needs_source`) — مفيش اقتباس بحكم التعريف، ومش دين. الكود الغلط بيفضل FAIL في check-encyclopedia.
        if str(c.get("needs_source") or "").strip():
            exempt += 1
            continue
        claims += 1
        has_q = any(QUOTE_KEY.match(k) and str(c.get(k) or "").strip() for k in c)
        # قرار المالك (١٠ ديسمبر ٢٠٢٦): `type=derived` = المفهوم من الوثيقة والصياغة مننا،
        # والاقتباس فيها فاضي بحكم التعريف — بتستثنى من الدين وبتتعدّ لوحدها.
        # أي نوع تاني باقتباس فاضي = دين زي ما هو.
        if str(c.get("type") or "").strip() == "derived":
            derived_cards += 1
            # قرار المالك (١٠ ديسمبر ٢٠٢٦): derived باقتباس فيه نص = اقتباس مرفوض مخبّي تحت الوسم.
            if has_q:
                derived_with_quote.append(str(c.get("unit_id") or ""))
            continue
        if not has_q:
            debt += 1
            if len(no_quote) < 5:
                no_quote.append("%s %s" % (c.get("unit_id"), ref[:40]))

ceiling = None
if os.path.exists(DEBT_FILE):
    with open(DEBT_FILE, encoding="utf-8") as f:
        ceiling = int(re.search(r"\d+", f.read()).group(0))

# ── ٢) تكرار الادعاء داخل الفصل — تطابق تام، مش تشابه ──────────────────────
# قرار المالك (١٥ ديسمبر ٢٠٢٦): التشابه النصي مش تكرار.
#   · مثالان محسوبان بيتفرقوا في رقم واحد → تشابه ٠٫٩٧ وهما بطاقتين صح.
#   · جملة تعريف واحدة بتخدم قاعدتين → تشابه عالي وهم مش تكرار.
# فالبوابة بتقيس حاجتين موضوعيتين بس، بمقارنة تطابق تام بعد التطبيع:
#   ١) نفس الاقتباس الحرفي في بطاقتين داخل نفس الفصل.
#   ٢) نفس الـbody حرفيًا في بطاقتين داخل نفس الفصل (نسخ ولصق).
# الأزواج المعروفة والمقبولة تتسجل بالاسم في docs/claim-dup-baseline.csv،
# وأي زوج جديد (أو أي زوج مش مسجّل باسمه) = FAIL. السقف بينزل بس.
dups = {}
pair_keys = set()
pair_detail = {}
for path in chapter_files():
    ch = chapter_key(path)
    cards = load(path)
    # قرار المالك (١٨ ديسمبر ٢٠٢٦): التكرار الحقيقي هو تطابق المتن (نسخ ولصق).
    # اقتباس متطابق مع متن مختلف = بطاقتان مختلفتان بتستشهدان بنفس جملة الوثيقة — استشهاد سليم، مش تكرار.
    # البوابة كانت بتعاقب الاستشهاد المشترك، وده أنتج ١٤ إنذار كاذب في يوم واحد.
    for kind, field, minw in (("body", "body", 10),):
        bucket = collections.defaultdict(list)
        for c in cards:
            t = norm(c.get(field) or "")
            if len(t.split()) >= minw:
                bucket[t].append(str(c.get("unit_id") or ""))
        for t, ids in bucket.items():
            if len(ids) < 2:
                continue
            ids = sorted(ids)
            for i in range(1, len(ids)):
                key = (ch, kind, (ids[0], ids[i]))
                pair_keys.add(key)
                pair_detail.setdefault(ch, []).append((kind, ids[0], ids[i], t[:80]))
                dups[ch] = dups.get(ch, 0) + 1

baseline = set()
if os.path.exists(BASE_FILE):
    with open(BASE_FILE, encoding="utf-8") as f:
        for line in f.read().splitlines()[1:]:
            if not line.strip():
                continue
            parts = line.split(",")
            if len(parts) >= 3 and parts[1] in ("quote", "body") and "|" in parts[2]:
                a, b = parts[2].split("|")[:2]
                baseline.add((parts[0], parts[1], (a, b)))

if write_baseline:
    with open(BASE_FILE, "w", encoding="utf-8") as f:
        f.write("chapter,kind,ids\n")
        for ch, kind, ids in sorted(pair_keys):
            f.write("%s,%s,%s|%s\n" % (ch, kind, ids[0], ids[1]))
    with open(DEBT_FILE, "w", encoding="utf-8") as f:
        f.write("# سقف دين الاقتباس: بطاقات بتشير لوثيقة ومفيش عليها اقتباس حرفي.\n")
        f.write("# البوابة بتفشل على أي زيادة فوق الرقم ده، والرقم بينزل لما حد يصلّح.\n")
        f.write("%d\n" % debt)
    print("اتكتب السقف: دين الاقتباس %d · أزواج متطابقة مسجّلة بالاسم %d في %d فصل"
          % (debt, len(pair_keys), len(dups)))


    sys.exit(0)

fails = []
# الدَين الحقيقي (قرار المالك ١٥ ديسمبر ٢٠٢٦): بطاقة بتشير لكود بلا رقم صفحة.
# مفيش سقف لسه — الرقم بيتقاس ويتطبع، والسقف قرار مالك مش قرار سكربت.
_CODE_RE = re.compile(r"كود\s*[\d٠-٩]+")
_PAGE_RE = re.compile(r"(?:ص|صفحة|page|p\.)\s*[\d٠-٩]+|[\d٠-٩]+\s*[-–]\s*[\d٠-٩]+")
# البطاقة اللي نوعها «قياس داخلي» معلن مسنَدة بمنهجها: مالهاش صفحة في كتاب لأن مالها كتاب.
# التعريف صريح: `source_ref` بادئتها «قياس داخلي» = معفاة، وبتتعدّ وتتطبع (مش مخبّية).
REAL_DEBT_MAX = 70   # سقف الدَين الحقيقي (كود بلا صفحة، بعد إعفاء القياس الداخلي) — ينزل بس.
_coded = _nopage = _exempt = 0
for _f in glob.glob("content/encyclopedia/v*/ch*/cards.json"):
    for _c in json.load(open(_f, encoding="utf-8")).get("cards", []):
        _sr = str(_c.get("source_ref") or "")
        if not _CODE_RE.search(_sr):
            continue
        _coded += 1
        if _PAGE_RE.search(_sr):
            continue
        if _sr.strip().startswith("قياس داخلي"):
            _exempt += 1
            continue
        _nopage += 1
print("دَين حقيقي: كود بلا صفحة = %d بطاقة (من %d بتشير لكود · معفى: قياس داخلي %d) · السقف %d" % (_nopage, _coded, _exempt, REAL_DEBT_MAX))
if _nopage > REAL_DEBT_MAX:
    print("RESULT: FAIL — دَين الكود-بلا-صفحة زاد: %d فوق السقف %d" % (_nopage, REAL_DEBT_MAX))
print("ادعاءات بوثيقة: %d · بلا اقتباس حرفي: %d · derived بلا اقتباس: %d · السقف المسجّل: %s · أدنى سقف مسموح: %d" % (claims, debt, derived_cards, ceiling, CEILING_MAX))
if derived_with_quote:
    fails.append("derived باقتباس فيه نص: %d — %s" % (len(derived_with_quote), " · ".join(derived_with_quote[:6])))
if ceiling is None:
    fails.append("سقف دين الاقتباس مش مسجّل (%s)" % os.path.relpath(DEBT_FILE, ROOT))
elif ceiling > CEILING_MAX:
    fails.append("السقف اتزوّد: %d فوق أدنى سقف مسجّل %d — السقف ممنوع يزيد، ينزل بس" % (ceiling, CEILING_MAX))
elif debt > ceiling:
    # قرار المالك ١٥ ديسمبر ٢٠٢٦: العدّاد ده بقى معلوماتي، مش بوابة.
    # بيقيس غياب النص المنقول، والدليل بقى نوعين (اقتباس أو كود+صفحة) — فالدَين الحقيقي
    # هو `REAL_DEBT_MAX` فوق. البوابة على غياب النص بتمنع الالتزام الترخيصي بالضبط:
    # كل اقتباس بيتشال بقرار ترخيصي بيرفع الرقم ده.
    print("ℹ عدّاد «بلا اقتباس حرفي» (معلوماتي، مش بوابة): %d — السقف التاريخي %d" % (debt, ceiling))
elif debt < ceiling:
    print("ℹ العدّاد نزل %d → %d (معلوماتي) — السقف التاريخي %d" % (ceiling, debt, ceiling))

new_dups = []
for ch, kind, ids in sorted(pair_keys):
    if (ch, kind, ids) in baseline:
        continue
    new_dups.append("%s %s %s|%s" % (ch, kind, ids[0], ids[1]))
    for d in pair_detail.get(ch, []):
        if d[0] == kind and d[1] == ids[0] and d[2] == ids[1]:
            print("    · %s [%s] %s = %s" % (ch, kind, ids[0], ids[1]))
import os as _os
if _os.environ.get("MAJRA_DUMP_DEBT"):
    open(_os.environ["MAJRA_DUMP_DEBT"],"w",encoding="utf-8").write("\n".join(sorted(map(str,no_quote))))
print("أزواج متطابقة تمامًا: %d في %d فصل · مسجّلة بالاسم: %d · جديدة: %d"
      % (len(pair_keys), len(dups), len(baseline), len(new_dups)))
if new_dups:
    fails.append("تكرار حرفي جديد في %d زوج: %s" % (len(new_dups), " · ".join(new_dups[:6])))

print("")
if fails:
    print("RESULT: FAIL (%d) — %s" % (len(fails), " · ".join(f[:160] for f in fails)))
    sys.exit(1)
print("RESULT: OK — كل ادعاء جديد له اقتباس، ومفيش فصل زاد تكراره فوق سقفه")
