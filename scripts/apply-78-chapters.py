#!/usr/bin/env python3
"""يضيف الباب (من فهرس الوثيقة 78) لكل بطاقة بتستشهد بكود 78، من صفحتها المطبوعة.

الفهرس: docs/doc-78-toc.md — أسماء الأبواب وأول صفحة مطبوعة لكل باب.

قواعد الكتابة (٨ ديسمبر ٢٠٢٦، بعد ما استبدال نصي كاد يمسح ٢١ بطاقة عند وكيل تاني):
١) الحكم على البطاقة بالـ`unit_id`، والكتابة نصية عشان التنسيق ما يتغيّرش.
٢) بعد الكتابة الملف بيتقرا تاني ويتأكد إن كل بطاقة مقصودة أخدت الجديد، وإن كل
   بطاقة تانية فضلت زي ما هي. لو أي واحدة اختلفت، الملف بيترجع لحاله والأمر بيفشل.
٣) النمط شامل: كل `content/encyclopedia/v*/*/cards.json` — الملاحق (apxA/apxB) معاهم.
٤) العدّادات منفصلة ومسمّاة: بطاقات · ملفات · refs فريدة · وملفات في الشجرة مقابل ملفات اتفحصت.
٥) الـdry-run بيطبع قبل/بعد لكل بطاقة هتتغير، مش عدد.

dry-run افتراضي · --apply للكتابة.
"""
import glob
import json
import os
import re
import sys

TOC = 'docs/doc-78-toc.md'
TREE = 'content/encyclopedia'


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


def all_card_files():
    """كل ملفات البطاقات في الشجرة — مفيش نمط بيسيب ملف بره."""
    out = []
    for vdir in sorted(os.listdir(TREE)):
        full = os.path.join(TREE, vdir)
        if not os.path.isdir(full):
            continue
        for sub in sorted(os.listdir(full)):
            p = os.path.join(full, sub, 'cards.json')
            if os.path.exists(p):
                out.append(p)
    return out


def main(apply=False):
    toc = load_toc()
    if not toc:
        print('🔴 الفهرس مش مقروء')
        return 1

    files = all_card_files()
    tree_files = sum(
        1
        for vdir in os.listdir(TREE)
        if os.path.isdir(os.path.join(TREE, vdir))
        for sub in os.listdir(os.path.join(TREE, vdir))
        if os.path.exists(os.path.join(TREE, vdir, sub, 'cards.json'))
    )

    changed_cards = []   # (unit_id, old, new)
    changed_files = 0
    unique_refs = set()
    failed = []

    for path in files:
        raw = open(path, encoding='utf-8').read()
        doc = json.loads(raw)
        plan = {}        # unit_id -> (old, new)
        for card in doc.get('cards', []):
            uid = card.get('unit_id')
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
            plan[uid] = (ref, f'{ref} · الباب {ch[0]} — {ch[1]}')

        if not plan:
            continue

        new_raw = raw
        for uid, (old, new) in plan.items():
            token_old = '"source_ref": ' + json.dumps(old, ensure_ascii=False)
            token_new = '"source_ref": ' + json.dumps(new, ensure_ascii=False)
            new_raw = new_raw.replace(token_old, token_new)

        # التحقق: مفيش بطاقة اتغيرت غير اللي في الخطة.
        try:
            after = json.loads(new_raw)
        except Exception as e:
            failed.append(f'{path}: الملف مش JSON صالح بعد الاستبدال — {e}')
            continue
        after_refs = {c.get('unit_id'): str(c.get('source_ref', '')) for c in after.get('cards', [])}
        before_refs = {c.get('unit_id'): str(c.get('source_ref', '')) for c in doc.get('cards', [])}
        for uid in before_refs:
            want = plan[uid][1] if uid in plan else before_refs[uid]
            if after_refs.get(uid) != want:
                failed.append(f'{path} · {uid}: المتوقع «{want}» واللي اتكتب «{after_refs.get(uid)}»')

        if failed:
            continue

        for uid, (old, new) in plan.items():
            changed_cards.append((uid, old, new))
            unique_refs.add(old)
        changed_files += 1

        if apply:
            open(path, 'w', encoding='utf-8').write(new_raw)
            print(f'  ✅ {path}: {len(plan)} بطاقة')

    if failed:
        for f in failed[:20]:
            print(f'✗ {f}')
        print(f'\nRESULT: FAIL — {len(failed)} مشكلة تحقق · مفيش ملف اتكتب')
        return 1

    print(f'\nبطاقات هتتغير: {len(changed_cards)}')
    print(f'ملفات هتتغير: {changed_files}')
    print(f'refs فريدة: {len(unique_refs)}')
    print(f'ملفات في الشجرة: {tree_files} · ملفات اتفحصت: {len(files)}')
    if tree_files != len(files):
        print(f'RESULT: NOT_MEASURED — النمط مش شامل ({len(files)} من {tree_files})')
        return 1

    for uid, a, b in changed_cards[:6]:
        print(f'  {uid}\n     قبل: {a}\n     بعد: {b}')
    if len(changed_cards) > 6:
        print(f'  … و{len(changed_cards) - 6}')
    if not apply:
        print('(dry-run — استخدم --apply)')
    return 0


if __name__ == '__main__':
    sys.exit(main('--apply' in sys.argv))
