
## صف اتشال من `docs/page-offsets.csv` (٨ ديسمبر ٢٠٢٦)

صف مش باب — ملاحظة كاتب دخلت جدول الإزاحات: `chapter` و`note` الاتنين اسم ملف، و`offset` = «غير مقيس».

- `code`: 156
- `doc`: **156**
- `chapter`: `156-instrumentation-screen-56523fe4.pdf`
- `offset`: غير مقيس
- `evidence`: PDF 120 = ص102 · PDF 240 = ص222 · PDF 134 = ص116
- `status`: متحقق
- `source`: writer
- `note`: `156-instrumentation-screen-56523fe4.pdf`
- `file`: 156-USBR-Embankment-Dam-Instrumentation-Manual.pdf
- `file_bytes`: 37839812

## صفّان اتشالوا من `docs/page-offsets.csv` (٨ ديسمبر ٢٠٢٦)

صفوف مش أبواب: `chapter` اسم ملف، و`offset` = حجم الملف بالبايت. الملفين الاتنين ليهم صفوف صح بالفعل،
والصفوف دي مكانتش بتحل أي بطاقة (الإزاحة ١٨ مليون بتخلي المدى سالب). اتشالوا مع سطرينهم في `docs/known-failures.csv`.

- كود **78** — `chapter`: `USBR-Drainage-Manual.pdf` · `offset`: 18,171,460 (= `file_bytes` 18171460)
  البديل الموجود: صف «متن · PDF 1–340» بإزاحة +19 (غطّى ٣٢١ صفحة).
- كود **86** — `chapter`: `160 FAO IDP 62 Land Drainage Systems-…pdf` · `offset`: 2,500,880 (= `file_bytes` 2500880)
  الكود ده مفيش عليه ولا بطاقة واحدة، فالصف مكانش بيأثر على حاجة.

بعد الشيل: «فحص نوع chapter: صف باسم ملف» ٢ → **٠**، و«الإزاحة = حجم الملف» ٢ → **٠**، وعدد البطاقات اللي بتتحل ما اتغيرش.
