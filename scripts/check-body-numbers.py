#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/check-body-numbers.py — رقم في المتن لازم يكون له مصدر.

قرار المالك ١١ ديسمبر ٢٠٢٦: «رقم في المتن بلا اقتباس مغطّي ليه ولا needs_eye = رفض».
السبب: البوابة كانت تفحص الاقتباس فقط، وحقل body كان بيعدّي بلا فحص، فأي رقم
يوضع في المتن بيسيب المنظومة كلها (C-0305: «سبعة أمتار… أربعين سنتيمترًا» واقتباسه فاضي).

النطاق: البطاقات الجديدة أو اللي متنها اتغيّر من GATE_BASE_REF (افتراضي HEAD~1).
القديم مش داخل الحكم — ده دين قديم ليه سقفه، زي check-new-material-numbers.
مفيش تغيير = NOT_MEASURED، وبيبان في التقرير إن البوابة مش بتقيس حاجة.

التغطية: الرقم بيتطابق مع الاقتباس بعد تطبيع الأرقام العربية-الهندية والفواصل
والمسافات. الاستثناء: البطاقة عليها quote_verified_visual (الإعفاء البصري
بصورة) أو needs_eye = true أو source_error (تصحيح موثّق).
"""
import io
import json
import os
import re
import subprocess
import sys
import glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get('GATE_BASE_REF', 'HEAD~1')

AR_DIGITS = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
NUM_RE = re.compile(r'[0-9\u0660-\u0669]+(?:[.,٫][0-9\u0660-\u0669]+)*')
# مراجع الأشكال والجداول والفصول مش قيم تصميم: «شكل (33)» و«نموذج 3» و«ص 12»
# لو دخلت الحكم، البوابة هتطلب مصدرًا لرقم الشكل وتضغط على القارئ يخترع اقتباسًا.
# قرار المالك ١٤ ديسمبر ٢٠٢٦: الإحالة بالإنجليزي كانت بتعدّي (Figure 11.2 · Table 8.11)
# فتتحوّل لـ«رقم في المتن بلا مصدر» وهي مرجع شكل/جدول. نفس الاستثناء بالعربي والإنجليزي.
# قرار المالك ١٤ ديسمبر ٢٠٢٦: الإحالة بالإنجليزي كانت بتعدّي (Figure 11.2 · Table 8.11)
# فتتحوّل لـ«رقم في المتن بلا مصدر» وهي مرجع شكل/جدول — نفس استثناء العربي.
# التطابق المباشر: كلمة الإحالة ملزوقة بالرقم. والنافذة: كلمة الإحالة ثم وصف قصير
# بلا أرقام («قائمة الأشكال كاملة من 2.1») — بكلمة مستقلة، لأن «ص» جوّه «صبّ» مش إحالة.
_REF_WORDS = (r'(?:شكل|أشكال|نموذج|رسم|رسومات|جدول|جداول|صفحة|شريحة|فصل|قسم|ملحق|رقم'
              r'|figure|figures|fig\.?|table|tables|tab\.?|section|sect\.?|chapter|ch\.?'
              r'|appendix|plate|photo|equation|eq\.?)')
# «رقم» خارج نافذة الوصف: «الرقم الهيدروجيني 7.2» قيمة حقيقية مش إحالة.
_REF_WINDOW = _REF_WORDS.replace('|رقم', '')
REF_CONTEXT = re.compile(
    r'(?:(?<![^\s(\[\«"])(?:' + _REF_WORDS + r'|ص)(?![^\s)\]\.,:؛])'
    r'|(?<![^\s(\[\«"])(?:ال)?' + _REF_WINDOW + r'[^\d\n]{0,20})'
    r'[\s\(\[]*$',
    re.IGNORECASE)
SUPERSCRIPT = re.compile(r'^[\u207B\u207A\u2070\u00B9\u00B2\u00B3\u2074-\u2079]')
UNIT_AFTER = re.compile(r'^\s*(متر|م\b|سم|سنتيمتر|مم|ملليمتر|لتر|كجم|كيلو|طن|بوصة|ساعة|يوم|دقيقة|درجة|٪|%|أضعاف)')
WORDS = [
    'واحد', 'اثنين', 'اثنتين', 'ثلاثة', 'ثلاث', 'أربعة', 'أربع', 'خمسة', 'خمس',
    'ستة', 'ست', 'سبعة', 'سبع', 'ثمانية', 'ثماني', 'تسعة', 'تسع', 'عشرة', 'عشر',
    'عشرين', 'ثلاثين', 'أربعين', 'خمسين', 'ستين', 'سبعين', 'ثمانين', 'تسعين',
    'مئة', 'مائة', 'مئتين', 'ألف', 'آلاف', 'مليون', 'نصف', 'ثلث', 'ربع',
]


def git(args):
    return subprocess.run(['git'] + args, cwd=ROOT, capture_output=True, text=True).stdout


def cards_at(rev):
    out = {}
    files = git(['ls-tree', '-r', '--name-only', rev, '--', 'content/encyclopedia']).splitlines()
    for f in files:
        if not f.endswith('/cards.json'):
            continue
        try:
            doc = json.loads(git(['show', '%s:%s' % (rev, f)]))
        except Exception:
            continue
        for c in doc.get('cards') or []:
            key = str(c.get('unit_id') or c.get('ref') or '')
            out[key] = c
    return out


# قرار المالك ١٤ ديسمبر ٢٠٢٦: «عشرين» = 20. كلمات الأعداد تدوين مش فجوة —
# نفس منطق الكسور المطبوعة (1-1/2) والأرقام العربية-الهندية. التطبيع قبل المطابقة.
WORD_TO_DIGIT = {
    'واحد': '1', 'اثنين': '2', 'اثنتين': '2', 'ثلاثة': '3', 'ثلاث': '3',
    'أربعة': '4', 'أربع': '4', 'خمسة': '5', 'خمس': '5', 'ستة': '6', 'ست': '6',
    'سبعة': '7', 'سبع': '7', 'ثمانية': '8', 'ثماني': '8', 'تسعة': '9', 'تسع': '9',
    'عشرة': '10', 'عشر': '10', 'عشرين': '20', 'ثلاثين': '30', 'أربعين': '40',
    'خمسين': '50', 'ستين': '60', 'سبعين': '70', 'ثمانين': '80', 'تسعين': '90',
    'مئة': '100', 'مائة': '100', 'مئتين': '200',
    # ألف/مليون خارج التطبيع: الاقتباس الإنجليزي بيقول thousand/million،
    # ومطابقة كلمة عربية بكلمة إنجليزية ممنوعة (قرار المالك ١٤ ديسمبر ٢٠٢٦).
    # نصف/ثلث/ربع خارج التطبيع: الاقتباس الإنجليزي بيقول half/one-third، فالتحويل
    # بيخلق فجوة وهمية. القيمة الحقيقية بتظهر مع وحدة («نصف متر») وبيغطيها UNIT_AFTER.

}
_WORD_RE = re.compile(r'(?<![\u0621-\u064A])(' + '|'.join(sorted(WORD_TO_DIGIT, key=len, reverse=True)) + r')(?![\u0621-\u064A])')


def norm(s):
    s = str(s or '').translate(AR_DIGITS)
    s = _WORD_RE.sub(lambda mm: WORD_TO_DIGIT[mm.group(1)], s)
    s = s.replace('٫', '.').replace('٬', '').replace(',', '')
    s = re.sub(r'\s+', ' ', s)
    return s


# أسماء المصادر: التوكن اللي فيه حروف ورقم (FAO-56 · IMERG V06 · Sentinel-1 · SCS-CN · HEC-HMS)
# اسم مرجع مش ادعاء رقمي. القايمة بتتجمّع من البيانات نفسها: سجل المصادر + كل source_ref
# + أسماء ملفات المكتبة. قرار المالك ١٦ ديسمبر ٢٠٢٦.
_SRC_TOKEN_RE = re.compile(r'[A-Za-z][A-Za-z0-9\-\./]*[0-9][A-Za-z0-9\-\./]*')
def _source_name_tokens():
    toks = set()
    texts = []
    for f in ("src/data/sources.ts",):
        try:
            texts.append(open(os.path.join(ROOT, f), encoding="utf-8").read())
        except OSError:
            pass
    for f in glob.glob(os.path.join(ROOT, "content/encyclopedia/v*/ch*/cards.json")):
        try:
            for c in json.load(open(f, encoding="utf-8")).get("cards", []):
                texts.append(str(c.get("source_ref") or ""))
        except Exception:
            continue
    try:
        texts.append(open(os.path.join(ROOT, "docs/library-manifest.csv"), encoding="utf-8").read())
    except OSError:
        pass
    for t in texts:
        for m in _SRC_TOKEN_RE.finditer(t):
            toks.add(m.group(0))
    return toks

SOURCE_NAME_TOKENS = _source_name_tokens()

def _mask_source_names(text):
    if not SOURCE_NAME_TOKENS:
        return text
    out = text
    for tok in sorted(SOURCE_NAME_TOKENS, key=len, reverse=True):
        if tok and tok in out:
            out = out.replace(tok, " " * len(tok))
    return out


def numbers_in(text):
    text = _mask_source_names(str(text or ''))
    found = set()
    for m in NUM_RE.finditer(text):
        before = text[max(0, m.start() - 25):m.start()]
        if REF_CONTEXT.search(before):
            continue
        v = norm(m.group(0)).rstrip('.')
        if not v:
            continue
        # عدد صحيح مفرد (١–٩) من غير وحدة قياس بعده = غالبًا ترقيم بند أو إحالة،
        # مش قيمة تصميم. القيم (٨٥٤ · ٠٫٣٠ · ١٨×٦٠ · ١٫٥) بتفضل في الحكم.
        if re.match(r'^[0-9]$', v) and not UNIT_AFTER.search(text[m.end():m.end() + 15]):
            continue
        # قرار المالك ١٤ ديسمبر ٢٠٢٦: «10⁻³» فيها 10 كأس أساس مش قيمة 10 —
        # زي الكسور وكلمات الأعداد: طبّع الصيغة قبل المطابقة.
        if SUPERSCRIPT.match(text[m.end():m.end() + 3]) or re.match(r'^[\^Ee][-\u2212]?[0-9]', text[m.end():m.end() + 3]):
            continue
        # قرار المالك ١٤ ديسمبر ٢٠٢٦: سنة إصدار (1900–2099) تاريخ مش بيانات تصميم،
        # زي إحالة الشكل. إلا لو بعدها وحدة قياس، فساعتها رقم بيانات.
        if re.fullmatch(r'(19|20)[0-9][0-9]', v) and not UNIT_AFTER.search(text[m.end():m.end() + 15]):
            continue
        found.add(v)
    # نصف/ثلث/ربع مش أرقام بيانات: الاقتباس بيقول one-half/one-third، والتحويل
    # بيخلق فجوة وهمية. القيمة الحقيقية بتظهر برقم مطبوع في الاقتباس.
    for w in [x for x in WORDS if x not in ('نصف', 'ثلث', 'ربع')]:
        for m in re.finditer(r'(^|\s)' + w + r'(?=\s|$|[،.,:؛])', text):
            if UNIT_AFTER.search(text[m.end():m.end() + 15]):
                found.add(w)
                break
    return found


def exempt(card):
    if card.get('quote_verified_visual') or card.get('needs_eye') is True:
        return True
    se = card.get('source_error')
    if se:
        return True
    # قرار المالك ١٤ ديسمبر ٢٠٢٦: بطاقة معلنة الأصل (authored_basis) أرقامها مش منقولة من
    # صفحة، فطلب اقتباس ليها بيخلّي المؤلف ينقل الرقم من المتن لحقل جانبي عشان يعدّي —
    # وده بيفصل الرقم عن جملته، أسوأ من الفشل. القيم الموجودة في الشجرة: own_measurement ·
    # exercise_data · own_plan. البوابة بتحترم الإعلان، زي بوابة البند ٤هـ.
    if str(card.get('authored_basis') or '').strip():
        return True
    # pm1 بيعلن الأصل في حقل تاني: derivation = authored (اشتقاق محسوب، مش منقول من صفحة).
    # نفس المعنى، فالبوابة لازم تقرا الاتنين وإلا الحقلين يختلفوا على نفس البطاقة.
    if str(card.get('derivation') or '').strip() in ('authored', 'computed'):
        return True
    return False


def _require_clean_tree():
    """قرار المالك ١٤ ديسمبر ٢٠٢٦: البوابة بتقيس مدى كوميتات، فمش مسموح تقيس على شجرة موسخة."""
    dirty = subprocess.run(['git', 'status', '--porcelain', '--', 'content/'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    if dirty:
        print('RESULT: NOT_MEASURED — محتوى الشجرة مش نضيف (%d ملف متغير تحت content/) والبوابة بتقيس مدى كوميتات. كومت الأول.' % len(dirty.splitlines()))
        sys.exit(0)


def main():
    _require_clean_tree()
    head = cards_at('HEAD')
    base = cards_at(BASE)
    changed = []
    for key, c in head.items():
        b = base.get(key)
        if b is None or norm(b.get('body')) != norm(c.get('body')):
            changed.append((key, c))
    print('بطاقات اتغيّر متنها أو اتضافت في %s..HEAD: %d' % (BASE, len(changed)))
    if not changed:
        print('RESULT: NOT_MEASURED — مفيش بطاقة متنها اتغيّر، فالبوابة مش بتقيس حاجة')
        return 0

    bad = []
    covered_by_page = [0]
    with_nums = 0
    for key, c in changed:
        nums = numbers_in(norm(c.get('body')))
        if not nums:
            continue
        with_nums += 1
        if exempt(c):
            continue
        # قرار المالك ١١ ديسمبر ٢٠٢٦: الأرقام المطبوعة على رسم دليلها الصورة مش الاقتباس.
        # الحقل numbers_covered_by بيقول الحقيقة دي، والبوابة بتحترمها بدل ما تطلب
        # اقتباسًا مش موجود. أي قيمة تانية لازم يكون الرقم مغطّى في الاقتباس.
        if str(c.get('numbers_covered_by') or '').strip() == 'figure':
            continue
        # ١٥ ديسمبر ٢٠٢٦ (قرار المالك: المعلومة بصياغتنا، مفيش اقتباس حرفي): البطاقة اللي
        # مراجعها قرا الصفحة المطبوعة ولقى المعلومة عليها (info_on_page) أرقامها مسنَدة
        # للصفحة نفسها. البوابة بتعدّهم في سطر منفصل — مش بيسيبوها ساكتة.
        if 'بالعين' in str(c.get('info_on_page') or ''):
            covered_by_page[0] += 1
            continue
        q = norm(c.get('quote'))
        uncovered = sorted(n for n in nums if n not in q)
        if uncovered:
            bad.append((key, str(c.get('ref') or ''), uncovered, bool(q)))
    # قرار المالك ١٦ ديسمبر ٢٠٢٦: قايمة known معلنة بالاسم للبطاقة اللي اقتباسها مختصر
    # والرقم موجود في المصدر بس مش داخل في المقطع المقتبس. القايمة بتنزل بس، وكل صف
    # بيسجّل السبب — وممنوع تستخدم كطريقة لتمرير رقم مخترع.
    KNOWN_FILE = os.path.join(ROOT, 'docs/body-numbers-known.txt')
    known = {}
    if os.path.exists(KNOWN_FILE):
        for line in open(KNOWN_FILE, encoding='utf-8'):
            line = line.strip()
            if line and not line.startswith('#'):
                parts = line.split('|')
                if len(parts) >= 2:
                    known[parts[0]] = parts[1]
    known_hits = [b for b in bad if b[0] in known]
    bad = [b for b in bad if b[0] not in known]
    print('منهم فيهم أرقام في المتن: %d · أرقامها مسنَدة بمراجعة الصفحة بالعين: %d' % (with_nums, covered_by_page[0]))
    if known_hits:
        print('معلن بالاسم في docs/body-numbers-known.txt: %d — %s' % (len(known_hits), ' · '.join(b[0] for b in known_hits)))
    for key, ref, nums, hasq in bad[:25]:
        print('✗ %s %s · أرقام في المتن بلا تغطية: %s · %s'
              % (key, ref, ' · '.join(nums), 'الاقتباس موجود ومش مغطّي' if hasq else 'مفيش اقتباس خالص'))
    if len(bad) > 25:
        print('... و%d بطاقة تانية' % (len(bad) - 25))
    if bad:
        print('RESULT: FAIL — أرقام في المتن بلا مصدر: %d من %d بطاقة متغيرة' % (len(bad), len(changed)))
        return 1
    print('RESULT: OK — كل رقم في متن %d بطاقة متغيرة له تغطية في الاقتباس أو إعفاء مسجّل' % with_nums)
    return 0


if __name__ == '__main__':
    sys.exit(main())
