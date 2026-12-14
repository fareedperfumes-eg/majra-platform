# خريطة فصول — كود 63

**المصدر:** `مياه جوفية ونزح/63 USGS TWRI 3-B8 - System and Boundary Conceptualization in Ground-Water Flow Simulation (Reilly 2001).pdf`
**sha256:** `7f50b153702b7624d7d4085188e5794b76598c6c1514eb2d80d537eadb65b11b`
**الصفحات:** 38 (PDF)

**`source: extracted`** — الفهرس استخرجته مكتبة المصادر من الـPDF نفسه (مش من `page-offsets`).

## الإزاحة
**الصفحة المطبوعة + 8 = صفحة PDF.** مقيسة على ٥ صفحات: PDF ٩ = ص١ · ١٥ = ص٧ · ٢٠ = ص١٢ · ٢٥ = ص١٧ · ٣٥ = ص٢٧. الفرق ثابت.

## الطريقة
· العناوين وصفحات البداية **مستخرجة** من الفهرس المطبوع بـ`pdftotext` — مش مكتوبة يدويًا.
· **آخر صفحة = بداية أول قسم تالٍ يبدأ في صفحة مختلفة − ١.**
· **الأقسام اللي بتشارك نفس صفحة البداية بتشارك نفس آخر صفحة** (الصفحة المشتركة بتتحسب للكل، مش لواحد).
· **آخر قسم = آخر صفحة مطبوعة في الوثيقة (ص27).**
· **أي صف `آخر < أول` بيطلع `INVALID` — مش رقم.**

## الجدول
| # | القسم | أول ص مطبوعة | آخر ص مطبوعة | أول PDF | آخر PDF |
|---|---|---|---|---|---|
| 1 | Abstract | 1 | 1 | 9 | 9 |
| 2 | Introduction | 1 | 1 | 9 | 9 |
| 3 | Selection and simulation of physical features… | 2 | 2 | 10 | 10 |
| 4 | Streams | 3 | 5 | 11 | 13 |
| 5 | Lakes and reservoirs | 6 | 6 | 14 | 14 |
| 6 | Wetlands | 7 | 8 | 15 | 16 |
| 7 | Springs | 7 | 8 | 15 | 16 |
| 8 | Recharge at the water table | 7 | 8 | 15 | 16 |
| 9 | Earth materials of low hydraulic conductivity | 9 | 10 | 17 | 18 |
| 10 | Inter-basin flow | 9 | 10 | 17 | 18 |
| 11 | Ground-water evapotranspiration | 9 | 10 | 17 | 18 |
| 12 | Spatial changes in density of water | 11 | 11 | 19 | 19 |
| 13 | Ground-water divides | 12 | 13 | 20 | 21 |
| 14 | Artificial boundaries that are not physical features | 14 | 15 | 22 | 23 |
| 15 | Examples of conceptualization for two models | 14 | 15 | 22 | 23 |
| 16 | Albuquerque Basin, New Mexico | 14 | 15 | 22 | 23 |
| 17 |   ‑ BC, lateral extent | 16 | 18 | 24 | 26 |
| 18 |   ‑ BC, bottom of model | 16 | 18 | 24 | 26 |
| 19 |   ‑ BC, top of model | 16 | 18 | 24 | 26 |
| 20 |   ‑ water budget | 16 | 18 | 24 | 26 |
| 21 | Long Island, New York | 19 | 20 | 27 | 28 |
| 22 |   ‑ BC, lateral extent | 21 | 21 | 29 | 29 |
| 23 |   ‑ BC, bottom of model | 21 | 21 | 29 | 29 |
| 24 |   ‑ BC, top of model | 22 | 22 | 30 | 30 |
| 25 |   ‑ water budget | 22 | 22 | 30 | 30 |
| 26 | Summary and Conclusions | 23 | 25 | 31 | 33 |
| 27 | Acknowledgments | 23 | 25 | 31 | 33 |
| 28 | Selected References | 23 | 25 | 31 | 33 |
| 29 | Appendix 1 — MODFLOW packages | 26 | 26 | 34 | 34 |
| 30 | Techniques of Water-Resources Investigations (series page) | 27 | 27 | 35 | 35 |

## ملاحظات
· الأقسام المتداخلة (Wetlands · Springs · Recharge كلهم ص٧) **مش خطأ** — الفهرس بيحطهم على نفس الصفحة.
· «Abstract» و«Introduction» الاتنين ص١.
· مفيش تعارض بين الفهرس والصفحات في الوثيقة دي.

**صفوف INVALID:** 0
