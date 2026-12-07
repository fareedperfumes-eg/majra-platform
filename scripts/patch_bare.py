import io
p = '/downloads/majra-platform/src/components/search/SearchClient.tsx'
s = io.open(p, encoding='utf-8').read()

old_norm = '''const KIND_ORDER'''
new_norm = '''/** «ال» التعريف بتتشال من الكلمة عشان «التعقيم» تلاقي «تعقيم» والعكس. */
function bare(s: string): string {
  return s
    .split(" ")
    .map((w) => w.replace(/^ال/, ""))
    .join(" ");
}

const KIND_ORDER'''
assert old_norm in s
s = s.replace(old_norm, new_norm, 1)

old = '''    const terms = nq.split(" ").filter(Boolean);
    const scored: { i: Item; s: number }[] = [];
    for (const i of pool) {
      const t = norm(i.title);
      const k = norm(i.keys + " " + i.sub);'''
new = '''    const terms = bare(nq).split(" ").filter(Boolean);
    const scored: { i: Item; s: number }[] = [];
    for (const i of pool) {
      const t = norm(i.title);
      const tb = bare(t);
      const k = bare(norm(i.keys + " " + i.sub));'''
assert old in s
s = s.replace(old, new, 1)

old2 = '''      for (const term of terms) {
        if (t.startsWith(term)) s += 6;
        else if (t.includes(term)) s += 4;
        else if (k.includes(term)) s += 1;'''
new2 = '''      for (const term of terms) {
        if (t.startsWith(term) || tb.startsWith(term)) s += 6;
        else if (t.includes(term) || tb.includes(term)) s += 4;
        else if (k.includes(term)) s += 1;'''
assert old2 in s
s = s.replace(old2, new2, 1)
io.open(p, 'w', encoding='utf-8').write(s)
print('ok')
