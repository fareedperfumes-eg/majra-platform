import io
for p in ['/downloads/majra-platform/src/components/search/SearchClient.tsx',
          '/downloads/majra-platform/scripts/test-words.mjs']:
    s = io.open(p, encoding='utf-8').read()
    old = 'else if (k.includes(term)) s += 1;'
    new = 'else if (k.includes(term)) s += i.kind === "صفحة" ? 3 : 1;'
    assert old in s, p
    io.open(p, 'w', encoding='utf-8').write(s.replace(old, new))
print('ok')
