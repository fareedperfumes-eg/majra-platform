import io
p = '/downloads/majra-platform/src/data/courses.ts'
s = io.open(p, encoding='utf-8').read()
old = 'export interface CourseTopic { id: string; ar: string }'
new = 'export interface CourseTopic { id: string; ar: string; linkable?: boolean }'
assert old in s
io.open(p, 'w', encoding='utf-8').write(s.replace(old, new, 1))
print('ok')
