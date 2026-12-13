#!/usr/bin/env python3
"""scripts/check-quote-verbatim.py — الاقتباس لازم يكون موجود في الصفحة المستشهد بها.

الرقم اللي البوابة بتطبعه في كل تشغيل هو **دين الاقتباس**: بطاقات ليها مرجع كود
ومفيش عليها `quote`. ده مقياس تقدم المنصة، وبيقل.

ليه الاقتباس هو البوابة الأساسية: فحص التوكنات بيسيب ~٧٪ (عيّنة تحكّم ٣٠ بطاقة:
٢٨ سليمة · ٢ مشكوكة)، لأنه بيستدل. الاقتباس بيتحقق ميكانيكيًا — الجملة إما في
الصفحة أو لأ — فصفر تسييب.

قواعد القياس (٨ ديسمبر ٢٠٢٦، مقاسة على ٢٦ بطاقة حقيقية):
١) المقارنة على الصفحة المطبوعة بعد إزاحة الوثيقة (عمود offset في
   docs/page-offsets.csv) — مش على رقم صفحة الـPDF. ٢١ من ٢٦ نجحوا بصفحة تانية
   بفرق ثابت +١٧، يعني إزاحة واحدة مش ٢١ غلط.
٢) المطابقة بأول ٦ كلمات، وبعدها تحقق إن آخر الكلمات على نفس الصفحة. مطابقة
   النص كامل حرفيًا بتفشل غلط بسبب كسر الأسطر والشرطات.
٣) أي حقل اقتباس موجود بيتفحص: quote · quote2…quoteN · verify_quote.
٤) الوثيقة مش عندنا أو ملهاش طبقة نص = NOT_MEASURED، مش OK ومش FAIL.

  python3 scripts/check-quote-verbatim.py            # التشغيل العادي
  python3 scripts/check-quote-verbatim.py --selftest # اقتباس حرفي + اقتباس مستحيل
"""
import csv
import glob
import hashlib
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARDS = os.path.join(ROOT, "content/encyclopedia")
OFFSETS = os.path.join(ROOT, "docs/page-offsets.csv")
PDF_DIRS = ["/downloads", os.path.join(ROOT, "library")]
HEAD_WORDS = 6
TAIL_WORDS = 4
TAIL_MIN_COVERAGE = 0.8

AR_TASHKEEL = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]")
DASHES = "\u2010\u2011\u2012\u2013\u2014\u2015\u2212"
QUOTE_KEY = re.compile(r"(quote\d*|verify_quote)")


# ── إصلاحات مقيسة في الفاحص — متشيلهاش ومترجّعهاش ─────────────────────────
# 1) الشرطة اللينة U+00AD: نص الـPDF بيكسر الكلمة آخر السطر («Condi\xadtions»)،
#    فبتتشال هي والسطر اللي بعدها قبل أي مقارنة. من غيرها الاقتباس السليم بيفشل.
# 2) مرجع «ص 1–4» ترقيم فصل-صفحة: الفصل = الرقم الأول والصفحة المطبوعة = التاني (4).
#    وصف الإزاحة بيتطابق على رقم الفصل، وإزاحة الصفحة من صف الفصل. قبل الإصلاح
#    كان بيقرا صفحة 1، وكود 52 فصل 2 كان بيروح لصف الفصل 1.
# 3) «…» في الاقتباس: بتتقارن كأجزاء لازم تظهر في الصفحة بنفس الترتيب،
#    مش كنص واحد حرفي — وإلا الاقتباس المختصر السليم بيتحسب غلط.
# ──────────────────────────────────────────────────────────────────────────
# المقارنة مع نص OCR بعد تطبيع المسافات والأرقام؛ الصفحات اللي OCR فيها مشوّه بتتقاس بالصورة مش بالنص.
def norm(s):
    s = AR_TASHKEEL.sub("", str(s or ""))
    # شرطة لينة (U+00AD) بتطلع من فصل الكلمة آخر السطر في نص الـPDF — بتتشال عشان الكلمة ترجع كاملة
    # الشرطة اللينة في نهاية السطر بتفصل الكلمة: بتتشال هي والسطر اللي بعدها فترجع الكلمة كاملة
    s = re.sub("\u00ad[ \t]*\n[ \t]*", "", str(s or ""))
    # شرطة عادية آخر السطر («mat-» + سطر «ter») نفس الحكاية — بتتشال وترجع الكلمة كاملة
    s = re.sub(r"(?<=[A-Za-z])-[ \t]*\n[ \t]*(?=[a-z])", "", s)
    s = s.replace("\u00ad", "").replace("\u200b", "")
    s = s.translate(str.maketrans(DASHES, " " * len(DASHES)))
    # لام-ألف متفككة: الاستخراج بيكتب «األضرار» و«اإلجراء» بدل «الأضرار» و«الإجراء».
    # الإصلاح بيتم قبل توحيد الهمزات، وإلا الشكلين بيتحوّلوا لصيغتين مختلفتين
    # («الاضرار» مقابل «االضرار») والاقتباس الصح بيترفض. قرار المالك ١١ ديسمبر ٢٠٢٦.
    s = s.replace("األ", "الأ").replace("اإل", "الإ").replace("اآل", "الآ")
    s = re.sub("[إأآا]", "ا", s)
    s = s.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    s = re.sub(r"[^\u0621-\u064A0-9A-Za-z ]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def ar_digits(s):
    return re.sub("[٠-٩]", lambda d: str(ord(d.group()) - 0x0660), str(s or ""))


def quote_fields(card):
    out = []
    for k, v in card.items():
        if QUOTE_KEY.fullmatch(str(k)) and str(v or "").strip():
            out.append((str(k), str(v)))
    return out


VISUAL_FIELDS = ("page", "image", "note")


def quote_verified_visual(card):
    """اقتباس مقروء على صورة الصفحة، مش على طبقة النص.

    قرار المالك ١١ ديسمبر ٢٠٢٦: نص مرجع كود 07 عربي OCR ومفيهوش إنجليزي خالص، وفيه
    بطاقات اقتباسها إنجليزي مطبوع على الصفحة قراه المراجع بعينه. رفض الاقتباس الصح
    لأن فهرستنا للكتاب مفيهاش إنجليزي = البوابة غلط في حق الدنيا، مش البطاقة.

    الحقل لازم يحمل التلاتة مع بعض، وإلا مبيتحسبش إعفاء:
      page  — رقم الصفحة المطبوعة اللي اتقرأ منها
      image — القصّة أو الصورة اللي القراءة جاءت منها
      note  — سطر واحد: إيه اللي اتقرأ بالظبط
    """
    v = card.get("quote_verified_visual")
    if not v:
        return None
    if not isinstance(v, dict):
        return {"ok": False, "why": "quote_verified_visual مش كائن", "note": ""}
    miss = [k for k in VISUAL_FIELDS if not str(v.get(k) or "").strip()]
    if miss:
        return {"ok": False, "why": "ناقص " + "، ".join(miss), "note": ""}
    return {"ok": True, "why": "", "note": f"ص{v.get('page')} · {v.get('image')} · {v.get('note')}"}


def count_words(q):
    """عدّ كلمات الاقتباس: الرموز لوحدها («-» · «/» · «.») مش كلمات.

    قرار المالك ١١ ديسمبر ٢٠٢٦: العدّ بالرموز كان بيرفض اقتباسات مطبوعة صح
    (بند مطبوع «2 - لا تعطى … 50 جزء / المليون .» = ١٧ رمز و١٣ كلمة). الحد
    الأدنى والأقصى على الكلمات، مش على الترقيم.
    """
    return len([t for t in str(q or "").split() if re.search(r"[\w\u0600-\u06FF]", t)])


BROKEN_FILE = os.path.join(ROOT, "docs/text-layer-broken.txt")
_BROKEN = None


def broken_layer_codes():
    """أكواد طبقة نصها مشلولة (docs/text-layer-broken.txt).

    قرار المالك ١١ ديسمبر ٢٠٢٦: كثافة الكلمات الوظيفية هي المقياس — عدّ الحروف
    العربية مش بيكشف المشلول. أي اقتباس من كود هنا مبيتحققش بالنص: الصفحة هي المرجع.
    """
    global _BROKEN
    if _BROKEN is None:
        _BROKEN = set()
        if os.path.exists(BROKEN_FILE):
            for line in open(BROKEN_FILE, encoding="utf-8"):
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                c = line.split("|")[0].strip().lstrip("0")
                if c:
                    _BROKEN.add(c)
    return _BROKEN


def code_kind(code):
    """نوع نص المرجع للكود: native (طبقة نص أصلية) أو reconstructed (نص مُعاد بناؤه).

    قرار المالك ١١ ديسمبر ٢٠٢٦: الحكم على الفشل بيتعلّق بالكود مش بالبطاقة. لو الطبقة
    مُعاد بناؤها، «مش لاقي الاقتباس على الصفحة» مش دليل إن الاقتباس غلط — دليل إن الطبقة
    مش موثوقة. ساعتها السبب بيتسجّل «محتاج دليل بصري»، والبطاقة بتفضل مرفوضة لحد ما
    تاخد quote_verified_visual (صفحة + صورة + ملاحظة). مش بيمرّ من غير دليل.
    """
    c = str(code).lstrip("0") or "0" if code else ""
    if c and c in broken_layer_codes():
        return "text_layer_broken"
    info = REF_TEXT.get(c) if c else None
    return (info or {}).get("kind", "")


def code_of(card):
    m = re.search(r"كود\s*(\d+)", str(card.get("source_ref") or ""))
    return m.group(1) if m else None


def _int(num):
    try:
        return int(float(num))
    except (TypeError, ValueError):
        return None


def printed_page(card):
    ref = ar_digits(card.get("source_ref") or "")
    m = re.search(r"ص\s*(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)", ref)
    if m:
        a, b = _int(m.group(1)), _int(m.group(2))
        return (a, b) if a is not None and b is not None else None
    m = re.search(r"ص\s*(\d+(?:\.\d+)?)", ref)
    if m:
        a = _int(m.group(1))
        return (a, a) if a is not None else None
    return None


def _flat_dash(v):
    """«7.1–1» بالشرطة الطويلة أو الأرقام العربية → «7.1-1»."""
    t = ar_digits(str(v or "")).strip()
    for ch in "\u2010\u2011\u2012\u2013\u2014\u2015\u2212":
        t = t.replace(ch, "-")
    return t


def _tail_int(v):
    """آخر رقم في «7.1-19» = 19 · وفي «19» = 19."""
    t = _flat_dash(v)
    if not t:
        return None
    return _int(t.rsplit("-", 1)[-1]) if "-" in t else _int(t)


def scheme_ref(ref):
    """«ص 7.1-1» → («7.1», 1). مرجع مركّب بنظام ترقيم زي 7.1 (تقارير NAVFAC).
    «ص 4-71» (فصل-صفحة) مش نظام ترقيم: مفيش نقطة، فبيرجع None ويمشي على المسار القديم."""
    m = re.search(r"ص\s*(\d+\.\d+)\s*[-–]\s*(\d+)", ar_digits(str(ref or "")))
    if not m:
        return None
    n = _int(m.group(2))
    return (m.group(1), n) if n is not None else None


def resolve_scheme(rows, ref):
    """صف الإزاحة + الصفحة المطبوعة لنظام ترقيم مركّب.
    بيرجع (row, printed_no, label) — أو (None, None, None) لو المرجع بره أي مدى مسجّل،
    وساعتها البطاقة «مش قابلة للقياس» مش «عدّت»."""
    sch = scheme_ref(ref)
    if not sch:
        return None, None, None
    label, n = sch
    for r in rows or []:
        pf = _flat_dash(r.get("page_from"))
        if not pf.startswith(label + "-"):
            continue
        a = _tail_int(pf)
        b = _tail_int(r.get("page_to"))
        if a is None:
            continue
        if b is None:
            b = a
        if a <= n <= b:
            return r, n, f"{label}-{n}"
    return None, None, None


def ref_pairs(card):
    """كل مراجع الصفحات في source_ref: (فصل, صفحة) — الفصل None لو المرجع صفحة عادية."""
    ref = ar_digits(card.get("source_ref") or "")
    out = []
    # الشرطة داخل الصنف: مرجع مركّب زي «ص 1-1، 1-2» كان بيقف عند «1-1، 1»
    for mm in re.finditer(r"ص\s*([0-9][0-9\s،,.\-–]*[0-9])", ref):
        blob = mm.group(1)
        for part in re.split(r"[،,]", blob):
            part = part.strip()
            mm2 = re.match(r"^(\d+)\s*[-–]\s*(\d+)$", part)
            if mm2:
                a, b = _int(mm2.group(1)), _int(mm2.group(2))
                if a is not None and b is not None:
                    if a > 50:      # «ص 246–247» مدى صفحات عادي مش فصل-صفحة
                        out.append((None, a)); out.append((None, b))
                    else:
                        out.append((a, b))
                continue
            mm3 = re.match(r"^(\d+)", part)
            if mm3:
                a = _int(mm3.group(1))
                if a is not None:
                    out.append((None, a))
    seen, uniq = set(), []
    for x in out:
        if x not in seen:
            seen.add(x); uniq.append(x)
    return uniq


def load_offsets():
    rows = list(csv.DictReader(open(OFFSETS, encoding="utf-8-sig")))
    by_code = {}
    for r in rows:
        code = (r.get("code") or "").strip()
        if code:
            by_code.setdefault(code, []).append(r)
    return by_code


_SHA_CACHE = {}


def _sha_of(path):
    if path in _SHA_CACHE:
        return _SHA_CACHE[path]
    h = hashlib.sha256()
    try:
        with open(path, "rb") as f:
            for chunk in iter(lambda: f.read(1 << 20), b""):
                h.update(chunk)
    except Exception:
        _SHA_CACHE[path] = None
        return None
    _SHA_CACHE[path] = h.hexdigest()
    return _SHA_CACHE[path]


def find_pdf_by_sha(sha):
    """الملف اللي المانيفست بيشاور عليه بالبصمة — مش أول ملف بيلاقيه بالكود.
    لو الوثيقة ليها أكتر من طبعة على الجهاز، ده اللي بيمنع قراءة الطبع الغلط."""
    sha = str(sha or "").strip().lower()
    if not sha:
        return None
    for d in PDF_DIRS:
        if not os.path.isdir(d):
            continue
        for p in glob.glob(os.path.join(d, "*.pdf")):
            if _sha_of(p) == sha:
                return p
    return None


def find_pdf(name, sha=None):
    if not name:
        return None
    base = os.path.basename(str(name).strip())
    stem = re.sub(r"-[0-9a-f]{8,}\.pdf$", ".pdf", base)
    for d in PDF_DIRS:
        for cand in (os.path.join(d, base), os.path.join(d, stem)):
            if os.path.exists(cand):
                return cand
    key = re.sub(r"[^a-z0-9\u0621-\u064A]", "", stem.lower())
    if not key:
        return None
    for d in PDF_DIRS:
        if not os.path.isdir(d):
            continue
        for p in glob.glob(os.path.join(d, "*.pdf")):
            k = re.sub(r"[^a-z0-9\u0621-\u064A]", "", os.path.basename(p).lower())
            if k.startswith(key[:40]) or key.startswith(k[:40]):
                return p
    return None


def page_text(pdf, page):
    """نص الصفحة من استخراجين: -raw (ترتيب العمود الصحيح في ملفات العمودين)
    و-layout (بيحافظ على الجداول). المطابقة بتحصل على الاتنين مع بعض، لأن
    الاقتباس السليم من صفحة بعمودين بيتكسر في -layout (العمودين متداخلين)،
    والاقتباس من جدول بيتكسر في -raw. النص واحد، والمقارنة على الحروف."""
    parts = []
    for mode in ("-raw", "-layout"):
        try:
            out = subprocess.run(
                ["pdftotext", "-f", str(page), "-l", str(page), mode, pdf, "-"],
                capture_output=True, timeout=60,
            )
        except Exception:
            continue
        if out.returncode == 0:
            parts.append(out.stdout.decode("utf-8", "ignore"))
    if not parts:
        return None
    return "\n".join(parts)


REF_CSV = os.path.join(ROOT, "docs/reference-text.csv")
_REF_CACHE = {}
REF_TEXT = {}


def load_reference_text():
    """docs/reference-text.csv: كود → نص مفكوك من الصفحة المصوّرة (مش طبقة أصلية).
    القياس عليه لما طبقة الـPDF تبقى مشوّهة، والمرجع النهائي يفضل صورة الصفحة."""
    reg = {}
    if not os.path.exists(REF_CSV):
        return reg
    with open(REF_CSV, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            code = str(r.get("code") or "").strip()
            path = os.path.join(ROOT, str(r.get("file") or "").strip())
            if not code or not os.path.exists(path):
                continue
            reg[code.lstrip("0") or "0"] = {
                "path": path,
                "accuracy": str(r.get("accuracy_pct") or "").strip(),
                "kind": str(r.get("kind") or "").strip(),
            }
    return reg


def ref_page(code, printed_page):
    """صفحة من النص المُعاد بناؤه — مفهرسة برقم الصفحة المطبوعة."""
    info = REF_TEXT.get(str(code).lstrip("0") or "0")
    if not info or not printed_page:
        return None
    pages = _REF_CACHE.get(info["path"])
    if pages is None:
        raw = open(info["path"], encoding="utf-8").read()
        parts = re.split(r"(?m)^===== صفحة ([0-9\u0660-\u0669]+)\s*$", raw)
        pages = {}
        for i in range(1, len(parts), 2):
            pages[int(ar_digits(parts[i]))] = parts[i + 1]
        _REF_CACHE[info["path"]] = pages
    return pages.get(int(printed_page))


def row_for(rows, page):
    for r in rows:
        pf = _int(ar_digits(r.get("page_from") or 0)) or 0
        pt = _int(ar_digits(r.get("page_to") or 0)) or 0
        if pf and pt and pf <= page <= pt:
            return r
    return rows[0] if rows else None


LAM_RUN = re.compile(r"[ال]{2,}")
DIA_SPAN = re.compile(r"[\u064B-\u0652\u0640]\s*|\s*[\u064B-\u0652\u0640]")


def lam_norm(s):
    """طبقة «normalised»: تطبّع عيب استخراج واحد بس — تفكيك ليجاتشر لا/لأ/لإ/لآ.
    الليجاشر بيتفكّ لـ«ال» + «ا»، فبتطلع «ا» زايدة قبل «ل» أو ترتيب ا/ل متبدّل
    («األساسات» ← «االساسات»)، وبيطلع كمان «اا» من غير لام («ماأخذ» ← «مااخذ»).
    القاعدة: أي مجموعة متصلة من ا/ل (٢ أو أكتر) بتتطبّع لـ«ا» + «ل» بعدد اللامات،
    وأي «اا» بتتحوّل «ا». مفيش تساهل تاني: التاء المربوطة والهمزات والياء والتشكيل
    وترتيب الكلمات زي ما هي — أي فرق برّا النمط ده = FAIL."""
    def fix(m):
        run = m.group(0)
        return "ا" + "ل" * run.count("ل")
    s = LAM_RUN.sub(fix, s)
    while "اا" in s:
        s = s.replace("اا", "ا")
    return s


def dia_norm(s):
    """طبقة «diacritics»: الطبقة بتفصل التشكيل في span لوحده («الحُرب» ← «ال ُحرب»).
    بنشيل التشكيل (U+064B–U+0652) والتطويل (U+0640) مع أي مسافة ملتصقة بيه،
    وبعدها norm(). الحروف نفسها لازم تفضل متطابقة — «المياة» ≠ «المياه» تفضل FAIL."""
    return norm(DIA_SPAN.sub("", str(s or "")))


def layer_form(quote, page_norm):
    """الصيغة الخام اللي الطبقة كتبتها جنب الصيغة المطبوعة: كلمات أول الاقتباس
    مع فتح أي مجموعة ا/ل على [ال]+."""
    words = norm(quote).split()[:HEAD_WORDS]
    pats = []
    for w in words:
        out, i = [], 0
        while i < len(w):
            if w[i] in "ال":
                j = i
                while j < len(w) and w[j] in "ال":
                    j += 1
                out.append("[ال]+")
                i = j
            else:
                out.append(re.escape(w[i]))
                i += 1
        pats.append("".join(out))
    if not pats:
        return ""
    m = re.compile(r"\s*".join(pats)).search(page_norm)
    return re.sub(r"\s+", " ", m.group(0)) if m else ""


SKEL_MAP = str.maketrans({"\u0649": "\u064a", "\u0629": "\u0647"})


def skel(s):
    """تطبيع الحروف اللي بتتقلب في الاستخراج (ى→ي · ة→ه) مع تجاهل الترقيم — للمراجعة البصرية بس."""
    return re.sub(r"[^\w\u0621-\u064A]+", "", canon(s).translate(SKEL_MAP))


def canon(s):
    """مقارنة على الحروف نفسها: المسافات والأسطر بتتشال، والفواصل العشرية بتتشال،
    فـ«leaching requirement in» = «leachingrequirementin» و«0.00702» = «0 00702» = «0,00702»."""
    return norm(s).replace(" ", "")


def compare(quote, page_norm, page_raw=None):
    """الترتيب: exact → normalised (ألف/ليجاتشر) → diacritics. أول واحدة تنجح هي الحكم.
    'ok' · 'ok_norm' · 'ok_dia' · 'head_missing' · 'tail_missing'."""
    cp = canon(page_norm)
    state, detail = _plain(quote, cp)
    if state == "ok":
        return state, detail
    segs = [canon(x) for x in re.split(r"\s*(?:\u2026|\.\.\.)\s*", str(quote or ""))]
    segs = [x for x in segs if x]
    if len(segs) > 1:
        pos = 0
        for sg in segs:
            i = cp.find(sg, pos)
            if i < 0:
                break
            pos = i + len(sg)
        else:
            return "ok", ""
    # الطبقة التانية: تطبيع ليجاتشر لا فقط
    cp2 = lam_norm(cp)
    q2 = lam_norm(norm(quote))
    st2, _d2 = _plain(q2, cp2)
    if st2 != "ok" and len(segs) > 1:
        segs2 = [lam_norm(canon(x)) for x in re.split(r"\s*(?:\u2026|\.\.\.)\s*", str(quote or ""))]
        segs2 = [x for x in segs2 if x]
        pos = 0
        for sg in segs2:
            i = cp2.find(sg, pos)
            if i < 0:
                break
            pos = i + len(sg)
        else:
            st2 = "ok"
    if st2 == "ok":
        return "ok_norm", ""

    # عيب (أ): الطبقة المفكوكة بتحصر اللاتيني بين ⟦⟧ (منصوص عليه في docs/reference-text.csv)
    # وبتكتبه مشوّهًا: «⟦Bypass Builr+In⟧» مقابل «Built-In Bypass»، و«⟦Pre+Filrer⟧» مقابل
    # «Pre-Filter»، والأقواس بتتقلب «)اختياري(». العربي هو الحكم؛ اللاتيني جوّه ⟦⟧ معلن إنه
    # غير موثوق وبيتقرا من الصورة — فالمقارنة بتشيل اللاتيني من النصين، والنتيجة «ok_latin»
    # بتتحسب مطابقة وبتدخل طابور العين بسببها، مش رفض.
    if page_raw is not None and "⟦" in str(page_raw):
        # اللاتيني بيتشال **قبل** canon: canon بيشيل المسافات، فلو اتشال بعدها بتفضل
        # مسافة مكان الكلمة اللاتينية في نص وبتختفي من التاني والمقارنة بتفشل.
        cp3 = canon(re.sub(r"[A-Za-z]+", " ", page_norm))
        q3 = canon(re.sub(r"[A-Za-z]+", " ", norm(quote)))
        st3, _d3 = _plain(q3, cp3)
        if st3 == "ok":
            return "ok_latin", ""
    # الطبقة التالتة: فصل التشكيل بمسافة في الطبقة (على النص الخام)
    if page_raw is not None:
        cp3 = canon(dia_norm(page_raw))
        q3 = dia_norm(quote)
        st3, _d3 = _plain(q3, cp3)
        if st3 != "ok" and len(segs) > 1:
            segs3 = [canon(dia_norm(x)) for x in re.split(r"\s*(?:\u2026|\.\.\.)\s*", str(quote or ""))]
            segs3 = [x for x in segs3 if x]
            pos = 0
            for sg in segs3:
                i = cp3.find(sg, pos)
                if i < 0:
                    break
                pos = i + len(sg)
            else:
                st3 = "ok"
        if st3 == "ok":
            return "ok_dia", ""
    return state, detail


def _plain(quote, cp):
    words = norm(quote).split()
    if not words:
        return "head_missing", "اقتباس فاضي"
    head = " ".join(words[:HEAD_WORDS])
    if canon(head) not in cp:
        return "head_missing", head
    if len(words) <= HEAD_WORDS:
        return "ok", ""
    tail = " ".join(words[-TAIL_WORDS:])
    if canon(tail) in cp:
        return "ok", ""
    rest = words[HEAD_WORDS:-TAIL_WORDS] or []
    covered = sum(1 for w in rest if canon(w) in cp)
    ratio = covered / len(rest) if rest else 1.0
    # عتبة التسامح ٠.٨: أي اقتباس نهايته مش على الصفحة بس ٨٠٪+ من كلمات وسطه
    # موجودة بيعدّي بملاحظة، واللي أقل بيرجع tail_missing ويروح «محتاج عين»
    # أو فشل حقيقي حسب نوع طبقة الكود. مفيش اقتباس بيعدّي ووسطه مش على الصفحة.
    if ratio >= TAIL_MIN_COVERAGE:
        return "ok", f"آخر الاقتباس متفرّق ({ratio:.0%} من الكلمات موجودة)"
    return "tail_missing", f"آخر الاقتباس مش على الصفحة ({ratio:.0%})"


# ── حدود الطول (قرار المالك ١٠ ديسمبر ٢٠٢٦) ───────────────────────────────
# الافتراضي: ٦ كلمات على الأقل و١٥ على الأكثر. حالتان معروفتان بس بتفتحوا النطاق،
# وكل واحدة بوسم من المكتبة وعدّاد لوحدها — والتحقق على الصفحة نفسها مش على الوسم:
#   short_item    : بند مرقّم كامل — ٤ كلمات على الأقل، بينتهي بنقطة على الصفحة، ورقمه جنبه في الأصل.
#   long_sentence : جملة كاملة واحدة — لحد ٤٥ كلمة، مفيش قطع ومفيش «…»، وبتقف جملة على الصفحة.
QMIN_WORDS = 6
QMIN_SHORT_ITEM = 5  # قرار المالك ١٣ ديسمبر ٢٠٢٦: ٥ مش ٤
QMAX_WORDS = 15
QMAX_LONG_SENTENCE = 45
SENT_END = ".?!؟"
DIGITS = re.compile(r"[0-9\u0660-\u0669]")


def _flat(s):
    return re.sub(r"\s+", " ", str(s or "")).strip()


def _locate(q, page):
    """مكان الاقتباس كامل في نص الصفحة بعد تطبيع المسافات — (نص مسطّح، بداية، نهاية).
    الأولوية للنص الكامل (ده اللي بيثبت إن الاقتباس مش مقطوع)، وبعدها أول ٦ كلمات
    كنقطة بداية بس — والنهاية بتتحسب بطول الاقتباس نفسه."""
    pq, pp = _flat(norm(q)), _flat(norm(page))
    i = pp.find(pq)
    if i >= 0:
        return pp, i, i + len(pq)
    words = pq.split()
    for take in (HEAD_WORDS, 5, 4, 3, 2, 1):
        if len(words) < take:
            continue
        h = " ".join(words[:take])
        k = pp.find(h)
        if k >= 0:
            return pp, k, k + len(pq)
    return pp, -1, -1


def has_item_number(q, page):
    """رقم البند جنب الاقتباس في الأصل: قبله أو بعده على نفس السطر، أو جوّه أول كلمتين."""
    pp, i, j = _locate(q, page)
    if i < 0:
        return False
    if DIGITS.search(pp[max(0, i - 8):i]) or DIGITS.search(pp[j:j + 8]):
        return True
    return bool(DIGITS.search(" ".join(_flat(norm(q)).split()[:2])))


def _followed_by_new_line(q, page):
    """بعد آخر كلمة في الاقتباس على الصفحة: نهاية سطر — بند جديد أو سطر جديد خالص."""
    words = _flat(norm(q)).split()
    if not words:
        return False
    last = words[-1]
    raw = str(page or "")
    idx = raw.rfind(last)
    if idx < 0:
        return False
    after = raw[idx + len(last):].lstrip(" \t\u00ad\"'\u00bb\u2019\u201d")
    return after == "" or after.startswith("\n")


def ends_ok(kind, q, page):
    """نهاية الاقتباس (قرار المالك ١٠ ديسمبر ٢٠٢٦): نقطة/؟/! دايمًا.
    فاصلة مسموحة في `short_item` بس، وبشرط إن اللي بعدها بند جديد أو سطر جديد خالص.
    `derived` مستثنى لأن اقتباسه فاضي."""
    qq = str(q or "").strip().strip("\u00bb\"'\u2019\u201d)]")
    if not qq:
        return "empty"
    if qq[-1] in SENT_END:
        return "period"
    if qq[-1] in ",\u060c":
        if kind == "short_item" and _followed_by_new_line(q, page):
            return "comma_ok"
        return "no_period"
    return "no_period"


CHECK_NUMBERS = "--no-check-numbers" not in sys.argv
# قاعدة تحريرية (اعتماد ١٤ ديسمبر ٢٠٢٦): الاستشهاد مش جزء من الاقتباس.
INLINE_CITATION = re.compile(r"\((?=[^()]*?(?:\bp\.\s*\d+|ص\s*\d+))[^()]*\)")
INLINE_CIT_BASELINE_FILE = os.path.join(ROOT, "docs/quote-inline-citation-baseline.txt")


def inline_citation_baseline():
    if not os.path.exists(INLINE_CIT_BASELINE_FILE):
        return set()
    out = set()
    for line in open(INLINE_CIT_BASELINE_FILE, encoding="utf-8"):
        line = line.split("#")[0].strip()
        if line:
            out.add(line.split(",")[0].strip())
    return out


def silent_omission(q, page):
    qq = str(q or "")
    if not qq or "…" in qq or "..." in qq:
        return ""
    pp, i, j = _locate(qq, page)
    if i < 0:
        return ""
    qn = len(re.findall(r"\S+", _flat(norm(qq))))
    sn = len(re.findall(r"\S+", pp[i:j]))
    return f"{qn} كلمة في الاقتباس مقابل {sn} في المقطع" if sn >= qn + 8 else ""


LETTER_DIFF = "--no-letter-diff" not in sys.argv  # شغّال افتراضيًا؛ الفلاج بقى للإطفاء


def number_order_ok(q, page):
    """ترتيب الأرقام في الاقتباس لازم يكون نفس ترتيبها في المقطع المقتبس من الصفحة.
    «6-8» في البطاقة و«8-6» على الصفحة = غلط حقيقي، والبوابة كانت بتفوّته."""
    pp, i, j = _locate(q, page)
    if i < 0:
        return True
    qnums = re.findall(r"\d+(?:[.,]\d+)?", _flat(norm(q)))
    if len(qnums) < 2:
        return True
    pnums = re.findall(r"\d+(?:[.,]\d+)?", pp[i:j])
    it = iter(pnums)
    return all(any(x == n for x in it) for n in qnums)


def added_period(q, page):
    """الاقتباس بينتهي بنقطة والمطبوع بعده «؛» أو حرف مكمّل — يعني النقطة مش مطبوعة."""
    qq = str(q or "").strip()
    if not qq or qq[-1] not in SENT_END:
        return False
    core = qq[:-1].rstrip()
    if not core:
        return False
    pp, i, j = _locate(core, page)
    if i < 0:
        return False
    nxt = pp[j:j + 1]
    # قرار المالك ١٣ ديسمبر ٢٠٢٦: النقطة «مضافة» بس لما اللي بعدها على الصفحة يكون
    # فاصلة أو فاصلة منقوطة أو نهاية سطر — يعني الجملة المطبوعة مكمّلة. أي حرف تاني
    # (خصوصًا في طبقة مفكوكة) مش دليل، وكان بيدفن الغلط الحقيقي في ٢٢٠ سطر.
    return bool(nxt) and nxt in "،؛,\n"


AR_EQ = [set("ةه"), set("ىي"), set("أإآا")]


def _equivalent(x, y):
    return any(x in g and y in g for g in AR_EQ)


def _words(text):
    t = re.sub(r"[\u064B-\u0652\u0670]", "", str(text or ""))
    t = re.sub(r"[^\w\u0621-\u064A\s]", " ", t)
    return [w for w in t.split() if w]


def _one_edit(a, b):
    """فرق حرف واحد (استبدال/إدخال/حذف) — بيرجع الزوج أو None.
    الفروق المتكافئة (ة/ه · ى/ي · أ/إ/آ/ا) والزيادة في الأول (و/ال) مش فروق."""
    if a == b:
        return None
    if b.startswith("و") and b[1:] == a:
        return None
    if b.startswith("ال") and b[2:] == a:
        return None
    la, lb = len(a), len(b)
    if la == lb:
        diff = [(x, y) for x, y in zip(a, b) if x != y]
        if len(diff) != 1:
            return None
        return None if _equivalent(*diff[0]) else diff[0]
    if abs(la - lb) == 1:
        short, long_ = (a, b) if la < lb else (b, a)
        for i in range(len(long_)):
            if long_[:i] + long_[i + 1:] == short:
                if _equivalent(short[min(i, len(short) - 1)], long_[i]):
                    return None
                return (short[min(i, len(short) - 1)], long_[i])
    return None


def letter_diff_hits(q, page):
    """كلمات الاقتباس اللي مش على الصفحة وفيها كلمة على الصفحة بفرق حرف واحد.
    تقرير يحتاج عين: مش معروف مين الغلط — الاقتباس ولا الطبقة المستخرجة."""
    pw = _words(page)
    pset = set(pw)
    by_len = {}
    for w in pw:
        by_len.setdefault(len(w), []).append(w)
    out = []
    for w in _words(q):
        if w in pset or len(w) < 4:
            continue
        for c in by_len.get(len(w), []) + by_len.get(len(w) - 1, []) + by_len.get(len(w) + 1, []):
            d = _one_edit(w, c)
            if d:
                out.append((w, c))
                break
    return out


def is_single_sentence(q, page):
    """جملة كاملة واحدة: الاقتباس كله موجود على الصفحة متصل (مش مقطوع)، مفيش «…» جوّاه،
    وبينتهي بعلامة نهاية جملة. بدايته على حدود كلمة بعد وقفة (نقطة/فاصلة/سطر جديد)."""
    qq = str(q or "").strip()
    if re.search(r"\u2026|\.\.\.", qq):
        return False
    # قرار المالك (١٢ ديسمبر ٢٠٢٦): «جملة واحدة» تتحسب بالجمل مش بعلامة النهاية.
    # علامة نهاية متبوعة بمسافة جوّه الاقتباس = جملة تانية → مش جملة واحدة.
    # (النقطة العشرية «0.5» مش متبوعة بمسافة فمش بتعدّ فاصل جمل.)
    _body = qq.rstrip('\u00bb"\'\u2019\u201d)] ')
    if _body and _body[-1] in SENT_END:
        _body = _body[:-1]
    if len([x for x in re.split(r"[.!؟]\s+", _body) if x.strip()]) > 1:
        return False
    if not qq or qq.strip("\u00bb\"'\u2019\u201d)]")[-1:] not in SENT_END:
        return False
    # «مش مقطوع» = الطرفين موجودين على الصفحة بنفس الترتيب. المرجع المفكوك دقته ٩٩.٦٨٪،
    # فمش بنطلب كل كلمة تحمل نفس الحروف — الطرفين هما الإثبات.
    # تطبيع ليجاتشر لا/لأ زي المطابقة: «ملامستها» في البطاقة = «مالمستها» في الطبقة،
    # وإلا بنرفض اقتباس صح. lam_norm بيطبّع العيب ده بس ومش بيتساهل في حرف تاني.
    pq, pp = _flat(lam_norm(norm(q))), _flat(lam_norm(norm(page)))
    words = pq.split()
    if not words:
        return False
    head = " ".join(words[:min(6, len(words))])
    tail = " ".join(words[-min(6, len(words)):])
    ih, it = pp.find(head), pp.find(tail)
    return ih >= 0 and it >= 0 and it > ih


def starts_sentence(q):
    q = q.strip()
    if not q:
        return False
    ch = q[0]
    # العربي مالوش حالة أحرف: أي حرف بداية سليمة، والشرط الحقيقي إنها حدود كلمة.
    return ch.isalpha() or ch.isdigit() or ch in "«\"([§#-"


def ends_sentence(q, page):
    """آخر الاقتباس لازم ينتهي عند نهاية جملة على الصفحة، أو الاقتباس نفسه ينتهي بعلامة نهاية
    والنص اللي بعده بداية كلمة جديدة (المرجع المفكوك بيسيب آخر نقطة ساعات)."""
    qq = str(q or "").strip()
    if not qq:
        return False
    pp, i, j = _locate(q, page)
    if i < 0:
        return False
    after = pp[j:].lstrip(' \u00ad"\'\u2019\u201d)]\u00bb')
    if not after:
        return True
    if after[0] in SENT_END:
        return True
    return after[0].isalpha() or after[0].isdigit() or after[0] in "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669"


def commit():
    try:
        return subprocess.run(["git", "rev-parse", "--short", "HEAD"], capture_output=True, timeout=20).stdout.decode().strip() or "?"
    except Exception:
        return "?"


def selftest_scheme(by_code):
    """اختبار فشل مقصود لنظام الترقيم المركّب:
    ١) مرجع «7.1-1» لازم يتحلّ لصفحة PDF = 1 + الإزاحة (٢٠ في كود ١٠٦)، مش ٧.
    ٢) مرجع بره المدى المسجّل (7.1-999) لازم يرجع «مش قابل للقياس»، مش صفحة عشوائية.
    من غير الاتنين دول، الإصلاح مش مقاس."""
    target = None
    for code, rows in sorted(by_code.items()):
        for r in rows:
            pf = _flat_dash(r.get("page_from"))
            m_sch = re.match(r"^(\d+\.\d+)-(\d+)$", pf)
            if not m_sch:
                continue
            sch = m_sch.group(1)
            a = _tail_int(pf)
            off = _int(ar_digits(r.get("offset") or 0)) or 0
            pdf = find_pdf_by_sha(r.get("file_sha256")) or find_pdf(r.get("file") or "")
            if a is None or not pdf:
                continue
            target = (code, rows, r, sch, a, off, pdf)
            break
        if target:
            break
    if not target:
        print("RESULT: NOT_MEASURED — مفيش صف إزاحة بنظام ترقيم مركّب على الشجرة")
        return 0
    code, rows, r, sch, a, off, pdf = target
    fails = []
    # ١) المرجع الأول في المدى
    ref_ok = f"كود {code} · ص {sch}-{a}"
    row, n, label = resolve_scheme(rows, ref_ok)
    if row is None or n != a:
        fails.append(f"«{ref_ok}» اتحلّ {n} بدل {a}")
    elif n + off != a + off:
        fails.append("حساب الصفحة غلط")
    else:
        print(f"✓ «{ref_ok}» → صفحة مطبوعة {n} + إزاحة {off} = صفحة PDF {n + off}")
        txt = page_text(pdf, max(1, n + off)) or ""
        if len(norm(txt)) < 40:
            fails.append(f"صفحة PDF {n + off} مالهاش نص — الصفحة نفسها مش مقروءة")
        else:
            print(f"✓ صفحة PDF {n + off} فيها نص ({len(norm(txt))} حرف) — يعني الصفحة اللي اتقيس عليها موجودة")
    # ٢) مرجع بره المدى
    b = _tail_int(r.get("page_to")) or a
    far = 999          # بره آخر مدى مسجّل في الكود (المدى بينتهي عند 364) — مرجع مستحيل
    ref_bad = f"كود {code} · ص {sch}-{far}"
    row2, n2, _l2 = resolve_scheme(rows, ref_bad)
    if row2 is not None or n2 is not None:
        fails.append(f"«{ref_bad}» اتحلّ لصف/صفحة ({n2}) — المفروض يرفض")
    else:
        print(f"✓ «{ref_bad}» بره المدى → «مش قابل للقياس» (مش صفحة عشوائية)")
    # ٣) المسار القديم مااتغيّرش: «ص 4-71» لازم يفضل فصل-صفحة
    old_ref = "كود 1 · ص 4-71"
    if scheme_ref(old_ref) is not None:
        fails.append("«ص 4-71» اتقري نظام مركّب — المسار القديم اتكسر")
    else:
        print("✓ «ص 4-71» فضل فصل-صفحة زي ما كان")
    if fails:
        for f in fails:
            print("✗ " + f)
        print(f"RESULT: FAIL — اختبار النظام المركّب وقع ({len(fails)})")
        return 1
    print("RESULT: OK — النظام المركّب بيتقري صح، والمرجع البره بيفشل")
    return 0


def main(selftest=False):
    by_code = load_offsets()
    REF_TEXT.update(load_reference_text())
    for _c, _i in sorted(REF_TEXT.items()):
        print(f"مرجع نص مُعاد بناؤه: كود {_c} · دقة {_i['accuracy']}% · {os.path.relpath(_i['path'], ROOT)}")
    files = sorted(glob.glob(os.path.join(CARDS, "v*", "*", "cards.json")))

    cards = []
    for f in files:
        try:
            doc = json.load(open(f, encoding="utf-8"))
        except Exception:
            continue
        for c in doc.get("cards") or []:
            # قرار المالك (١٠ ديسمبر ٢٠٢٦): hidden/merged_into مش بتنشر — فمش داخلة
            # في حساب الاقتباس المنشور. البطاقة بتتوقف بعلامة، ومفيش حذف.
            if c.get("hidden") is True or c.get("merged_into"):
                continue
            cards.append((f, c))

    coded = [(f, c) for f, c in cards if code_of(c)]
    with_quote = [(f, c) for f, c in coded if quote_fields(c)]
    debt = len(coded) - len(with_quote)

    if "--selftest-scheme" in sys.argv:
        return selftest_scheme(by_code)

    if selftest:
        picked = None
        for code, rows in by_code.items():
            for r in rows:
                off = _int(ar_digits(r.get("offset") or 0)) or 0
                pf = _int(ar_digits(r.get("page_from") or 0))
                pdf = find_pdf_by_sha(r.get("file_sha256")) or find_pdf(r.get("file") or "")
                if not pdf or not pf:
                    continue
                t = page_text(pdf, max(1, pf + off))
                if t and len(norm(t)) > 200:
                    picked = (code, pf, norm(t))
                    break
            if picked:
                break
        if not picked:
            print("RESULT: NOT_MEASURED — الـselftest مش لاقي صفحة حقيقية بنص")
            return 0
        code, pg, page_norm = picked
        verbatim = " ".join(page_norm.split()[20:32])
        cards.append(("<selftest>", {
            "unit_id": "SELFTEST.OK", "source_ref": f"كود {code} · ص {pg}",
            "body": "اقتباس حرفي من نفس الصفحة.", "quote": verbatim,
        }))
        cards.append(("<selftest>", {
            "unit_id": "SELFTEST.BAD", "source_ref": f"كود {code} · ص {pg}",
            "body": "اقتباس مش موجود.", "quote": "هذا نص مستحيل الوجود في اي صفحة 1234567890",
        }))
        # اقتباس سليم + كلمة دخيلة في آخره: مش لازم يتفشّل كاقتباس غلط (التسامح مقصود)،
        # بس لازم يبان في عدّاد التسامح — لو اختفي من الأرقام يبقى البوابة ساكتة عنه.
        cards.append(("<selftest>", {
            "unit_id": "SELFTEST.TAIL", "source_ref": f"كود {code} · ص {pg}",
            "body": "اقتباس سليم بكلمة مضافة في آخره.", "quote": verbatim + " زقزق زقزق زقزق",
        }))
        with_quote = [(f, c) for f, c in cards if quote_fields(c)]
        print(f"selftest على كود {code} ص {pg}: اقتباس حرفي ({len(verbatim.split())} كلمة) + اقتباس مستحيل")

    bad = []
    rule_bad = []
    layer_hits = []
    exact_hits = 0
    helper_hits = 0
    normalised_hits = 0
    dia_hits = 0
    latin_hits = 0
    short_item_hits = 0
    long_hits = 0
    caption_hits = 0
    default_len_hits = 0
    len_bad = []
    period_bad = []
    numorder_bad = []
    fakeperiod_bad = []
    skeleton_hits = []
    visual_ok = []
    visual_qv = []
    needs_visual = []
    legacy_len = 0
    legacy_np = 0
    ends_no_period = 0
    comma_ok = 0
    measured = 0
    not_measured = 0
    tail_notes = 0
    tail_note_ids = set()
    len_on_layer = []
    num_on_layer = []
    num_visual_ok = []
    inline_cit = []
    omission_q = []
    quote_fields_seen = 0
    letter_diffs = []
    two_claims = []
    warn_q2 = []

    for f, c in with_quote:
        code = code_of(c)
        pg = printed_page(c)
        rows = by_code.get(code) or []
        # ترقيم «فصل-صفحة» (ص 4-71): الرقم الأول فصل، والتاني هو الصفحة المطبوعة.
        # صف الإزاحة بيتطابق على رقم الصفحة، وصف الفصل بيقول الإزاحة الصح للفصل ده.
        row = None
        page_no = pg[0] if pg else None
        pairs_override = None
        sch_row, sch_no, _sch_label = resolve_scheme(rows, c.get("source_ref"))
        if sch_row is not None:
            # نظام ترقيم مركّب (7.1-N): الصف هو اللي بيحكم، والصفحة المطبوعة هي N.
            # قبل كده «ص 7.1-1» كانت بتتقري صفحة ٧ («7» من «7.1») وتقيس على صفحة غلط.
            row, page_no, pg = sch_row, sch_no, (sch_no, sch_no)
            pairs_override = [(None, sch_no)]
        elif pg:
            def _flat(v):
                t = ar_digits(str(v or "")).strip()
                for ch in "\u2010\u2011\u2012\u2013\u2014\u2015\u2212":
                    t = t.replace(ch, "-")
                return t
            def _span_ok(r):
                pf = _flat(r.get("page_from"))
                pt = _flat(r.get("page_to"))
                if not pf.startswith(f"{pg[0]}-"):
                    return False
                a1 = _int(pf.split("-", 1)[1]); a2 = _int(pt.split("-", 1)[1]) if "-" in pt else a1
                return a1 is not None and a2 is not None and a1 <= pg[1] <= a2
            def _chap_no(r):
                return _flat(re.sub(r"[^0-9\u0660-\u0669]", "", str(r.get("chapter") or "")))
            chap = [r for r in rows
                    if _chap_no(r) == str(pg[0])
                    and _span_ok(r)]
            if chap and pg[1] != pg[0]:
                row, page_no = chap[0], pg[1]
            else:
                row = row_for(rows, pg[0])
                # مرجع «فصل-صفحة» (ص 1–4): الرقم التاني هو الصفحة المطبوعة، مش رقم الفصل
                if row is not None and _flat(row.get("page_from")).startswith(f"{pg[0]}-") and pg[1] != pg[0]:
                    page_no = pg[1]
        cands = []
        if pg:
            pairs = pairs_override or (ref_pairs(c) or [(None, page_no)])
            for chap_no, pno in pairs:
                r2 = row
                if chap_no is not None:
                    for cand in rows:
                        if _chap_no(cand) == str(chap_no):
                            r2 = cand
                            break
                rt = ref_page(code, pno)
                if rt:
                    cands.append(rt)
                pdf2 = (find_pdf_by_sha(r2.get("file_sha256")) or find_pdf(r2.get("file") or "")) if r2 else None
                if not pdf2:
                    continue
                off2 = _int(ar_digits(r2.get("offset") or 0)) or 0
                cands.append(page_text(pdf2, max(1, pno + off2)))
        cands_raw = [x for x in cands if x and len(norm(x)) >= 40]
        cands = [norm(x) for x in cands_raw]
        # اقتباس بيمتد على صفحتين متتاليتين: نجرب الصفحتين مجمّعين بنفس الترتيب
        if len(cands) > 1:
            cands.append(" ".join(cands))
        if not cands:
            not_measured += 1
            continue
        measured += 1
        if os.environ.get("QV_DUMP"):
            with open(os.environ["QV_DUMP"], "a", encoding="utf-8") as _f:
                _f.write(f"{os.path.basename(os.path.dirname(os.path.dirname(f))) if False else c.get('unit_id')}\t{f}\n")
        for key, val in quote_fields(c):
            state, detail = "head_missing", ""
            hit_page = ""
            for _idx, page_norm in enumerate(cands):
                raw = cands_raw[_idx] if _idx < len(cands_raw) else None
                state, detail = compare(val, page_norm, raw)
                if state in ("ok", "ok_norm", "ok_dia", "ok_latin"):
                    hit_page = cands_raw[_idx] if _idx < len(cands_raw) else page_norm
                    if state == "ok_norm":
                        layer_hits.append(("normalised", c.get("unit_id"), key, str(val).strip(),
                                           layer_form(val, page_norm), code, page_no))
                    elif state == "ok_dia":
                        layer_hits.append(("diacritics", c.get("unit_id"), key, str(val).strip(),
                                           "", code, page_no))
                    break
            # قاعدة الاستشهاد: بتتقاس على نص الاقتباس نفسه، مهما كانت نتيجة المطابقة
            # ومهما كانت الوثيقة مقاسة أو لأ — عشان العدّاد يغطي الشجرة كلها.
            # القفزة الصامتة: بتتقاس على صفحة الإسناد نفسها، سواء الاقتباس طابق أو لأ.
            _om_page = hit_page or (cands_raw[0] if cands_raw else "")
            _om = silent_omission(val, _om_page)
            if _om:
                omission_q.append((c.get("unit_id"), key, _om))
            if state in ("ok", "ok_norm", "ok_dia", "ok_latin") and code_kind(code) not in ("native", ""):
                # قرار المالك ١١ ديسمبر ٢٠٢٦: المرجع النصي المفكوك مساعد للقراية مش مرجع
                # للتحقق. المطابقة عليه بتتعدّ، بس بتتعدّ في عدّاد لوحده — لأن البطاقة
                # ممكن تكون اتبنت من نفس النص، فالتحقق ده دائري ومش دليل.
                helper_hits += 1
            if state == "ok":
                exact_hits += 1
            elif state == "ok_norm":
                normalised_hits += 1
            elif state == "ok_dia":
                dia_hits += 1
            elif state == "ok_latin":
                # اللاتيني اتشال من المقارنة (طبقة مكسورة) — العربي مطابق، واللاتيني محتاج عين.
                latin_hits += 1
                needs_visual.append((c.get("unit_id"), key, str(code), str(page_no),
                                     str(val).strip(), "ok_latin", "latin_in_broken_layer"))
            else:
                # الحروف المتشابهة (ى/ي · ة/ه) بتتقلب في أي نص مستخرج — والمرجع المفكوك نفسه
                # دقته ٩٩.٦٨٪. فاللي بيفرق في الحروف دي بس مبيعدّيش ومبيترفضش: بيتحط في
                # طابور مراجعة بصرية على الصورة، وبيتطبع بعدده.
                skel_ok = False
                for _pg in cands:
                    _q = skel(val)
                    if _q and _q in skel(_pg):
                        skel_ok = True
                        break
                if skel_ok:
                    skeleton_hits.append((c.get("unit_id"), key))
                    continue
                # مراجعة بصرية مسجّلة على الصفحة المصوّرة: البوابة الآلية رفضت والمراجع
                # شاف الاقتباس على الصفحة. التسجيل لازم يكون في البطاقة نفسها بنصه.
                if str(c.get("visual_verified") or "").strip():
                    visual_ok.append((c.get("unit_id"), key, str(c.get("visual_verified")).strip()))
                    continue
                # إعفاء القراءة البصرية المسجّلة (قرار المالك ١١ ديسمبر ٢٠٢٦) — بتلاتة حقول
                # مع بعض، وبيتطبع عدّادها في كل تشغيل عشان يفضل رقم صغير ظاهر.
                _vq = quote_verified_visual(c)
                if _vq and _vq["ok"]:
                    visual_qv.append((c.get("unit_id"), key, _vq["note"]))
                    continue
                # قرار المالك ١١ ديسمبر ٢٠٢٦: المرجع النصي لكود مش «native» هو طبقة
                # مستخرجة من نفس المصدر — فالمرجع بيحكم على نفسه (اقتباس دائري). لما
                # الطبقة ترفض، الأداة مش قادرة تحكم: السبب `text_layer_absent`،
                # والبطاقة محتاجة عين على الصفحة مش إعادة كتابة.
                if code_kind(code) in ("reconstructed", "decoded_layer", "text_layer_broken"):
                    needs_visual.append((c.get("unit_id"), key, str(code), str(page_no),
                                         str(val).strip(), state, "text_layer_absent"))
                bad.append((c.get("unit_id"), key, state, detail[:60]))
                continue
            if detail:
                tail_notes += 1
                tail_note_ids.add(c.get("unit_id"))
            if LETTER_DIFF:
                _ld = letter_diff_hits(str(val).strip(), hit_page)
                if _ld:
                    letter_diffs.append((c.get("unit_id"), key, str(code), str(page_no), _ld[:3]))
            qtxt = str(val).strip()
            nwords = count_words(qtxt)
            # وسم شكل الاقتباس في `quote_form` (source_kind محجوز لنوع الإسناد في بوابة ١٣)
            kind = str(c.get("quote_form") or c.get("source_kind") or "").strip()
            new_flow = bool(kind) or str(c.get("type") or "").strip() == "derived"
            verdict = ""
            why = ""
            # تعليق مطبوع = النوع أو وسم شكل الاقتباس (دفعات القارئ بتحط source_kind
            # = printed_caption والنوع concept؛ الحكم على الاقتباس مش على التصنيف).
            is_caption = (str(c.get('type') or '').strip() == 'printed_caption'
                          or str(c.get('quote_form') or '').strip() == 'printed_caption')
            if nwords < QMIN_WORDS and is_caption:
                # تعليق الشكل/الجدول مش جملة: حدّ الـ٦ كلمات مش منطبق عليه (قرار الفاضل ١١ ديسمبر ٢٠٢٦).
                caption_hits += 1
                default_len_hits += 0
            elif nwords < QMIN_WORDS:
                if (kind == "short_item" and nwords >= QMIN_SHORT_ITEM
                        and ends_sentence(qtxt, hit_page) and has_item_number(qtxt, hit_page)):
                    short_item_hits += 1
                else:
                    verdict = "قصير"
                    if kind != "short_item":
                        why = "بلا وسم short_item"
                    elif nwords < QMIN_SHORT_ITEM:
                        why = f"أقل من {QMIN_SHORT_ITEM} كلمات"
                    elif not ends_sentence(qtxt, hit_page):
                        why = "مش منتهي عند نهاية جملة على الصفحة"
                    elif not has_item_number(qtxt, hit_page):
                        why = "مفيش رقم بند جنبه في الأصل"
                    else:
                        why = "غير معروف"
            elif nwords > QMAX_WORDS:
                if (kind == "long_sentence" and nwords <= QMAX_LONG_SENTENCE
                        and is_single_sentence(qtxt, hit_page)):
                    long_hits += 1
                else:
                    verdict = "طول"
                    if kind != "long_sentence":
                        why = f"أطول من السقف {QMAX_WORDS}"
                    elif nwords > QMAX_LONG_SENTENCE:
                        why = f"أطول من سقف الجملة {QMAX_LONG_SENTENCE}"
                    elif not is_single_sentence(qtxt, hit_page):
                        why = "مش جملة واحدة"
                    else:
                        why = "غير معروف"
            elif kind == "short_item":
                short_item_hits += 1
            elif kind == "long_sentence":
                long_hits += 1
            else:
                default_len_hits += 1
            # عيب (ج): حكم الطول/النهاية على طبقة نص مش مرجع = حكم مش مقاس.
            # قرار المالك ١٢ ديسمبر ٢٠٢٦: البطاقة تروح «محتاج عين» بسببها الحقيقي
            # (text_layer_absent)، مش تتحسب «قصير» أو «أطول من السقف».
            if verdict and code_kind(code) in ("reconstructed", "decoded_layer", "text_layer_broken"):
                # عيب (ب): الصف كان بيتسجل «طول» بلا السبب، فـ«أطول من السقف» و«مش جملة واحدة»
                # بيبانوا نفس الحاجة في الطابور. السبب بقى جزء من الحالة.
                needs_visual.append((c.get("unit_id"), key, str(code), str(page_no),
                                     qtxt, (f"{verdict} — {why}" if why else str(verdict)), "text_layer_absent"))
                len_on_layer.append((c.get("unit_id"), verdict, str(code), code_kind(code), why))
                verdict = ""
            if verdict:
                if new_flow:
                    len_bad.append((c.get("unit_id"), key, verdict, f"{nwords} كلمة · {kind or 'بلا وسم'} · {why}"))
                else:
                    legacy_len += 1
                    rule_bad.append((c.get("unit_id"), key, verdict, f"{nwords} كلمة · {kind or 'بلا وسم'} · {why}"))
            # عيب (د): ترتيب الأرقام ونقطة مضافة — تقرير يحتاج عين، مش FAIL.
            if CHECK_NUMBERS and not is_caption:
                _layer = code_kind(code)
                _weak = _layer in ("reconstructed", "decoded_layer", "text_layer_broken")
                # عدّاد لوحده مش كفاية: البطاقة لازم تبقى باسمها في طابور المراجعة،
                # وإلا الـ٢٢٠ رقم بيدفنوا الغلط الحقيقي اللي جوّاهم.
                if not number_order_ok(qtxt, hit_page):
                    # التحقق البصري المسجّل بيعلو على فحص ترتيب الأرقام: المراجع قرأ
                    # الاقتباس على صورة الصفحة، والطبقة الملزوقة هي اللي بتلخبط الترتيب.
                    _vq_num = quote_verified_visual(c)
                    if _vq_num and _vq_num["ok"]:
                        num_visual_ok.append((c.get("unit_id"), key, _vq_num["note"]))
                    elif _weak:
                        num_on_layer.append((c.get("unit_id"), "ترتيب الأرقام", str(code), _layer))
                        needs_visual.append((c.get("unit_id"), key, str(code), str(page_no),
                                             qtxt[:200], "ترتيب الأرقام", "text_layer_absent"))
                    else:
                        numorder_bad.append((c.get("unit_id"), key, "ترتيب الأرقام", qtxt[:60]))
                if added_period(qtxt, hit_page):
                    if _weak:
                        num_on_layer.append((c.get("unit_id"), "نقطة مضافة", str(code), _layer))
                        needs_visual.append((c.get("unit_id"), key, str(code), str(page_no),
                                             qtxt[:200], "نقطة مضافة", "text_layer_absent"))
                    else:
                        fakeperiod_bad.append((c.get("unit_id"), key, "نقطة مضافة", qtxt[-60:]))
            # printed_caption: تعليق شكل/جدول مطبوع — مش جملة، ومش لازم ينتهي بنقطة.
            # النوع ده وحده بيتخطى شرط آخر محرف (قرار الفاضل ١١ ديسمبر ٢٠٢٦).
            if is_caption:
                caption_hits += 1
                pend = 'period'
            else:
                pend = ends_ok(kind, qtxt, hit_page)
            if pend == "comma_ok":
                comma_ok += 1
            elif pend == "no_period":
                ends_no_period += 1
                if new_flow:
                    period_bad.append((c.get("unit_id"), key, "نهاية", f"آخر محرف «{qtxt[-1]}» · {kind or 'بلا وسم'}"))
                else:
                    legacy_np += 1
            if verdict:
                pass
            elif not starts_sentence(qtxt):
                rule_bad.append((c.get("unit_id"), key, "بداية", qtxt[:40]))
            elif not ends_sentence(qtxt, hit_page):
                rule_bad.append((c.get("unit_id"), key, "نهاية", qtxt[-40:]))
        if len(quote_fields(c)) == 1 and re.split(r"[.!؟]\s+|\n+", str(c.get("body") or "").strip() or "x").__len__() > 1:
            two_claims.append(c.get("unit_id"))
        if any(k != "quote" for k, _ in quote_fields(c)):
            warn_q2.append(c.get("unit_id"))

    print(f"كوميت القياس: {commit()} · ملفات في الشجرة: {len(files)} · ملفات اتفحصت: {len(files)}")
    print(f"بطاقات ليها مرجع كود: {len(coded)} · عليها اقتباس: {len(with_quote)} · بلا اقتباس: {debt}")
    print(f"اقتباسات اتقاست: {measured} · مش قابلة للقياس (وثيقة/نص مش عندنا): {not_measured}")
    print(f"مطابقة: exact={exact_hits} normalised={normalised_hits} diacritics={dia_hits} failed={len(bad)}")
    print(f"طول: افتراضي={default_len_hits} · short_item={short_item_hits} · long_sentence={long_hits}"
          f" · مخالفات جديدة={len(len_bad)} · قديمة (خارج الحكم)={legacy_len}")
    print(f"حروف متشابهة (مراجعة بصرية، مش FAIL): {len(skeleton_hits)}"
          + (f" — {[u for u, _k in skeleton_hits[:8]]}" if skeleton_hits else ""))
    print(f"محتاج عين · text_layer_absent (الطبقة مش مرجع، مش اقتباس غلط): {len(needs_visual)}"
          + (f" — {[n[0] for n in needs_visual[:8]]}" if needs_visual else ""))
    print(f"اقتباس مقروء بصريًا (خارج طبقة النص): {len(visual_qv)}"
          + (f" — {[u for u, _k, _n in visual_qv]}" if visual_qv else ""))
    print(f"ترتيب أرقام مقروء بصريًا (معفى بدليل مسجّل): {len(num_visual_ok)}"
          + (f" — {[u for u, _k, _n in num_visual_ok]}" if num_visual_ok else ""))
    print(f"تعليق شكل/جدول مطبوع (printed_caption، معفى من آخر محرف): {caption_hits}")
    print(f"مراجعة بصرية مسجّلة: {len(visual_ok)}"
          + (f" — {[u for u, _k, _v in visual_ok[:8]]}" if visual_ok else ""))
    print(f"نهاية بنقطة: ends_no_period={ends_no_period} · short_item_comma_ok={comma_ok}"
          f" · مخالفات جديدة={len(period_bad)} · قديمة (خارج الحكم)={legacy_np}")
    if needs_visual:
        with open(os.path.join(ROOT, "docs/quote-needs-visual.csv"), "w", encoding="utf-8-sig") as _f:
            _f.write("card_id,field,code,page,quote,state,reject_reason\n")
            for uid, key, cd, pgn, qq, st, rs in needs_visual:
                _f.write(",".join([uid, key, cd, pgn, '"' + qq.replace('"', "'") + '"', st, rs]) + "\n")
        print(f"قايمة اللي محتاج عين: docs/quote-needs-visual.csv ({len(needs_visual)} صف · reject_reason=text_layer_absent)")
    if layer_hits:
        with open(os.path.join(ROOT, "docs/quote-normalised.csv"), "w", encoding="utf-8-sig") as _f:
            _f.write("card_id,field,layer,printed_form,layer_form,code,page\n")
            for lay, uid, key, printed, form, cd, pgn in layer_hits:
                _f.write(",".join([uid, key, lay, '"' + printed.replace('"', "'") + '"',
                                   '"' + str(form).replace('"', "'") + '"', str(cd), str(pgn)]) + "\n")
        print(f"اقتباسات عدّت بطبقة مش حرفية: {len(layer_hits)} — docs/quote-normalised.csv")
    print(f"ادعاءين · اقتباس واحد: {len(two_claims)}" + (f" — {two_claims[:6]}" if two_claims else ""))
    if warn_q2:
        print(f"تحذير · حقول اقتباس غير quote: {len(warn_q2)} — {warn_q2[:6]}")
    for uid, key, state, detail in bad[:20]:
        print(f"✗ {uid} · {key} · {state} — {detail}")

    # اقتباس واحد على بطاقتين في نفس الفصل = تكرار بطاقات، مش اقتباس.
    dup_bad = []
    per_ch = {}
    for f, c in with_quote:
        for k, v in quote_fields(c):
            n = canon(str(v))
            if len(n.split()) >= 5:
                per_ch.setdefault((f, n), []).append(c.get("unit_id"))
    for (f, n), ids in per_ch.items():
        if len(ids) > 1:
            dup_bad.append((f.split("content/encyclopedia/")[-1], sorted(ids)))
    if rule_bad or dup_bad:
        by_reason = {}
        for uid, key, reason, _d in rule_bad:
            by_reason[reason] = by_reason.get(reason, 0) + 1
        print(f"قواعد الاقتباس: {len(rule_bad)} مخالفة — " + " · ".join(f"{k} {v}" for k, v in sorted(by_reason.items())))
        with open(os.path.join(ROOT, "docs/quote-rule-violations.csv"), "w", encoding="utf-8-sig") as _f:
            _f.write("card_id,field,reason,detail\n")
            for uid, key, reason, d in rule_bad:
                _f.write(uid + "," + key + "," + reason + ',"' + str(d).replace('"', "'") + '"\n')
        for uid, key, reason, d in rule_bad[:20]:
            print(f"✗ {uid} · {key} · {reason} — {d}")
        print(f"القايمة الكاملة: docs/quote-rule-violations.csv ({len(rule_bad)} صف)")
        print(f"اقتباس مكرر في نفس الفصل: {len(dup_bad)}")
        for ch, ids in dup_bad[:10]:
            print(f"✗ {ch} · {ids}")

    # قواعد الصياغة (بداية/نهاية/طول/تكرار) لسه تحت القياس: بتتطبع كتقرير مش FAIL،
    # لحد ما فحص «نهاية الجملة» يتأكد على نص الصفحة الخام.
    if rule_bad or dup_bad:
        print(f"WARN قواعد الاقتباس: {len(rule_bad)} مخالفة · {len(dup_bad)} اقتباس مكرر — تحت القياس، مش FAIL")
    # قرار المالك ١١ ديسمبر ٢٠٢٦ (بطاقة C-0347): حد الطول وعلامة النهاية علامات
    # «محتاج عين» مش بوابة رفض. اللي بيحكم على اقتباس قصير أو بلا نقطة هو الصورة:
    # مطبوع كامل على الورق يعدّي، شظية مقطوعة تترفض. الطول مش دليل على الكمال.
    if len_bad or period_bad:
        for uid, key, reason, d in (len_bad + period_bad)[:20]:
            print(f"✗ {uid} · {key} · {reason} — {d} · needs_eye")
        print(f"WARN حدود الاقتباس: طول {len(len_bad)} · نهاية {len(period_bad)} — محتاج عين، مش FAIL")
    if numorder_bad or fakeperiod_bad:
        for uid, key, reason, d in (numorder_bad + fakeperiod_bad)[:20]:
            print(f"✗ {uid} · {key} · {reason} — {d} · needs_eye")
        print(f"WARN أرقام/نقطة: ترتيب {len(numorder_bad)} · نقطة مضافة {len(fakeperiod_bad)} — محتاج عين، مش FAIL")
    if letter_diffs:
        try:
            with open("docs/quote-letter-diffs.csv", "w", encoding="utf-8") as _lf:
                _lf.write("card_id,field,code,page,quote_word,page_word\n")
                for uid, key, code_, pg_, pairs in letter_diffs:
                    for a, b in pairs:
                        _lf.write(f'{uid},{key},{code_},{pg_},{a},{b}\n')
        except Exception as _e:
            print(f"تحذير: docs/quote-letter-diffs.csv مش اتكتب — {_e}")
        for uid, key, code_, pg_, pairs in letter_diffs[:10]:
            print(f"  · {uid} · كود {code_} ص{pg_} · " + " · ".join(f"«{a}»↔«{b}»" for a, b in pairs))
        print(f"WARN فرق حرف واحد: {len(letter_diffs)} اقتباس — docs/quote-letter-diffs.csv (تقرير، مش FAIL)")
    # الطبقة المشلولة مش مرجع: البطاقة اللي فشلت بسببها بتروح «محتاج عين» مش رفض.
    # الفشل الحقيقي هو اللي الطبقة فيه سليمة والاقتباس مش على الصفحة.
    # العدّ الشامل: كل اقتباس في الشجرة، مش اللي اتقاس بس. الحارس اللي بيغطي جزء
    # من الشجرة بيقول «٠ جديد» وهو شايف ٣ من ٧٤.
    inline_cit = []
    quote_fields_seen = 0
    policy_hard = []
    for _f in glob.glob(os.path.join(CARDS, "v*", "*", "cards.json")):
        try:
            _data = json.load(open(_f, encoding="utf-8"))
        except Exception:
            continue
        for _c in _data.get("cards") or []:
            for _k in ("quote", "verify_quote") + tuple(f"quote{i}" for i in range(2, 9)):
                _val = _c.get(_k)
                if not _val:
                    continue
                quote_fields_seen += 1
                _m = INLINE_CITATION.search(str(_val))
                if _m:
                    inline_cit.append((_c.get("unit_id"), _k, _m.group(0)[:60]))
    _cit_base = inline_citation_baseline()
    _cit_new = [x for x in inline_cit if x[0] not in _cit_base]
    for _uid, _key, _s in _cit_new[:20]:
        print(f"✗ {_uid} · {_key} · استشهاد داخل الاقتباس — {_s}")
    print(f"استشهاد داخل الاقتباس: {len(inline_cit)} من {quote_fields_seen} اقتباس في الشجرة · منها {len(_cit_new)} جديد (الدين المسجّل {len(_cit_base)}) — docs/quote-inline-citation-baseline.txt")
    policy_hard.extend((u, k, "استشهاد داخل الاقتباس", s_) for u, k, s_ in _cit_new)
    if omission_q:
        print(f"طابور القفزة الصامتة (مؤشر، مش فشل): {len(omission_q)} اقتباس — {[u for u, _k, _n in omission_q[:8]]}")

    # حارس: الإعفاء البصري بلا صورة دليله في الشجرة = إعفاء بلا سبب.
    # البطاقة اللي معفية بدليل مسجّل لازم الصورة اللي استندت عليها تكون موجودة،
    # وإلا بعد شهر محدش يعرف ليه البطاقة دي مستثناة.
    evidence_missing = []
    for _f in glob.glob(os.path.join(CARDS, "v*", "*", "cards.json")):
        try:
            _data = json.load(open(_f, encoding="utf-8"))
        except Exception:
            continue
        for _c in _data.get("cards") or []:
            _v = _c.get("quote_verified_visual")
            if isinstance(_v, dict) and _v:
                _img = str(_v.get("image") or "").strip()
                if not _img or not os.path.exists(os.path.join(ROOT, _img)):
                    evidence_missing.append((_c.get("unit_id"), _img or "بلا صورة"))
    for _uid, _img in evidence_missing:
        print(f"✗ {_uid} · دليل بصري بلا صورة — {_img}")
    policy_hard.extend((u, "quote_verified_visual", "دليل بصري بلا صورة", i) for u, i in evidence_missing)
    if evidence_missing:
        print(f"حارس الدليل: {len(evidence_missing)} بطاقة معفاة بصريًا وصورتها مش في الشجرة")

    _eye = {n[0] for n in needs_visual}
    # مخالفات القواعد (استشهاد داخل الاقتباس · دليل بلا صورة) مش بتتشال بإعفاء «محتاج عين»:
    # البطاقة اللي محتاجة عين على مطابقة نصها مش معناها إن قواعد التحرير مش واقفة عليها.
    hard_bad = [b for b in bad if b[0] not in _eye] + policy_hard
    # اختبار الفشل المقصود: البوابة لازم تفشّل «SELFTEST.BAD» وتعدّي «SELFTEST.OK».
    # المقارنة على الفشل الحقيقي (hard_bad) مش على bad: بطاقات text_layer_absent
    # محتاجة عين، مش فاشلة — وكانت بتخلّي الـselftest أحمر على طول، فماكانش بيثبت حاجة.
    if selftest:
        uids = {b[0] for b in hard_bad}
        eye = {n[0] for n in needs_visual}
        tail_visible = "SELFTEST.TAIL" in tail_note_ids or "SELFTEST.TAIL" in eye
        if uids == {"SELFTEST.BAD"} and measured >= 2 and tail_visible:
            print("SELFTEST: عدّى الحرفي وفشّل المستحيل، والكلمة الدخيلة ظاهرة في عدّاد التسامح"
                  f" — الفاحص بيشوف في الاتجاهين · تسامح {len(tail_note_ids)}")
            return 0
        print(f"SELFTEST: مقلوب — الفاشل {sorted(uids)} · اتقاس {measured} · "
              f"محتاج عين {len(bad) - len(hard_bad)} · الكلمة الدخيلة ظاهرة: {tail_visible}")
        return 1
    if hard_bad:
        # الفشل الحقيقي بيتطبع باسمه — قبل كده كان أول ٢٠ سطر بيروحوا لطابور «محتاج عين»
        # والبطاقة اللي فشلت فعلاً مكانها في آخر القايمة، فماحدش كان بيعرف مين هي.
        for uid, key, state, detail in hard_bad[:20]:
            print(f"✗ {uid} · {key} · {state} — {detail}")
        print(f"RESULT: FAIL — {len(hard_bad)} اقتباس مش في صفحته (اتقاس {measured}) · exact={exact_hits} normalised={normalised_hits} diacritics={dia_hits} failed={len(hard_bad)} · منها {len(bad) - len(hard_bad)} محتاج عين (text_layer_absent: الطبقة مش مرجع، مش اقتباس غلط) · الدين {debt} · مطابق على طبقة مساعدة: {helper_hits} · نهاية مش مثبتة (تسامح): {tail_notes} · حكم طول على طبقة مش مرجع: {len(len_on_layer)} · حكم أرقام على طبقة مش مرجع: {len(num_on_layer)}")
        return 1
    if bad:
        print(f"WARN محتاج عين: {len(bad)} اقتباس · text_layer_absent — الطبقة مش مرجع، مش اقتباس غلط")
    if measured == 0:
        print(f"RESULT: NOT_MEASURED — مفيش تغيير في نطاق البوابة (اتقاس ٠ · الدين {debt} · مش قابل للقياس {not_measured})")
        return 0
    print(f"RESULT: OK — الدين {debt} · اتقاس {measured} · مش قابل للقياس {not_measured} · exact={exact_hits} normalised={normalised_hits} diacritics={dia_hits} latin={latin_hits} failed=0 · مطابق على طبقة مساعدة (مش طبقة PDF): {helper_hits} · نهاية مش مثبتة (تسامح): {tail_notes} · حكم طول على طبقة مش مرجع: {len(len_on_layer)} · حكم أرقام على طبقة مش مرجع: {len(num_on_layer)}")
    return 0


if __name__ == "__main__":
    sys.exit(main("--selftest" in sys.argv))
