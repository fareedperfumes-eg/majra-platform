#!/usr/bin/env python3
"""يضيف اسم الباب لبطاقات 4ج اللي صفحتها بتقع في صف واحد **والصف ليه اسم باب حقيقي**.

مش بيمسك غير الحالة اللي الصف بيسمّي باب. الصف اللي اسمه اسم ملف أو فاضي أو صيغة إزاحة
مش باب، وسيبانه هو الصح — دول محتاجين اسم وثيقة، مش اسم باب.

dry-run افتراضي · --apply للكتابة. بيطبع diff لكل بطاقة.
"""
import csv, json, re, sys, collections, glob, os

AR = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
SECTION = re.compile(r'(باب|فصل|قسم|ملحق|§|Ch|Chap|Chapter|Part|App|Appendix|Subpart|Sec)\s*\.?\s*[\d٠-٩A-Za-z(]', re.I)
CHAPTERS = ['v2/ch01', 'v2/ch16', 'v5/ch13', 'v9/ch08', 'v9/ch10']


def num(v):
    v = (v or '').strip().translate(AR)
    return int(v) if v.isdigit() else None


def load_rows():
    rows = list(csv.DictReader(open('docs/page-offsets.csv', encoding='utf-8-sig')))
    by = collections.defaultdict(list)
    for r in rows:
        rf, rt = num(r['anchor_from']), num(r['anchor_to'])
        pf, pt = num(r['file_page_from']), num(r['file_page_to'])
        rng = (rf, rt) if rf and rt else ((pf, pt) if pf and pt else None)
        by[r['code']].append((rng, r['chapter'].strip()))
    return by


def is_chapter_name(nm):
    if not nm:
        return False
    if nm.startswith('`') or nm.lower().endswith('.pdf'):
        return False
    if re.match(r'^(PDF|=|\+)', nm):
        return False
    if nm == 'الوثيقة كاملة':
        return False
    return True


def page_of(ref):
    m = re.search(r'ص\s*(?:\d+(?:\.\d+)?|[IVXLCDMivxlcdm]+)\s*-\s*(\d+)', ref)
    if m:
        return int(m.group(1))
    m = re.search(r'ص\s*(\d+)\b', ref)
    return int(m.group(1)) if m else None


def main(apply=False):
    by = load_rows()
    multi = {c for c, v in by.items() if len(v) > 1}
    changed = []
    for ch in CHAPTERS:
        path = f'content/encyclopedia/{ch}/cards.json'
        raw = open(path, encoding='utf-8').read()
        doc = json.loads(raw)
        touched = 0
        for card in doc['cards']:
            ref = str(card.get('source_ref', ''))
            for m in re.finditer(r'كود\s+(\d+)', ref):
                code = m.group(1)
                if code not in multi:
                    continue
                qualified = bool(re.search(r'ص\s*(?:\d+(?:\.\d+)?|[IVXLCDMivxlcdm]+)-\d+', ref)) or bool(re.search(r'ص\s*[IVXLCDMivxlcdm]+\b', ref))
                paren = re.search(r'[(\u0028]\s*([^)\u0029]{2,40})\s*[)\u0029]', ref)
                parenOK = bool(paren) and any(paren.group(1).strip() in n or n in paren.group(1).strip() for _, n in by[code])
                if qualified or parenOK or any(n and n in ref for _, n in by[code]) or SECTION.search(ref):
                    continue
                pg = page_of(ref)
                cover = [x for x in by[code] if x[0] and pg is not None and x[0][0] <= pg <= x[0][1]]
                if len(cover) != 1:
                    continue
                nm = cover[0][1]
                if not is_chapter_name(nm):
                    continue
                new_ref = re.sub(r'(كود\s+' + re.escape(code) + r'\s*·\s*ص\s*(?:\d+(?:\.\d+)?|[IVXLCDMivxlcdm]+)\s*-?\s*\d*)',
                                 lambda mm: f'{mm.group(1)} · {nm}', ref, count=1)
                if new_ref == ref:
                    continue
                changed.append((card['unit_id'], ref, new_ref))
                card['source_ref'] = new_ref
                touched += 1
                break
        if touched and apply:
            open(path, 'w', encoding='utf-8').write(json.dumps(doc, ensure_ascii=False, indent=2) + '\n')
            print(f'  ✅ {path}: {touched} بطاقة')

    print(f'بطاقات هتتغير: {len(changed)}')
    for uid, a, b in changed[:10]:
        print(f'  {uid}\n     قبل: {a}\n     بعد: {b}')
    if len(changed) > 10:
        print(f'  … و{len(changed) - 10}')
    if not apply:
        print('(dry-run — استخدم --apply)')
    return 0


if __name__ == '__main__':
    sys.exit(main('--apply' in sys.argv))
