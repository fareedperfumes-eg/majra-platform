import json
d = json.load(open('/downloads/majra-platform/src/data/tool-topics.json', encoding='utf-8'))
print('keys', list(d.keys()))
t = d.get('topics') or d.get('items') or []
print('count', len(t))
for x in t:
    print('-', (x.get('ar') or x.get('title') or '')[:40], '|', x.get('id', ''))
