# قرارات ترخيص معلّقة

الملف ده للأحالات اللي **مش قرارنا** — محتاجة قرار فريد، ومكتوبة عشان محدش يفتكر إن السكوت موقف.

| الكود | الوثيقة | البطاقات المنشورة | النص اللي اتقرا | الحالة |
|---|---|---|---|---|
| `41` | Groundwater — Freeze & Cherry (Prentice-Hall 1979)، جزء ١ و٢ | ١٨١ | «© 1979 by Prentice-Hall … All rights reserved. **No part of this book may be reproduced**…» | **معلّق** — فريد بيتقرر. الخيارات المطروحة عليه: استشهاد بدون محتوى · إزالة · إبقاء. **مفيش تغيير اتعمل على المحتوى المنشور.** |

## حالات اتقررت

- `174` (WMO-168 Vol II · ٣٥٠ بطاقة): النص بيسمح بمقتطفات قصيرة منسوبة («Short extracts … may be reproduced without authorization, provided that the complete source is clearly indicated»). **مطابق للي إحنا بنعمله — سايبينه.**
- `287` (Defra/EA · ٧٦) و`288` (DCLG · ٣١): Crown copyright بيسمح بالنسخ الدقيق مجانًا («may be reproduced free of charge … provided that it is reproduced accurately and not used misleadingly»). **سايبينهم.**
- `66` (USGS TWRI 5-A6 · بطاقتين): كان متعلّم «محمي» من نص تالِف (أرقام جداول إحصائية، وكلمة Copyright بتاعة كتاب مُستشهد بيه جوه الجدول). **اتصلّح إلى `public-domain (USGS)`** — الجهة فيدرالية، والملكية العامة بحكم القانون مش بحكم تصريح.

## تحذير على الأرقام المولَّدة

`docs/license-exposure.csv` **من تشغيل قديم** — `scripts/gen-license-exposure.mjs` بيقرا `docs/inventory-license-classes-2026-12-08.csv`، **والملف ده مش موجود في الشجرة**. يعني `npm run license:sync` هيفشل، وأي تصحيح في التصنيف (زي كود `66` → `public-domain (USGS)`) **مش بيوصل للـexposure تلقائيًا**. الأرقام في `license-exposure.csv` تُقرا مع ده في الاعتبار لحد ما الحاكم يتكوميت في `docs/` ببصمة مثبتة.

**القاعدة من بعد النهاردة: أي رقم مولَّد، لازم جنبه امتى اتولد ومن أنهي مدخلات. مش الرقم لوحده.**

## نص حقوق مش لغة

`check-license-governance` بند ٦: نص الحقوق لازم يعدّي إنه لغة (≥٥ كلمات ونسبة حروف ≥٥٠٪)، إلا «مفيش جملة» اللي معناها إعلان سكوت. السقف `docs/license-evidence-language-baseline.txt` = **صف واحد**:

- **`217`** — نصه عناوين جداول/فهرس («Chapter 10—PROPULSION BOILERS ECONOMIZER TUBES WATER WALL CIRCULATOR…»، نسبة الحروف 0.41)، **مش بيان حقوق**. مسجّل ومش متصلّح بالتخمين. أي صف جديد نصه مش لغة = FAIL.

**الفرق اللي البند ده بيحرسه: «مفيش جملة» = الوثيقة ساكتة (مشكلة في الوثيقة). «نص مش لغة» = الفاحص قرا أرقام وقال حقوق (مشكلة فينا).**
