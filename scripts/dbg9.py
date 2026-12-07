import json, re, io
s = io.open('/downloads/majra-platform/src/data/series.ts', encoding='utf-8').read()
start = s.find('[', s.find('=', s.find('export const seasons')))
end = s.rfind(']')
j = json.JSONDecoder().raw_decode(s[start:])[0]
topics = json.load(open('/downloads/majra-platform/src/data/topics-index.json', encoding='utf-8'))


def n(x):
    x = re.sub(r'[\u064B-\u0652\u0670\u0640]', '', x)
    x = x.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ى', 'ي').replace('ة', 'ه')
    return re.sub(r'\s+', ' ', x).strip()


T = {n(t['ar']): t['id'] for t in topics}
print('topics', len(topics), 'seasons', len(j))
tot_eps = tot_hit = 0
for se in j:
    eps = se.get('episodes', [])
    units = {}
    for e in eps:
        for u in e.get('units', []):
            units[u['code']] = u['title']
    hit = {c: T[n(t)] for c, t in units.items() if n(t) in T}
    eps_hit = sum(1 for e in eps if any(u['code'] in hit for u in e.get('units', [])))
    tot_eps += len(eps)
    tot_hit += eps_hit
    print(se['id'], 'eps', len(eps), 'eps-with-topic', eps_hit, 'units', len(units), 'unit-topic-matches', len(hit))
print('TOTAL eps', tot_eps, 'with topic', tot_hit)
