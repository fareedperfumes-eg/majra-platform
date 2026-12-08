#!/usr/bin/env python3
"""عيّنة بشرية: ٣ بطاقات لكل كود (أقل صفحة · وسط · أعلى صفحة)، وتحسب صفحة PDF وترندر الصفحة.

الاستخدام: sample-cards.py <code> <pdf-path>
بيطبع: البطاقة · الصفحة المستشهدة · الإزاحة · صفحة PDF · مسار الصورة.
"""
import csv, json, re, subprocess, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AR = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
F = re.compile(r'^PDF\s*=\s*المطبوع\s*([+−-])\s*(\d+)')
FS = re.compile(r'^PDF\s*=\s*ص\s*([+−-])\s*(\d+)')


def offset_of(v):
    v = (v or '').strip().translate(AR)
    if v.lstrip('+-').isdigit():
        return int(v)
    for rx in (F, FS):
        m = rx.match(v)
        if m:
            return (-1 if m.group(1) in '−-' else 1) * int(m.group(2))
    return None


def key_of(ch):
    c = re.sub(r'\([^)]*\)', ' ', ch or '').strip().translate(AR)
    m = re.search(r'\d+(?:\.\d+)*(?:\s*[A-Za-z\u0621-\u064A])?', c)
    if m:
        return re.sub(r'\s+', '', m.group(0))
    m = re.search(r'\b([A-Z])\b', c)
    return m.group(1) if m else c


def load_rows(code):
    rows = {}
    with open(os.path.join(ROOT, 'docs/page-offsets.csv'), encoding='utf-8-sig') as fh:
        for r in csv.DictReader(fh):
            if (r['code'] or '').strip() != code:
                continue
            k = key_of(r['chapter'])
            off = offset_of(r['offset'])
            if off is None:
                continue
            rows.setdefault(k, []).append((off, r['offset'], r['evidence'][:60], r['status']))
    return rows


def split_printed(pp):
    pp = (pp or '').strip().translate(AR)
    m = re.match(r'^(.*?)-(\d+)$', pp)
    if not m:
        return None, None
    return re.sub(r'\s+', '', m.group(1)), int(m.group(2))


def main():
    code, pdf = sys.argv[1], sys.argv[2]
    rows = load_rows(code)
    cards = json.load(open(os.path.join(ROOT, 'public/data/cards-index.json'), encoding='utf-8'))
    if isinstance(cards, dict):
        cards = cards.get('cards', [])
    mine = [c for c in cards if str(c.get('card_id', '')).startswith(f'V') and c.get('code') == code]
    if not mine:
        mine = [c for c in cards if str(c.get('card_id', '')).split('.')[0:1] and c.get('code') == code]
    if not mine:
        mine = [c for c in cards if code in str(c.get('source_ref', ''))]
    print(f'كود {code}: صفوف إزاحة {len(rows)} · بطاقات {len(mine)}')

    resolved = []
    for c in mine:
        sec, pg = split_printed(c.get('printed_page'))
        if sec is None or sec not in rows:
            continue
        for off, raw, ev, st in rows[sec]:
            resolved.append((pg, c['card_id'], c.get('printed_page'), sec, off, raw, ev, st, pg + off))
    resolved.sort(key=lambda x: (x[0], x[1]))
    if not resolved:
        print('⚠️ صفر بطاقة مطابقة')
        return 1
    print(f'بطاقات مربوطة بصف: {len(resolved)}')
    picks = [resolved[0], resolved[len(resolved) // 2], resolved[-1]]
    os.makedirs('/downloads/sample', exist_ok=True)
    print(f"{'البطاقة':<12} {'ص':>5} {'الإزاحة':>8} {'PDF':>5}  {'الفصل':<10} {'الحالة':<8} صورة")
    for pg, cid, pp, sec, off, raw, ev, st, pdfp in picks:
        png = f'/downloads/sample/{code}-{cid}-p{pdfp}.png'
        if pdfp >= 1:
            subprocess.run(['pdftoppm', '-f', str(pdfp), '-l', str(pdfp), '-r', '110', '-png',
                            '-singlefile', pdf, png[:-4]], check=False)
        print(f'{cid:<12} {pg:>5} {raw:>8} {pdfp:>5}  {sec:<10} {st:<8} {png}')
        print(f'   الدليل: {ev}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
