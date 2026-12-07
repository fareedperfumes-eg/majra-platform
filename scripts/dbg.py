import io, json, re
s = io.open('src/data/volumes.ts', encoding='utf-8').read()
i = s.find('export const volumes')
eq = s.find('=', i)
j = eq + 1
while s[j] not in '[{':
    j += 1
slice_ = s[j:]
print('start char', repr(slice_[:40]))
print('around 1228:', repr(slice_[1180:1320]))
body = re.sub(r'//[^\n]*', '', slice_)
body = re.sub(r'([{,]s*)([A-Za-z_$][\w$]*)s*:', lambda m: m.group(1) + '"' + m.group(2) + '":', body)
print('after regex:', repr(body[1180:1320]))
