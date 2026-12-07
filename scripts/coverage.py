import json, io, re
s = io.open('/downloads/majra-platform/src/data/series.ts', encoding='utf-8').read()
seasons = json.JSONDecoder().raw_decode(s[s.find('[', s.find('=', s.find('export const seasons'))):])[0]
cur = io.open('/downloads/majra-platform/src/data/curriculum.ts', encoding='utf-8').read()
c = json.JSONDecoder().raw_decode(cur[cur.find('{'):])[0]
units_by_series = {str(se['n']): len(se.get('units', [])) for se in c['series']}
covered = {}
for se in seasons:
    for ep in se.get('episodes', []):
        for u in ep.get('units', []):
            covered.setdefault(u['code'].split('-')[0], set()).add(u['code'])
total_units = sum(units_by_series.values())
covered_all = sum(len(v) for v in covered.values())
print('curriculum series', len(units_by_series), 'units total', total_units)
print('units with an episode', covered_all, '=', round(100 * covered_all / total_units), '%')
for k in sorted(covered):
    print('series', k, len(covered[k]), 'of', units_by_series.get(k, '?'))
