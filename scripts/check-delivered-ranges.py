#!/usr/bin/env python3
"""فحص وحدة المفتاح لملف إزاحات مسلَّم من المكتبة — قبل الدمج، مش بعده.

صف شكله صح ومفتاحه مش فريد بيمرّ من كل بوابة ويعمل غلط صامت: البطاقة بتقع في أكتر من صف
أو في صف غلط، والبوابة بتقول OK. المفتاح هنا (code · file · بادئة الحد) —
ونفس المفتاح مرتين = الملف مرفوض كله، ومفيش تصليح تلقائي.

الاستخدام: python3 scripts/check-delivered-ranges.py <file.csv> [<file2.csv> ...]
"""
import csv, sys, re, collections

PREFIX = re.compile(r"^(.*?)(\d+)$")

def norm_pre(v):
    return re.sub(r"[\u2013\u2014\u2212]", "-", (v or "").strip())
    # ملاحظة: التطبيع للمقارنة بس؛ البيانات بتتكتب زي ما الوثيقة كتبتها.

def edge(v):
    m = PREFIX.match((v or "").strip())
    return (norm_pre(m.group(1)), int(m.group(2))) if m else (None, None)

def gov_index(path="docs/page-offsets.csv"):
    """صفوف الحاكم بالمفتاح (code · file · الحد المطبوع) — عشان نمسك التعارض مع الموجود."""
    out = {}
    try:
        for r in csv.DictReader(open(path, encoding="utf-8-sig")):
            code = (r.get("code") or "").strip()
            if not code:
                continue
            out[(code, (r.get("file") or "").strip(), norm_pre(r.get("page_from")))] = (r.get("offset") or "").strip()
    except FileNotFoundError:
        pass
    return out

def check(path):
    rows = list(csv.DictReader(open(path, encoding="utf-8-sig")))
    print(f"=== {path} · {len(rows)} صف · {len({r['code'].strip() for r in rows})} كود")
    bad = []
    keys = collections.defaultdict(list)
    for n, r in enumerate(rows, start=2):
        code = (r.get("code") or "").strip()
        pf, nf = edge(r.get("page_from"))
        pt, nt = edge(r.get("page_to"))
        if not code:
            bad.append(f"سطر {n}: بلا كود"); continue
        if pf is None or pt is None:
            bad.append(f"سطر {n}: حد مش مقروء «{r.get('page_from')}» .. «{r.get('page_to')}»"); continue
        if pf != pt:
            bad.append(f"سطر {n}: بادئة الحد الأول «{pf}» مش زي بادئة الآخر «{pt}»"); continue
        if nf > nt:
            bad.append(f"سطر {n}: الحد الأول {nf} أكبر من الآخر {nt}"); continue
        if not (r.get("offset") or "").strip():
            bad.append(f"سطر {n}: إزاحة فاضية"); continue
        # المفتاح اللي بيمنع التكرار: (code · file · الحد الأول) — والمدى المتداخل بإزاحتين حالة تانية.
        keys[(code, (r.get("file") or "").strip(), pf, norm_pre(r.get("page_from")))].append((n, nf, nt, (r.get("offset") or "").strip()))
    dup = {k: v for k, v in keys.items() if len(v) > 1}
    # تداخل المديات جوّه نفس المفتاح = نفس مشكلة عدم التفرد
    ovl = {}
    span = collections.defaultdict(list)
    for k, v in keys.items():
        for row in v:
            span[(k[0], k[1], k[2])].append(row)
    for k, v in span.items():
        v2 = sorted(v, key=lambda x: x[1])
        for i in range(len(v2) - 1):
            if v2[i][2] >= v2[i + 1][1] and v2[i][3] != v2[i + 1][3]:
                ovl.setdefault(k, []).append((v2[i], v2[i + 1]))
    print(f"  مفاتيح: {len(keys)} · مفتاح متكرر: {len(dup)} · مدى متداخل جوّه مفتاح: {len(ovl)} · صفوف مرفوضة: {len(bad)}")
    for k, v in list(dup.items())[:8]:
        print(f"    مكرر: {k[0]} · بادئة «{k[2]}» · من «{k[3]}» · {len(v)} صفوف: " + " | ".join(f"سطر{a} {b}–{c} ({d})" for a, b, c, d in v[:6]))
    for k, v in list(ovl.items())[:6]:
        print(f"    تداخل: {k[0]} · بادئة «{k[2]}» · {v[0][0]} مع {v[0][1]}")
    for b in bad[:10]:
        print("    " + b)
    # تعارض مع الحاكم: نفس المفتاح بقيمة مختلفة = توقف، مش استبدال صامت.
    gov = gov_index()
    clash = []
    for r in rows:
        k = ((r.get("code") or "").strip(), (r.get("file") or "").strip(), norm_pre(r.get("page_from")))
        if k in gov and gov[k].replace("+", "").strip() != (r.get("offset") or "").strip().replace("+", "").strip():
            clash.append((k, gov[k], r.get("offset")))
    print(f"  تعارض مع الحاكم: {len(clash)}")
    for k, a, b in clash[:8]:
        print(f"    تعارض: كود {k[0]} · من «{k[2]}» · الحاكم {a} · المسلّم {b}")
    return not (dup or ovl or bad or clash)

if __name__ == "__main__":
    files = sys.argv[1:]
    if not files:
        print("لازم مسار ملف واحد على الأقل"); sys.exit(2)
    ok = all([check(f) for f in files])
    print("RESULT: " + ("مقبول — المفتاح فريد" if ok else "مرفوض — متدمجش الملف ده"))
    sys.exit(0 if ok else 1)
