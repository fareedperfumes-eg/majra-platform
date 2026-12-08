#!/usr/bin/env python3
"""مستخلص تحويل خلية offset النصية إلى قيمة رقمية — تقرير فقط، لا يعدّل الملف.

كل شكل بيتعامل لوحده:
  formula            PDF = المطبوع ± N            -> measured
  pairs >=3 ثابت     PDF a = صb  (3 نقاط+، فرق ثابت) -> resolved_from_evidence
  pairs متغيّر       الفرق بيتغيّر                -> piecewise
  مرساة واحدة/اثنتين PDF a = صb (أقل من 3)        -> unclear (مش تخمين)
  وصف/عدّ            ترقيم فصلي-صفحي، عدّ صفحات     -> num_pos
  بلا قيمة           غير مقيس / متغيّر / مطوية      -> no_value
  الباقي             بالشكل الحرفي                  -> unclear
"""
import csv, re, sys, collections

AR = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
FORMULA = re.compile(r'^PDF\s*=\s*المطبوع\s*([+−-])\s*(\d+)$')
PAIR = re.compile(r'PDF\s*(\d+)\s*=\s*ص\s*(?:[A-Za-z][\d\u0660-\u0669]*-|[\d\u0660-\u0669]+-)?([\d\u0660-\u0669]+)')
ANCHOR = re.compile(r'PDF\s*(\d+)\s*=\s*«[^»]+»')
SEG = re.compile(r'^[\d\u0660-\u0669]+\s*:\s*[\d\u0660-\u0669]+(\s*[,،]\s*[\d\u0660-\u0669]+\s*:\s*[\d\u0660-\u0669]+)+$')
RANGE = re.compile(r'^[\d\u0660-\u0669]+\s*:\s*[\d\u0660-\u0669]+$')
NO_VALUE = ('غير مقيس', 'متغيّر', 'مطوي', 'مطوية')
NUMPOS = ('ترقيم', 'مفيش أرقام', 'بايت', 'صفحة ·')


def classify(v):
    """يرجع (bucket, value, note)."""
    m = FORMULA.match(v)
    if m:
        sign = -1 if m.group(1) in ('−', '-') else 1
        return 'measured', sign * int(m.group(2)), v
    pairs = [(int(a), int(b.translate(AR))) for a, b in PAIR.findall(v)]
    if len(pairs) >= 3:
        offs = {a - b for a, b in pairs}
        if len(offs) == 1:
            return 'resolved_from_evidence', offs.pop(), v
        return 'piecewise', None, v
    if pairs:
        return 'unclear', None, v + ' (نقط أقل من ٣ — فرضية مش قياس)'
    if SEG.match(v):
        return 'piecewise', None, v
    if RANGE.match(v):
        return 'range', None, v
    if any(w in v for w in NO_VALUE):
        return 'no_value', None, v
    if ANCHOR.search(v):
        return 'anchored_numpos', None, v
    if any(w in v for w in NUMPOS):
        return 'num_pos', None, v
    return 'unclear', None, v


def main(path='docs/page-offsets.csv'):
    rows = [r for r in csv.DictReader(open(path, encoding='utf-8-sig')) if (r.get('code') or '').strip().isdigit()]
    numeric = [r for r in rows if (r.get('offset') or '').strip().lstrip('+-').isdigit()]
    text = [r for r in rows if (r.get('offset') or '').strip() and not (r.get('offset') or '').strip().lstrip('+-').isdigit()]
    out = collections.Counter()
    notes = collections.defaultdict(list)
    for r in text:
        b, val, note = classify((r.get('offset') or '').strip())
        out[b] += 1
        if len(notes[b]) < 6:
            notes[b].append((r['code'], val, note[:70]))

    print(f'offset: {len(numeric)} numeric / {len(text)} text / {len(rows) - len(numeric) - len(text)} empty')
    print('conversion of the %d text rows:' % len(text))
    for k in ('measured', 'resolved_from_evidence', 'piecewise', 'range', 'num_pos', 'anchored_numpos', 'no_value', 'unclear'):
        print(f'  {k}: {out[k]}')
    print('  TOTAL:', sum(out.values()))
    print('\nafter conversion: %d numeric (%d + %d measured + %d resolved) of %d rows'
          % (len(numeric) + out['measured'] + out['resolved_from_evidence'], len(numeric), out['measured'], out['resolved_from_evidence'], len(rows)))
    print('\n-- samples')
    for k, v in notes.items():
        print(k)
        for s in v:
            print('   ', s)


if __name__ == '__main__':
    main(*(sys.argv[1:] or []))
