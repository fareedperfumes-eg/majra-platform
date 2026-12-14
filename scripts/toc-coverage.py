#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""scripts/toc-coverage.py — تغطية الفصول لأي مصدر، محسوبة من ملف الخريطة.

الفهرس مؤشر والصفحة حكم: الأرقام هنا مش مكتوبة في أي تقرير — بتتحسب من
`docs/doc-NN-toc.md` (الخريطة) + بطاقات الموسوعة (الاستشهادات) كل مرة.

الاستعمال:
    python3 scripts/toc-coverage.py 104 78 246 07
    python3 scripts/toc-coverage.py --json 104

الخريطة لازم يكون فيها جدول بثلاث خانات (الباب · الاسم · أول صفحة مطبوعة)
وسطر «آخر صفحة مطبوعة: N». الأرقام العربية الهندية بتتحوّل تلقائيًا.
"""
import json, glob, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AR = '٠١٢٣٤٥٦٧٨٩'

def ar2en(s):
    return ''.join(str(AR.index(c)) if c in AR else c for c in s)

def read_map(code):
    p = os.path.join(ROOT, 'docs', f'doc-{code}-toc.md')
    if not os.path.exists(p):
        return None
    txt = io_read(p)
    rows, last = [], None
    for line in txt.split('\n'):
        cells = [c.strip() for c in line.strip().strip('|').split('|')]
        if len(cells) == 5 and re.fullmatch(r'[0-9٠-٩]+\s*[-–]\s*[0-9٠-٩]+', cells[2]):
            # ترقيم فصلي: «6-1» = الفصل ٦ صفحة ١
            unit = re.split(r'\s*[-–]\s*', ar2en(cells[2]))[0]
            rows.append({'section': unit, 'name': cells[1], 'start': 0, 'given_end': None})
            continue
        if len(cells) == 6 and re.fullmatch(r'[0-9٠-٩]+|—', cells[2]):
            start = None if cells[2] == '—' else int(ar2en(cells[2]))
            end = None if cells[3] == '—' else int(ar2en(cells[3]))
            rows.append({'section': cells[0], 'name': cells[1], 'start': start,
                         'given_end': end, 'unknown': start is None})
            continue
        if len(cells) in (3, 4) and re.fullmatch(r'[0-9٠-٩]+', cells[-2] if len(cells) == 4 else cells[-1]) \
           and not re.fullmatch(r'[0-9٠-٩]+\s*[-–]\s*[0-9٠-٩]+', cells[1]):
            if len(cells) == 4:          # # | الاسم | أول صفحة مطبوعة | أول صفحة PDF
                sec, name, start = cells[0], cells[1], cells[2]
            else:                        # الباب | الاسم | أول صفحة مطبوعة
                sec, name, start = cells[0], cells[1], cells[2]
            rows.append({'section': sec, 'name': name, 'start': int(ar2en(start))})
            continue
        m = re.search(r'آخر صفحة مطبوعة:\**\s*\**([0-9٠-٩]+)', line)
        if m:
            last = int(ar2en(m.group(1)))
    seen = set(); uniq = []
    for r in rows:
        k = (str(r['section']), r['start'])
        if k in seen:
            continue
        seen.add(k); uniq.append(r)
    rows = uniq
    if not rows:
        return None
    un = re.search(r'أقسام غير مربوطة:\*\*\s*([0-9٠-٩]+)', txt)
    if any(r.get('start') == 0 for r in rows):
        return {'file': f'docs/doc-{code}-toc.md', 'sections': rows, 'last_page': None,
                'scheme': 'chapter_page', 'unlinked': 0}
    m = re.search(r'نظام الترقيم:\*\*\s*`?([a-z_]+)`?', txt)
    return {'file': f'docs/doc-{code}-toc.md', 'sections': rows, 'last_page': last,
            'scheme': m.group(1) if m else 'page',
            'unlinked': int(ar2en(un.group(1))) if un else 0}

def io_read(p):
    import io
    return io.open(p, encoding='utf-8').read()

def cards(code):
    out = []
    meta = []
    for f in glob.glob(os.path.join(ROOT, 'content/encyclopedia/v*/*/cards.json')):
        for c in json.load(open(f, encoding='utf-8'))['cards']:
            sr = str(c.get('source_ref') or '')
            if re.search(r'كود\s*' + code + r'\b', sr):
                # بطاقات القياس الداخلي/الفجوات/الإعلانات مش استشهادات صفحة — مش داخلة في التغطية
                if not re.search(r'ص\s*[0-9٠-٩]', sr):
                    meta.append(c.get('unit_id'))
                    continue
                m = re.search(r'ص\s*([0-9٠-٩]+)(?:\s*-\s*([0-9٠-٩]+))?', sr)
                pg = int(ar2en(m.group(1))) if m else None
                out.append({'id': c.get('id') or c.get('card_id'), 'page': pg, 'ref': sr})
    return out

UNIT_RE = re.compile(r'ص\s*([0-9٠-٩]+(?:\.[0-9٠-٩]+)?|[A-Z])\s*[-–]\s*[0-9٠-٩]+')
BAB_RE = re.compile(r'باب\s*([0-9٠-٩]+)')
SEC_RE = re.compile(r'§\s*([0-9٠-٩]+)(?:\.[0-9٠-٩]+)?')

def unit_of(ref):
    r = ar2en(ref)
    m = UNIT_RE.search(r)
    if m:
        return m.group(1)
    m = BAB_RE.search(r)
    if m:
        return m.group(1)
    m = SEC_RE.search(r)
    if m:
        return m.group(1)
    return None

def unit_coverage(code, mp):
    units = [s['section'] for s in mp['sections']]
    seen = {u: 0 for u in units}
    cs = cards(code)
    unmapped = []
    for c in cs:
        u = unit_of(c['ref'])
        if u in seen:
            seen[u] += 1
        else:
            unmapped.append({'id': c['id'], 'ref': c['ref'], 'unit': u})
    zero = [u for u in units if seen[u] == 0]
    if cs and len(unmapped) / len(cs) > 0.2:
        return {'code': code, 'status': 'unparsed', 'map': mp['file'], 'scheme': mp['scheme'],
                'cards': len(cs), 'cards_unmapped': len(unmapped),
                'unmapped_sample': unmapped[:5], 'units': len(units)}
    return {'code': code, 'status': 'ok', 'map': mp['file'], 'scheme': mp['scheme'],
            'level': 'chapter', 'units': len(units), 'units_with_cards': len(units) - len(zero),
            'units_zero': zero, 'cards': len(cs), 'cards_unmapped': len(unmapped),
            'unmapped_sample': unmapped[:5],
            'per_unit': [{'unit': u, 'cards': seen[u]} for u in units]}

def coverage(code):
    mp = read_map(code)
    if not mp:
        return {'code': code, 'status': 'no-map'}
    if mp.get('scheme') != 'page':
        return unit_coverage(code, mp)
    unknown = [s for s in mp['sections'] if s.get('start') is None]
    secs = sorted([s for s in mp['sections'] if s.get('start') is not None], key=lambda r: r['start'])
    last = mp['last_page'] or max((s.get('given_end') or s['start']) for s in secs)
    cs = cards(code)
    for i, s in enumerate(secs):
        s['end'] = s.get('given_end') or ((secs[i + 1]['start'] - 1) if i + 1 < len(secs) else last)
        if s['end'] < s['start']:
            s['end'] = s['start']          # قسم بيشارك صفحة البداية مع اللي بعده
        s['pages'] = max(0, s['end'] - s['start'] + 1)
        s['card_count'] = 0
        s['cited'] = set()
    noc = 0
    for c in cs:
        p = c['page']
        if p is None:
            noc += 1
            continue
        hits = [s for s in secs if s['start'] <= p <= s['end']]
        if hits:
            for s in hits:                  # الصفحة المشتركة بتتحسب للاتنين، ومحدش بيتقال عليه صفر بغش
                s['card_count'] += 1
                s['cited'].add(p)
        else:
            noc += 1
    total_pages = sum(s['pages'] for s in secs)
    covered_pages = sum(len(s['cited']) for s in secs)
    return {
        'code': code, 'status': 'ok', 'map': mp['file'],
        'sections': len(secs), 'pages_in_map': total_pages,
        'pages_covered': covered_pages, 'pages_uncovered': total_pages - covered_pages,
        'pct_uncovered': round(100.0 * (total_pages - covered_pages) / total_pages, 1) if total_pages else None,
        'cards': len(cs), 'cards_outside_map': noc,
        'zero_card_sections': [{'section': s['section'], 'name': s['name'], 'pages': s['pages']}
                               for s in secs if s['card_count'] == 0],
        'not_analyzable_sections': [{'section': s['section'], 'name': s['name']} for s in unknown],
        'unlinked_sections': mp.get('unlinked', 0),
        'per_section': [{'section': s['section'], 'name': s['name'], 'start': s['start'],
                         'end': s['end'], 'pages': s['pages'], 'cards': s['card_count'],
                         'pages_covered': len(s['cited'])} for s in secs],
    }

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    as_json = '--json' in sys.argv
    res = [coverage(a) for a in args]
    if as_json:
        print(json.dumps(res, ensure_ascii=False, indent=1))
    else:
        for r in res:
            if r['status'] == 'unparsed':
                print(f"كود {r['code']}: not_analyzable — {r['cards_unmapped']} من {r['cards']} بطاقة استشهادها مش بيتحلّل")
                continue
            if r['status'] != 'ok':
                print(f"كود {r['code']}: مفيش خريطة ({r['status']})")
                continue
            if r.get('level') == 'chapter':
                print(f"كود {r['code']} — {r['map']} · {r['scheme']}")
                print(f"  وحدات: {r['units']} · بصفر بطاقة: {len(r['units_zero'])} · بطاقات: {r['cards']} · بره الخريطة: {r['cards_unmapped']}")
                print(f"  الوحدات الصفرية: {' '.join(r['units_zero']) or '—'}")
                print()
                continue
            print(f"كود {r['code']} — {r['map']}")
            print(f"  أبواب: {r['sections']} · صفحات في الخريطة: {r['pages_in_map']} · "
                  f"مغطّاة: {r['pages_covered']} · مكشوفة: {r['pages_uncovered']} ({r['pct_uncovered']}%) · "
                  f"بطاقات: {r['cards']} · بطاقات بره الخريطة: {r['cards_outside_map']}")
            for s in r['per_section']:
                flag = '  ⚠ صفر' if s['cards'] == 0 else ''
                print(f"    {s['section']:<10} {s['name'][:44]:<44} ص{s['start']}–{s['end']} "
                      f"({s['pages']}ص) بطاقات {s['cards']} · صفحات مغطّاة {s['pages_covered']}{flag}")
            print()
