# MAWRID: سحب الملفات من الاستضافة (١٦ ديسمبر ٢٠٢٦)

## القرار
اتسحبت ٨ ملفات PDF من الاستضافة العامة (`public/files/`) ونُقلت إلى `archive/maqrid-unverified/` (نقل، مش حذف).

## السبب
الملفات كانت بتتنزّل من الموقع، ومفيش لها أي صف في حاكم الترخيص (`docs/license-governor-464.csv`)، وكتالوج المكتبة بيسجّلها «غير مؤكد» بلا سطر حقوق.
الاستشهاد بمرجع حر. توزيع ملف مجهول الحقوق مش حر.

## الملفات المنقولة
- MAWRID_Vol1_Ports_Final.pdf
- MAWRID_Vol2_Coastal_Final.pdf
- MAWRID_Vol3_Channels_Geotech_Fixed.pdf
- MAWRID_Vol4_Breakwaters_Final.pdf
- MAWRID_Vol5_Berths_Terminals_Fixed.pdf
- MAWRID_Vol6_Dredging_Construction_Final.pdf
- MAWRID_Vol7_Ops_Econ_Smart_Fixed.pdf
- MAWRID_Vol8_Cases_Toolkit_Fixed.pdf

## المواضع اللي كانت بتشاور عليهم
١٧ موضع: ٨ في `src/data/readers.ts` (`pdf`) · ٨ في `src/data/volumes.ts` (`file`) · ١ في `src/data/sources.ts` (مسار `public/files`).
اتحوّلت لاستشهاد نصي بلا لينك تحميل.

## العودة
ترجع للاستضافة لما يتسجّل لكل ملف صف حقوق في الحاكم بصنف مسموح للنشر.
