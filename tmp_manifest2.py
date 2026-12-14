import csv, os, hashlib, glob, json

rows = list(csv.DictReader(open('docs/source-manifest.csv', encoding='utf-8-sig')))
by_code = {}
for r in rows:
    by_code[(r.get('code') or '').strip().lstrip('0') or '0'] = r

want = ['2', '7', '104', '246', '59', '63', '61']

# hash every pdf under /downloads
files = []
for root, dirs, fs in os.walk('/downloads'):
    for f in fs:
        if f.lower().endswith('.pdf'):
            files.append(os.path.join(root, f))
print('pdfs under /downloads:', len(files))
sha = {}
for p in files:
    h = hashlib.sha256()
    with open(p, 'rb') as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b''):
            h.update(chunk)
    sha.setdefault(h.hexdigest(), []).append(p)
print('distinct sha256:', len(sha))

out = []
for code in want:
    r = by_code.get(code)
    if not r:
        out.append((code, 'NOT-IN-MANIFEST', '', 0, ''))
        continue
    want_sha = (r.get('sha256') or '').strip()
    hits = sha.get(want_sha, [])
    size = int(r.get('bytes') or 0)
    out.append((code, 'FOUND' if hits else 'MISSING', hits[0] if hits else '', size, r.get('file', '')[:60]))

for o in out:
    print(o[0], '|', o[1], '|', o[3], 'bytes |', o[4], '|', o[2][:90])
json.dump(out, open('/tmp/manifest_hits.json', 'w', encoding='utf-8'), ensure_ascii=False)
