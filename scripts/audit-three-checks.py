#!/usr/bin/env python3
"""فحص ثلاثي لمجلد موسوعة: (١) رقم في البطاقة مش في وثيقتها (٢) بطاقات الاتجاه (٣) مصطلح WARN.

الاستخدام:
    python3 scripts/audit-three-checks.py v6
    python3 scripts/audit-three-checks.py v6 --docs-dir /downloads
    python3 scripts/audit-three-checks.py v9 104=/downloads/104-usbr-ground-water.pdf 57=/tmp/c57.txt
    python3 scripts/audit-three-checks.py v6 --json > /tmp/v6-audit.json

المبدأ:
  * الفحص الأول (رقم) يقارن كل رقم في البطاقة بنص وثيقتها. إشارة «رقم مش موجود» تعني: يا إما الرقم
    مخترع، يا إما نص الوثيقة عندنا ناقص (صفحة مش مستخرجة). الاتنين بيتحلوا بالرجوع للصفحة، مش بالحذف.
    الفحص بيثبت إن الرقم موجود في الوثيقة، مش إنه في الصفحة المسندة. الصفحة تتحقق بالعين.
  * الفحص الثاني (اتجاه) مش حكم آلي: بيطلّع البطاقات اللي فيها لغة اتجاه (يجب/ممنوع/يقلل/أكبر من…)
    عشان تتقرأ ضد صفحتها. النفي المقلوب أخطر من الغياب، والفحص الآلي مش بيمسكه.
  * الفحص الثالث (مصطلح) أداة تنبيه لغياب المفردات بس. الكلمة موجودة والمعنى مش موجود حالة لا يراها.
    ما يتقالش عنه «المجلد نظيف» — يتقال «N بطاقة رجّعت صفر مصطلح، واتفحصت واحدة واحدة».

المصادر: --docs-dir بيتدوّر على ملفات اسمها <كود>-* أو src<كود>-* (pdf أو txt)، وpdf بيتحوّل بـpdftotext
مرة واحدة ويتخزن في /tmp/audit-text/. أي كود مش متلاقي بيتسجل في «محبوس» بعدد بطاقاته.
"""
import argparse
import collections
import glob
import json
import os
import re
import subprocess
import sys

AR2LAT = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
CACHE = "/tmp/audit-text"
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# لغة الاتجاه: أي بطاقة فيها واحدة من دول تتقرأ ضد صفحتها بالعين.
DIRECTION = re.compile(
    r"لا يجب|غير مقبول|غير مسموح|ممنوع|مسموح|يقلل|يخفض|ينقص|يزيد|يرفع|"
    r"أكبر من|أقل من|أعلى من|أدنى من|قبل|بعد|يجب|إلزامي|لا يجوز"
)

# قاموس المصطلح: عربي ⇒ أشكال إنجليزي محتملة (مفصولة بـ|). مطابقة بعد تطبيع الحروف والشرطات،
# عشان «ground-fault circuit interrupter» تتقري لـGFCI و«Table 6-8.-» تتقري لـTable 6-8.
LEXICON = [
    ("تسرب", "seepage|leakage"), ("رشح", "seepage"), ("نحر", "scour"), ("مفيض", "spillway"),
    ("عبارة", "culvert"), ("سد", "dam"), ("حوض", "watershed|basin|catchment"),
    ("مطر", "rainfall|precipitation"), ("هطول", "rainfall|precipitation"),
    ("تصريف", "discharge"), ("جريان", "runoff|flow"), ("شدة", "intensity"),
    ("زمن التركيز", "timeofconcentration"), ("هيدروغراف", "hydrograph"), ("تخزين", "storage"),
    ("احتجاز", "detention"), ("استبقاء", "retention"), ("رسوبيات", "sediment"), ("تعرية", "erosion"),
    ("فلتر", "filter"), ("دمك", "compaction"), ("رطوبة", "moisture"), ("إجهاد", "stress"),
    ("استقرار", "stability"), ("ميل", "slope|gradient"), ("قمة", "crest"), ("هبوط", "settlement"),
    ("تشغيل", "operation"), ("صيانة", "maintenance"), ("فحص", "inspection"), ("مراقبة", "monitoring"),
    ("عتبة", "threshold"), ("إنذار", "warning"), ("طوارئ", "emergency"), ("مخاطر", "risk"),
    ("تحقيق", "investigation"), ("تقرير", "report"), ("افتراض", "assumption"),
    ("حساسية", "sensitivity"), ("خصم", "discount"), ("كلفة", "cost"), ("منفعة", "benefit"),
    ("إحلال", "replacement"), ("صافي القيمة", "presentvalue"), ("عائد داخلي", "internalrateofreturn"),
    ("مواصفة", "specification"), ("عقد", "contract"), ("مناقصة", "solicitation|bid"),
    ("مقاول", "contractor"), ("مطالبة", "claim"), ("جودة", "quality"), ("مراجعة", "review"),
    ("اختبار", "test"), ("سلامة", "safety"), ("حفر", "excavation"), ("سقالة", "scaffold"),
    ("رافعة", "crane"), ("تأريض", "grounding"), ("حبل", "lanyard|rope"), ("حزام", "harness|belt"),
    ("سجل", "record"), ("محطة", "station"), ("قياس", "measurement"), ("معايرة", "calibration"),
    ("جدول", "table"), ("معادلة", "equation"), ("معامل", "coefficient"), ("تصميم", "design"),
    ("تنفيذ", "construction"), ("تربة", "soil"), ("صخر", "rock"), ("ماء أرضي", "groundwater"),
    ("جوفي", "groundwater"), ("بئر", "well"), ("آبار", "well"), ("ضخ", "pumping"),
    ("سحب", "pumping|drawdown"), ("تغذية", "recharge"), ("خزان جوفي", "aquifer"),
    ("طبقة حاملة", "aquifer"), ("نفاذية", "permeability"), ("موصلية هيدروليكية", "conductivity"),
    ("تخزين نوعي", "storativity"), ("اختبار ضخ", "pumpingtest"), ("نموذج", "model"),
    ("شبكة", "network"), ("عقدة", "node"), ("أنبوب", "pipe"), ("مضخة", "pump"), ("صمام", "valve"),
    ("ضغط", "pressure"), ("رأس", "head"), ("قناة", "channel"), ("مجرى", "channel|stream|reach"),
    ("مقطع", "section|cross"), ("خشونة", "roughness"), ("جسر", "bridge"), ("دعامة", "pier"),
    ("انقباض", "contraction"), ("سرعة", "velocity"), ("عمق", "depth"), ("تهدئة", "stilling"),
    ("بوابة", "gate"), ("ماسورة", "pipe|barrel"), ("مخرج", "outlet"), ("مدخل", "inlet"),
    ("سعة", "capacity|storage|retention"), ("مساحة", "area"), ("ملوحة", "salinity"), ("نترات", "nitrate"),
    ("تلوث", "contamination"), ("معالجة", "treatment"), ("منسوب", "elevation|level"),
    ("تكرار", "returnperiod|frequency"), ("حساس", "sensitivity"),
]


def norm_num(text):
    """أرقام عربية ⇒ لاتينية، وشيل الفواصل داخل الأرقام (2 608 425 ⇒ 2608425)."""
    text = text.translate(AR2LAT)
    return re.sub(r"(?<=\d)[,\u2009\u00a0 ](?=\d)", "", text)


def flat(text):
    return re.sub(r"\s+", " ", text)


def norm_words(text):
    """تطبيع للمصطلح: حروف صغيرة، شيل كل حاجة مش حرف أو رقم (شرطات، مسافات، نقط)."""
    return re.sub(r"[^a-z0-9]", "", text.lower())


def text_of(path):
    """نص الملف: pdf يتحول بـpdftotext مرة واحدة وبيتخزن؛ txt يتقري زي ما هو."""
    if path.lower().endswith(".pdf"):
        os.makedirs(CACHE, exist_ok=True)
        out = os.path.join(CACHE, os.path.basename(path) + ".txt")
        if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(path):
            subprocess.run(["pdftotext", "-layout", path, out], check=True)
        path = out
    with open(path, encoding="utf-8", errors="replace") as fh:
        return fh.read()


def discover(code, docs_dir):
    """أول ملف في docs_dir اسمه <كود>-* أو src<كود>-*."""
    for pattern in (f"{code}-*", f"src{code}-*", f"{code} *"):
        hits = sorted(glob.glob(os.path.join(docs_dir, pattern)))
        if hits:
            return hits[0]
    return None


def audit(volume, docs, docs_dir):
    cards = 0
    sourced = 0
    gaps = 0
    checked = 0
    num_flags = []
    direction = []
    term_warn = []
    blocked = collections.Counter()
    codes = collections.Counter()
    texts = {}

    for path in sorted(glob.glob(os.path.join(REPO, "content/encyclopedia", volume, "*", "cards.json"))):
        chapter = os.path.basename(os.path.dirname(path))
        with open(path, encoding="utf-8") as fh:
            doc = json.load(fh)
        for card in doc.get("cards", []):
            cards += 1
            ref = str(card.get("source_ref", ""))
            match = re.match(r"كود\s*(\d+)", ref)
            if not match:
                if "فجوة" in ref:
                    gaps += 1
                continue
            sourced += 1
            code = match.group(1)
            codes[code] += 1
            if code not in texts:
                source = docs.get(code) or discover(code, docs_dir)
                texts[code] = norm_num(flat(text_of(source))) if source else ""
                if not texts[code]:
                    texts[code] = ""
            raw = texts[code]
            if not raw:
                blocked[code] += 1
                continue
            checked += 1
            body = card.get("body", "") + " " + str(card.get("title", ""))
            numbers = set(re.findall(r"\d+(?:\.\d+)?", norm_num(body)))
            missing = sorted(n for n in numbers if n not in raw)
            if missing:
                num_flags.append({"unit": card["unit_id"], "chapter": chapter, "ref": ref, "missing": missing})
            if DIRECTION.search(card.get("body", "")):
                direction.append({"unit": card["unit_id"], "chapter": chapter, "ref": ref,
                                  "body": card.get("body", "")[:160]})
            flat_words = norm_words(raw)
            terms = [(ar, en) for ar, en in LEXICON if ar in body]
            zero = [ar for ar, en in terms
                    if not any(norm_words(v) in flat_words for v in en.split("|"))]
            if zero:
                term_warn.append({"unit": card["unit_id"], "chapter": chapter, "ref": ref, "zero_terms": zero})

    return {
        "volume": volume,
        "cards": cards,
        "sourced": sourced,
        "checked": checked,
        "gaps": gaps,
        "codes": dict(sorted(codes.items(), key=lambda kv: -kv[1])),
        "blocked": dict(sorted(blocked.items(), key=lambda kv: -kv[1])),
        "num_flags": num_flags,
        "direction": direction,
        "term_warn": term_warn,
    }


def main():
    parser = argparse.ArgumentParser(description="فحص ثلاثي لمجلد موسوعة (رقم · اتجاه · مصطلح).")
    parser.add_argument("volume", help="المجلد، مثل v6 أو v9")
    parser.add_argument("docs", nargs="*", help="تجاوزات بالشكل كود=مسار")
    parser.add_argument("--docs-dir", default="/downloads", help="مجلد البحث عن ملفات المصادر")
    parser.add_argument("--json", action="store_true", help="اطبع JSON كامل")
    args, extra = parser.parse_known_args()
    args.docs = list(args.docs) + [x for x in extra if "=" in x]

    docs = {}
    for item in args.docs:
        code, path = item.split("=", 1)
        docs[code.strip()] = path

    result = audit(args.volume, docs, args.docs_dir)
    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=1))
        return 0

    print(f"== {result['volume']}")
    print(f"بطاقات {result['cards']} · مسندة {result['sourced']} · مفحوصة {result['checked']} · "
          f"فجوات معلنة {result['gaps']}")
    print(f"أكواد: {result['codes']}")
    if result["blocked"]:
        print(f"محبوس على ملفات مش موجودة: {result['blocked']} "
              f"(= {sum(result['blocked'].values())} بطاقة)")
    print()
    print(f"١) أرقام مش موجودة في نص الوثيقة: {len(result['num_flags'])}")
    for item in result["num_flags"]:
        print(f"   {item['unit']} | {item['ref']} | {item['missing']}")
    print()
    print(f"٢) بطاقات اتجاه (تتقرأ ضد صفحتها بالعين): {len(result['direction'])}")
    for item in result["direction"]:
        print(f"   {item['unit']} | {item['ref']} | {item['body']}")
    print()
    print(f"٣) مصطلح WARN (المفردات غايبة — مش حكم على المعنى): {len(result['term_warn'])}")
    for item in result["term_warn"]:
        print(f"   {item['unit']} | {item['ref']} | {item['zero_terms']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
