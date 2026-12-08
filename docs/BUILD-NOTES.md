# قواعد بناء الموقع (خطوات لا تُنسى)

## `NEXT_PUBLIC_BASE_PATH`

الموقع منشور تحت بادئة `/majra-platform`. أي أمر بناء أو توليد لازم ياخد البادئة دي، وإلا المخرجات بتتكتب على الجذر:

```bash
NEXT_PUBLIC_BASE_PATH=/majra-platform npx next build
NEXT_PUBLIC_BASE_PATH=/majra-platform node scripts/gen-seo.mjs
NEXT_PUBLIC_BASE_PATH=/majra-platform node scripts/check-sitemap.mjs
```

لو `gen-seo.mjs` اتشغّل من غير المتغير، `public/sitemap.xml` و`public/robots.txt` بيتكتبوا بـ`https://fareedperfumes-eg.github.io/...` من غير `/majra-platform`، و`check-sitemap.mjs` بيرجع 3 أخطاء:

- كل صفحة مبنية مطلوبة موجودة في الـsitemap → ناقص كل الصفحات
- كل URL في الـsitemap له ملف → مكسور كل الروابط
- robots.txt بيشاور على … → العنوان غلط

الحل: أعد تشغيل `gen-seo.mjs` بالمتغير، وبعدها `check-sitemap.mjs` بالمتغير نفسه.

## ترتيب البناء لسلسلة فيها حلقات جديدة

```bash
python3 <authoring>/cropmap.py      # قبل build-series، وإلا بيرجع 1 على صفوف crop_map الناقصة
node scripts/build-series.mjs
node scripts/build-coverage.mjs
node scripts/check-series.mjs
NEXT_PUBLIC_BASE_PATH=/majra-platform npx next build
NEXT_PUBLIC_BASE_PATH=/majra-platform node scripts/gen-seo.mjs
NEXT_PUBLIC_BASE_PATH=/majra-platform node scripts/check-sitemap.mjs
node scripts/check-links.mjs
```

## فخ: `tsc --noEmit` أول خطوة في `prebuild`

`prebuild` بيبدأ بـ`tsc --noEmit` **قبل** ما `build-series` يولّد `src/data/series.ts`. يعني لو المولّد اتصلّح
(نوع جديد زي `source_unheld` أو `image` أو `page` نصي) والملف المولَّد على القرص لسه من المولّد القديم،
`tsc` بيفشل، و**كل التوليد اللي بعده بيتخطّى بصمت** — فتطلع أرقام قديمة من غير ما حد ياخد باله.

**القاعدة العملية:** بعد أي تعديل في `scripts/build-series.mjs`، شغّل `node scripts/build-series.mjs`
قبل `npm run prebuild`. **ترتيب `prebuild` نفسه مقصود إنه يتغيّر بعد ما المنصة تقفل، مش أثناء النشر.**
