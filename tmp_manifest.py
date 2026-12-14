import csv, os, collections
rows = list(csv.DictReader(open('docs/source-manifest.csv', encoding='utf-8-sig')))
print('columns:', list(rows[0].keys()))
print('rows:', len(rows))
want = {'2', '7', '104', '246', '59', '63', '61'}
roots = collections.Counter()
for r in rows:
    fp = r.get('file_path') or r.get('path') or ''
    if fp:
        roots[os.path.dirname(fp)] += 1
print('top dirs:', roots.most_common(5))
for code in ['2', '7', '104', '246', '59', '63', '61']:
    hit = [r for r in rows if (r.get('code') or '').strip().lstrip('0') == code]
    if not hit:
        print('code', code, '· NOT IN MANIFEST')
        continue
    r = hit[0]
    fp = r.get('file_path') or r.get('path') or ''
    ex = os.path.exists(fp)
    size = os.path.getsize(fp) if ex else 0
    print('code', code, '· exists:', 'YES' if ex else 'NO', '· bytes:', size, '· path:', fp[:110])
