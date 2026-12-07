import io
p = '/downloads/majra-platform/src/app/search/page.tsx'
s = io.open(p, encoding='utf-8').read()
old = '''          فهرس واحد يغطي {ar(searchData.items.length)} مدخلًا: {ar(kindCount("موضوع"))} موضوعًا،
          و{ar(kindCount("مسرد"))} مصطلحًا في المسرد، و{ar(kindCount("منهج"))} سلسلة و
          {ar(kindCount("مسار"))} مسارًا، و{ar(kindCount("مجلد"))} مجلدات، و{ar(kindCount("مرجع"))}{" "}
          مرجعًا، و{ar(kindCount("امتحان"))} سؤالًا في بنك الأسئلة، و{ar(kindCount("درس"))} دروس.'''
new = '''          فهرس واحد يغطي {ar(searchData.items.length)} مدخلًا: {ar(kindCount("موضوع"))} موضوعًا،
          و{ar(kindCount("مجلد"))} مجلدًا و{ar(kindCount("فصل"))} فصلًا و{ar(kindCount("صفحة"))} صفحة
          مجلد مفهرسة بالكلمات، و{ar(kindCount("مسرد"))} مصطلحًا في المسرد، و{ar(kindCount("منهج"))} سلسلة
          و{ar(kindCount("مسار"))} مسارًا، و{ar(kindCount("مرجع"))} مرجعًا، و{ar(kindCount("امتحان"))} سؤالًا
          في بنك الأسئلة، و{ar(kindCount("درس"))} دروس.'''
assert old in s
io.open(p, 'w', encoding='utf-8').write(s.replace(old, new))
print('ok')
