import io
p = '/downloads/majra-platform/scripts/deploy.mjs'
s = io.open(p, encoding='utf-8').read()
bad_start = s.find('console.log("// بوابة الروابط')
assert bad_start > 0
bad_end = s.find('▸ 2/3 تجهيز مجلد النشر', bad_start)
assert bad_end > bad_start
line_end = s.find('\n', bad_end)
s = s[:bad_start] + 'console.log("▸ 2/3 تجهيز مجلد النشر");' + s[line_end:]
io.open(p, 'w', encoding='utf-8').write(s)
print(s[bad_start - 120:bad_start + 160])
