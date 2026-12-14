p = 'scripts/check-encyclopedia.mjs'
lines = open(p, encoding='utf-8').read().split('\n')
for i, l in enumerate(lines):
    if 54 <= i <= 72:
        print(i + 1, '|', repr(l[:120]))
