# خريطة فصول — كود 373

**المصدر:** `قياسات/373 USGS TWRI 3-A6 - General Procedure for Gaging Streams (20 ص).pdf`
**sha256:** `a2906f7d71b5a58faa1d2b0ced5771cb6f2b352c9f86ddb55d0997c94fadb100`
**الصفحات:** 20 (PDF)

**`source: extracted`** — الفهرس استخرجته مكتبة المصادر من الـPDF نفسه (مش من `page-offsets`).

## الإزاحة
**الصفحة المطبوعة + 6 = صفحة PDF.** مقيسة على ٥ صفحات: PDF ٧ = ص١ · ٨ = ٢ · ١٢ = ٦ · ١٦ = ١٠ · ١٨ = ١٢. **الفرق ثابت.**

## الطريقة
· العناوين **مستخرجة** من الفهرس المطبوع (PDF ٦–٧) بـ`pdftotext`.
· **الفهرس مطبوع في عمودين: العناوين في عمود والأرقام في عمود منفصل** — فالربط بينهم **بالترتيب**، ومعلَّم كده هنا.
· **البلوك الأول (١٢ عنوانًا) مربوط: ١٢ رقمًا متزايدًا لـ١٢ عنوانًا** — متسق.
· **البلوك الثاني (Discharge measurements–Continued) مش مربوط** — أرقامه متداخلة مع أرقام الأشكال في نفس العمود، **والربط بالترتيب غلط**. مسجّل تحت كناقص، **مش مخمّن**.

## الجدول
| # | القسم | أول ص مطبوعة | أول PDF |
|---|---|---|---|
| 1 | Preface | III | — |
| 2 | Abstract | 1 | 7 |
| 3 | Introduction | 1 | 7 |
| 4 | General objective and procedures | 1 | 7 |
| 5 | Selection of gaging site | 2 | 8 |
| 6 | Artificial controls | 3 | 9 |
| 7 | Measurement of stage | 5 | 11 |
| 8 | Methods of sensing stage | 5 | 11 |
| 9 | Water-stage recorders | 6 | 12 |
| 10 | Reference gages | 6 | 12 |
| 11 | Discharge measurements | 6 | 12 |
| 12 | Current-meter measurements | 7 | 13 |

## ناقص — محتاج عين على صفحة الفهرس
الأقسام دي عناوينها موجودة في الفهرس بس **أرقامها مش مربوطة**:
Indirect discharge measurements · Dilution method · Discharge ratings · Stage-discharge relations · Complex discharge ratings · Computation and preparation of discharge records · Station analysis · Manual computations · Automatic computations · Publication of records · References.
**الحل: عين على PDF ٦–٧** وربط كل عنوان برقمه. **مش هخمّن.**

**أقسام غير مربوطة:** 11 — البلوك الثاني (Discharge measurements–Continued) في الفهرس المطبوع؛ أرقامه متداخلة مع أرقام الأشكال، فالربط بالترتيب غلط. مسجّلة `not_analyzable`، مش صفر.

## ملاحظات
· صفحة Preface مطبوعة بالروماني **III** (مقدمة الوثيقة) — أول صفحة عربية في الترقيم هي ص١.
· الوثيقة ٢٠ صفحة PDF بس، وفيها ١٠ أشكال — أغلبها صور.
