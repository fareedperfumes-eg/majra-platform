#!/usr/bin/env python3
"""يضيف الباب (من فهرس الوثيقة 78) لكل بطاقة بتستشهد بكود 78، من صفحتها المطبوعة.

الفهرس: docs/doc-78-toc.md — أسماء الأبواب وأول صفحة مطبوعة لكل باب.
الكتابة نصية عشان التنسيق ما يتغيّرش: استبدال قيمة `source_ref` بس.
dry-run افتراضي · --apply للكتابة.
"""
import glob, json, os, re, sys

TOC = 'docs/doc-78-toc.md'


def load_toc():
    txt = open(TOC, encoding='utf-8').read()
    rows = []
    for m in re.finditer(r'^\|\s*([IVX]+|APPENDIX)\s*\|\s*([^|]+?)\s*\|\s*([\d٠-٩]+)\s*\|', txt, re.M):
        num, name, start = m.group(1), m.group(2), m.group(3)
        start = int(start.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')))
        rows.append((num, name, start))
    rows.sort(key=lambda r: r[2])
    return rows


def chapter_of(page, toc):
    cur = None
    for num, name, start in toc:
        if page >= start:
            cur = (num, name)
    return cur


def page_of(ref):
    ref = ref.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789'))
    m = re.search(r'ص\s*(?:\d+(?:\.\d+)?)\s*-\s*(\d+)', ref)
    if m:
        return int(m.group(1))
    m = re.search(r'ص\s*(\d+)\b', ref)
    return int(m.group(1)) if m else None


def main(apply=False):
    toc = load_toc()
    if not toc:
        print('🔴 الفهرس مش مقروء')
        return 1
    changed = []
    for path in sorted(glob.glob('content/encyclopedia/v*/ch*/cards.json')):
        raw = open(path, encoding='utf-8').read()
        doc = json.loads(raw)
        pairs = {}
        for card in doc['cards']:
            ref = str(card.get('source_ref', ''))
            if not re.search(r'كود\s+78\b', ref):
                continue
            if re.search(r'الباب\s+(?:[IVX]+|APPENDIX)\s*—', ref):
                continue
            pg = page_of(ref)
            if pg is None:
                continue
            ch = chapter_of(pg, toc)
            if not ch:
                continue
            new_ref = f'{ref} · الباب {ch[0]} — {ch[1]}'
            pairs[ref] = new_ref
            changed.append((card['unit_id'], ref, new_ref))
        if pairs and apply:
            txt = raw
            for o, n in pairs.items():
                txt = txt.replace('"source_ref": ' + json.dumps(o, ensure_ascii=False), '"source_ref": ' + json.dumps(n, ensure_ascii=False))
            open(path, 'w', encoding='utf-8').write(txt)
            print(f'  ✅ {path}: {len(pairs)} استشهاد مختلف')
    print(f'بطاقات هتتغير: {len(changed)}')
    for uid, a, b in changed[:6]:
        print(f'  {uid}\n     قبل: {a}\n     بعد: {b}')
    if len(changed) > 6:
        print(f'  … و{len(changed) - 6}')
    if not apply:
        print('(dry-run — استخدم --apply)')
    return 0


if __name__ == '__main__':
    sys.exit(main('--apply' in sys.argv))
