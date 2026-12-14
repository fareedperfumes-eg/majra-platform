# خريطة فصول — كود 186

**المصدر:** `مياه جوفية ونزح/186-USGS-WSP-2220-Basic-Ground-Water-Hydrology-Heath-1983.pdf`
**sha256:** `a625f5637325040a804fb11e33aa126c3230c3652cca1b0179148e35fe5782b7`
**الصفحات:** 91 (PDF)

**`source: extracted`** — الفهرس استخرجته مكتبة المصادر من الـPDF نفسه (مش من `page-offsets`).

## الإزاحة
**الصفحة المطبوعة + 5 = صفحة PDF.** مقيسة على ٧ صفحات: PDF ٦ = ص١ · ١٤ = ٩ · ١٥ = ١٠ · ٣٠ = ٢٥ · ٥٠ = ٤٥ · ٧٠ = ٦٥ · ٩٠ = ٨٥. الفرق ثابت.

## الطريقة
· العناوين وصفحات البداية **مستخرجة** من الفهرس المطبوع بـ`pdftotext` — مش مكتوبة يدويًا.
· **آخر صفحة = بداية أول قسم تالٍ يبدأ في صفحة مختلفة − ١.**
· **الأقسام اللي بتشارك نفس صفحة البداية بتشارك نفس آخر صفحة** (الصفحة المشتركة بتتحسب للكل، مش لواحد).
· **آخر قسم = آخر صفحة مطبوعة في الوثيقة (ص86).**
· **أي صف `آخر < أول` بيطلع `INVALID` — مش رقم.**

## الجدول
| # | القسم | أول ص مطبوعة | آخر ص مطبوعة | أول PDF | آخر PDF |
|---|---|---|---|---|---|
| 1 | Ground-water hydrology | 1 | 1 | 6 | 6 |
| 2 | Rocks and water | 2 | 3 | 7 | 8 |
| 3 | Underground water | 4 | 4 | 9 | 9 |
| 4 | Hydrologic cycle | 5 | 5 | 10 | 10 |
| 5 | Aquifers and confining beds | 6 | 6 | 11 | 11 |
| 6 | Porosity | 7 | 9 | 12 | 14 |
| 7 | Specific yield and specific retention | — | — | — | — |
| 8 | Heads and gradients | 10 | 11 | 15 | 16 |
| 9 | Hydraulic conductivity | 12 | 13 | 17 | 18 |
| 10 | Functions of ground-water systems | 14 | 15 | 19 | 20 |
| 11 | Capillarity and unsaturated flow | 16 | 17 | 21 | 22 |
| 12 | Stratification and unsaturated flow | 18 | 18 | 23 | 23 |
| 13 | Saturated flow and dispersion | 19 | 19 | 24 | 24 |
| 14 | Ground-water movement and topography | 20 | 20 | 25 | 25 |
| 15 | Ground-water flow nets | 21 | 23 | 26 | 28 |
| 16 | Ground-water movement and stratification | 24 | 24 | 29 | 29 |
| 17 | Ground-water velocity | 25 | 25 | 30 | 30 |
| 18 | Transmissivity | 26 | 27 | 31 | 32 |
| 19 | Storage coefficient | 28 | 29 | 33 | 34 |
| 20 | Cone of depression | 30 | 31 | 35 | 36 |
| 21 | Source of water derived from wells | 32 | 33 | 37 | 38 |
| 22 | Aquifertests | 34 | 35 | 39 | 40 |
| 23 | Analysis of aquifer-test data | 36 | 37 | 41 | 42 |
| 24 | Time-drawdown analysis | 38 | 39 | 43 | 44 |
| 25 | Distance-drawdown analysis | 40 | 41 | 45 | 46 |
| 26 | Single-well tests | 42 | 43 | 47 | 48 |
| 27 | Well interference | 44 | 45 | 49 | 50 |
| 28 | Aquifer boundaries | 46 | 47 | 51 | 52 |
| 29 | Tests affected by lateral boundaries | 48 | 49 | 53 | 54 |
| 30 | Tests affected by leaky confining beds | 50 | 51 | 55 | 56 |
| 31 | Well-construction methods | 52 | 53 | 57 | 58 |
| 32 | Well logs | 54 | 55 | 59 | 60 |
| 33 | Water-well design | 56 | 57 | 61 | 62 |
| 34 | Well-acceptance tests and well efficiency | 58 | 59 | 63 | 64 |
| 35 | Specific capacity and transmissivity | 60 | 61 | 65 | 66 |
| 36 | Well-field design | 62 | 63 | 67 | 68 |
| 37 | Quality of ground water | 64 | 65 | 69 | 70 |
| 38 | Pollution of ground water | 66 | 67 | 71 | 72 |
| 39 | Saltwater encroachment | 68 | 69 | 73 | 74 |
| 40 | Temperature of ground water | 70 | 71 | 75 | 76 |
| 41 | Measurements of water levels and pumping rates | 72 | 73 | 77 | 78 |
| 42 | Protection of supply wells | 74 | 75 | 79 | 80 |
| 43 | Supply-well problems-Decline in yield | 76 | 77 | 81 | 82 |
| 44 | Supply-well problems-Changes in water quality | 78 | 79 | 83 | 84 |
| 45 | Well records and files | 80 | 80 | 85 | 85 |
| 46 | References | 81 | 82 | 86 | 87 |
| 47 | Numbers, equations, and conversions | 83 | 84 | 88 | 89 |
| 48 | Definitions of terms | 85 | 85 | 90 | 90 |
| 49 | Relation of units of hydraulic conductivity, transmissivity, recharge rates, and flow rates | 86 | 86 | 91 | 91 |

## ملاحظات
· قسم واحد رقمه مش مقروء في طبقة النص (Specific yield and specific retention) — `—` ومش مخمّن.
· الخريطة بتغطي لص٨٦ = PDF ٩١ = آخر صفحة في الملف.
· صفر تعارض بين الفهرس والصفحات.

**صفوف INVALID:** 0
