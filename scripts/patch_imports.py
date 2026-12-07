import io
p = '/downloads/majra-platform/src/app/curriculum/page.tsx'
s = io.open(p, encoding='utf-8').read()
old = 'import { curriculum } from "@/data/curriculum";'
new = 'import { curriculum } from "@/data/curriculum";\nimport { seasons } from "@/data/series";\nimport Link from "next/link";'
assert old in s
if 'from "@/data/series"' not in s:
    s = s.replace(old, new, 1)
io.open(p, 'w', encoding='utf-8').write(s)
print('ok')
