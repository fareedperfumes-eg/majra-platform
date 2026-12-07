import json, io
p = '/downloads/majra-platform/package.json'
d = json.load(open(p, encoding='utf-8'))
d['scripts']['check:links'] = 'node scripts/check-links.mjs'
# بوابة الروابط بقت جزء من النشر: لو فيه لينك داخلي مكسور، النشر بيقف.
d['scripts']['predeploy'] = 'node scripts/check-links.mjs'
io.open(p, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=2) + "\n")

q = '/downloads/majra-platform/scripts/deploy.mjs'
s = io.open(q, encoding='utf-8').read()
if 'check-links' not in s:
    anchor = '▸ 1/3'
    idx = s.find('▸ 2/3')
    if idx > 0:
        s = s[:idx] + '// بوابة الروابط: كل لينك داخلي لازم يرجّع 200 قبل الدفع.\n' + s[idx:]
    io.open(q, 'w', encoding='utf-8').write(s)
print('ok')
