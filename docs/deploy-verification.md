# التحقق من المنشور

«حي» بيتقاس على **الرابط اللي الصفحة بتطلبه فعلًا**، مش على رابط بنبنيه بإيدينا.

## البوابة

```
npm run check:deployed
```

`scripts/check-deployed-assets.mjs` بيحمّل صفحات الموقع الحي، بياخد كل رابط `_next` **زي ما هو مكتوب** في الـHTML (`href`/`src`)، وبيضربه. أي واحد مش ٢٠٠ = FAIL. وبيبلّغ كمان لو فيه أي رابط `_next` **بلا بادئة** (`/_next/...` بدل `/majra-platform/_next/...`).

الافتراضي: `https://fareedperfumes-eg.github.io/majra-platform` على الصفحات `/` · `/series/gw-s1-e4/` · `/curriculum/` · `/series/gw-s1-e1/`. تتغيّر بـ`DEPLOY_BASE` و`DEPLOY_PAGES`.

## ليه دي موجودة

٨ ديسمبر ٢٠٢٦: الموقع اتنشر ببناء من غير `NEXT_PUBLIC_BASE_PATH=/majra-platform`، فـ`basePath` و`assetPrefix` في `next.config.mjs` فضلوا فاضيين، وكل روابط `_next` (CSS وJS) اترسمت بلا بادئة ورجعت ٤٠٤. النتيجة: الصفحة كانت HTML عريان بلا تنسيق وبلا أي تفاعل (مفيش hydration)، وكل الفحوص في الشجرة كانت خضرا لأنها بتقرا `out/` مش اللي الويب بيرجّعه.

## قاعدة البناء

`next build` **لازم** يتشغّل بـ`NEXT_PUBLIC_BASE_PATH=/majra-platform`. `gen-tokens` بيصرخ لو المتغير فاضي، بس ده للخطوط بس — روابط `_next` بتتكتب من نفس المتغير في `next.config.mjs`، ومحدش بيسأله. البوابة دي بتسأل.

## توقيت

GitHub Pages بياخد من ٣٠ ثانية لـ١٠ دقايق بعد الدفع. البوابة بتتقاس **بعد** ما الصفحة الحية تبقى بترجّع الـHTML الجديد — مش بعد الدفع مباشرة.
