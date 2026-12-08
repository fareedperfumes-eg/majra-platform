# حاكم إزاحات الصفحات — مين الملف، ومين بيقراه، ومين بيكتب فيه

## الملف الحاكم

`docs/page-offsets.csv` — **هو الوحيد**. كل صف فيه = إزاحة واحدة مقيسة لوثيقة، بأعمدة:
`code · doc · chapter · offset · evidence · status · superseded_by · source · writer_measured · library_measured · note · file · file_bytes · file_sha256 · part_kind · num_pos · page · scheme · file_page_from · file_page_to · anchor_source · anchor_from · anchor_to · anchor_kind · page_from · page_to`

- `page_from` / `page_to` = مدى الصفحات المطبوعة اللي الصف بيغطيها (مش فهارس PDF)، **مكتوب بصيغة الوثيقة نفسها**: `6-1`..`6-73` للوثيقة اللي بترقّم كل فصل لوحده، `1`..`374` للترقيم المتصل، `II.5` للملاحق. الصفوف اللي لسه مالهاش مدى مطبوع بتسيب العمودين فاضيين.
- المفتاح اللي بيمنع التكرار: `(code · scheme · chapter · file · part_kind)` + مدى الصفحات المطبوع. الفاحص بيقرا الحد بادئة + رقم، وبيطابق **جوّه نفس البادئة بس** (`6-14` مش `14`)، فوثيقة بترقيم فصلي بيتكرر فيها الرقم ومش بيتعارض. صفين بنفس المفتاح ومدى متداخل بإزاحتين مختلفتين = FAIL في `scripts/check-offset-range.mjs`؛ نفس الإزاحة على مدى متداخل = WARN بالعدد.

## تحذير: خلية `chapter` لازم فيها شرطة ASCII

> لمرجع بصيغة `ص 630-4.25`، البوابة بتلتقط بـ`/ص\s*(\d+)\s*-\s*(\d+)/` — **شرطة ASCII بس**. الرقم اللي **قبل** الشرطة (`630`) هو المفتاح، واللي **بعدها** (`4`) هو الصفحة. فلتر المفتاح بيدوّر على `630` حرفيًا جوه خلية `chapter`. ومسار «باب» ده بيتفعّل بس لو الكود عنده صف واحد على الأقل `chapter` بتاعه فيه `\d+-\d+` بشرطة ASCII. فخلية `chapter` لازم تكتب رقم الباب بشرطة ASCII (`630-4`) — لو اتكتبت «الفصل الرابع» بس، البطاقة بتنزل لمسار «صفحة كتاب» وتتقرا صفحة ٦٣٠، والـ٨٤ بطاقة تقع صامتة والعدّاد يطلع غلط.

## الفاحص بيقرا أنهي مسار بالظبط

`scripts/check-offset-range.mjs` بيقرا **`docs/page-offsets.csv`** بطريقتين لنفس الملف:

- `path.join(ROOT, "docs/page-offsets.csv")` — و`ROOT = process.cwd()`، يعني الفاحص لازم يتشغّل من جذر الريبو.
- `new URL("../docs/page-offsets.csv", import.meta.url)` — نفس الملف بالنسبة لمكان السكربت.

مفيش مسار تالت. باقي السكربتات اللي بتقرا الحاكم: `build-series.mjs` · `check-csv-shape.mjs` · `check-encyclopedia.mjs` · `check-equation-pages.py` · `check-offsets.mjs` · `check-series.mjs` · `gen-page-offsets.mjs` · `sample-cards.py` · `scripts/lib/csv.mjs` (قارئ مشترك).

## المكتبة بتسلّم إزاي

- القياس بيوصل في **ملف باسم مختلف وفيه التاريخ**: `file-ranges-YYYY-MM-DD.csv` (آخر تسليم: `file-ranges-2026-12-08.csv`)، ومكانه بره الحاكم.
- التسليم بيتحوّل لصفوف **في الحاكم** — الحاكم هو الملف الوحيد اللي بيتكتب فيه. مفيش كتابة فوق أي ملف تاني بالاسم ده.
- **الحاكم بيتكتب من ملفات المكتبة المسلّمة بس.** وكيل واحد بيكتب في `docs/page-offsets.csv`؛ الوكلاء التانيين بيسلّموا ملف بنفس الشكل ومابيكتبوش في الريبو.
- صف بيدخل الحاكم لازم يكون: إزاحة رقمية + `status` مفهوم + مدى الصفحات المطبوع (`page_from`/`page_to`) لو معروف + هوية الملف (`file` + `file_sha256`).
- **ممنوع** نسخة تانية من الحاكم جوّه `docs/` أو أي مكان في الشجرة. لو ظهر ملف اسمه `page-offsets*.csv` جديد، بيتسجّل هنا الأول وبعدين يتقرر مصيره.

## قايمة الملفات بالاسم ده (٣٢ ملف · ٦ جوّه الريبو · ٢٦ نسخة شغل خارجية)

| المسار | آخر تعديل | بايت | مين بيقراه | مين بيكتب فيه |
|---|---|---|---|---|
| `docs/page-offsets.csv` | 2026-12-08 14:54 | 286318 | الفاحص + ٢٣ سكربت | **هو الحاكم** — الكتابة فيه بأمر صريح بس |
| `docs/page-offsets-clean.csv` | 2026-12-08 12:52 | 217686 | **ولا حد** | — (نسخة قديمة، مفيش قارئ) |
| `docs/page-offsets-auto.csv` | 2026-12-08 12:42 | 2561 | `check-equation-pages.py` | `build-equation-index.py` (مولّد) |
| `docs/page-offsets-notes.md` | 2026-12-08 13:10 | 616 | — | — |
| `docs/PAGE-OFFSETS.md` | 2026-12-08 06:58 | 43641 | — | — |
| `docs/PAGE-OFFSETS-TABLE.md` | 2026-12-08 06:58 | 81683 | — | `gen-page-offsets.mjs` (مولّد) |
| `/downloads/page-offsets-2026-12-08.csv` | 11:44 | 216508 | — | تسليم/نسخة شغل |
| `/downloads/page-offsets-clean-2026-12-08-a4d7abff.csv` | 12:52 | 217686 | — | نفس محتوى `docs/page-offsets-clean.csv` بالبايت |
| `/downloads/page-offsets-v9-2026-12-08-ab5e2091.csv` | 13:02 | 233151 | — | نسخة شغل |
| `/downloads/page-offsets-v7-2026-12-08-d0aeec68.csv` | 13:00 | 231989 | — | نسخة شغل |
| `/downloads/page-offsets-merged-wip.csv` | 10:47 | 254024 | — | نسخة شغل |
| `/downloads/page-offsets-1a1d3a86.csv` | 06:02 | 10555 | — | نسخة شغل |
| `/downloads/page-offsets-measured-c8fe748d.csv` | 10:44 | 7242 | — | نسخة شغل |
| `/downloads/page-offsets-samples-46e002e7.csv` | 10:44 | 2061 | — | نسخة شغل |
| `/downloads/page-offsets-sha256-fdfb0d8d.csv` | 10:54 | 8923 | — | نسخة شغل |
| `/downloads/PAGE-OFFSETS-إضافة-2026-12-07-bd2d4b2c.md` | 2026-12-07 23:52 | 3597 | — | تسليم |
| `/tmp/base/docs/page-offsets.csv` | 10:09 | 211115 | — | نسخة شغل |
| `/tmp/w12/docs/page-offsets.csv` | 11:17 | 213193 | — | نسخة شغل |
| `/tmp/w13/docs/page-offsets.csv` | 11:17 | 213193 | — | نسخة شغل |
| `/tmp/w14/docs/page-offsets.csv` | 11:29 | 213193 | — | نسخة شغل |
| `/tmp/wt3/docs/page-offsets.csv` | 11:10 | 213193 | — | نسخة شغل |
| `/tmp/page-offsets.before.csv` | 13:44 | 238539 | — | نسخة احتياطية |

(باقي الصفوف في القايمة الكاملة بالريبو هي نفس الأسماء جوّه `/tmp/base`, `/tmp/w12`, `/tmp/w13`, `/tmp/w14`, `/tmp/wt3` — نسخ `PAGE-OFFSETS.md` و`PAGE-OFFSETS-TABLE.md` بجانب كل نسخة.)

الملفات دي **ما اتشالتش**. `docs/page-offsets-clean.csv` مرشّح للحذف لأنه نسخة قديمة مفيش حد بيقراها، والقرار لصاحب الشغل.
