import io
p = '/downloads/majra-platform/scripts/check-numbers.mjs'
s = io.open(p, encoding='utf-8').read()

old1 = 'ok(rows === topics.length, `المشروعات: ${rows} صفًا = ${topics.length} موضوعًا`);'
new1 = ('const projectable = topics.filter((t) => (t.levels ?? 0) >= 3).length;\n'
        'ok(rows === projectable, `المشروعات: ${rows} صفًا = ${projectable} موضوعًا بمستويات ٣+ من ${topics.length}`);')
assert old1 in s
s = s.replace(old1, new1)

old2 = 'const spineIds = topics.filter((t) => !t.id.startsWith("auth-")).map((t) => t.id);'
new2 = ('// محور البرامج بقى له صفحات موضوعات، فهو مش من العمود الفقري ولا من فصول المكتبة.\n'
        'const spineIds = topics.filter((t) => !t.id.startsWith("auth-") && !t.id.startsWith("tool-")).map((t) => t.id);')
assert old2 in s
s = s.replace(old2, new2)

old3 = 'ok(axisPlaced.every((id) => !allTopicIds.has(id)), "الكورسات: مواضيع محور البرامج مش مضافة لصفحة الموضوعات (مفيش رابط مكسور)");'
new3 = 'ok(axisPlaced.every((id) => allTopicIds.has(id)), "الكورسات: كل موضوع في محور البرامج له صفحة في فهرس الموضوعات");'
assert old3 in s
s = s.replace(old3, new3)
io.open(p, 'w', encoding='utf-8').write(s)
print('ok')
