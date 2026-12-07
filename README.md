# مَجْرَى — المرحلة الأولى

منصة هندسة عربية. المرحلة دي بتحط الأساس الشغال: هوية، توكنز، نموذج محتوى، درس نموذجي، حاسبات مختبَرة، وتصدير ثابت.

## التشغيل

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # 29 اختبار وحدة (حاسبات + سلامة المحتوى)
npm run build      # يبني ويصدّر مجلد out/
npm start          # يخدم out/ محليًا على 4173
```

`npm run build` بيولّد `src/styles/tokens.css` من `src/design/tokens.json` الأول (سكربت `prebuild`)، بعدين بيبني Next بـ`output: "export"`.

## الهيكل

```
prisma/schema.prisma          نموذج المحتوى الكامل (16 جدول)
public/fonts/                 Cairo + Tajawal (woff2 محلي، بلا CDN وقت التشغيل)
scripts/gen-tokens.mjs        يولّد CSS variables من tokens.json
scripts/fetch-fonts.mjs       ينزّل ملفات الخطوط مرة واحدة
src/app/                      App Router: /, /lessons, /lessons/[slug], /calculators, /library
src/components/3d/            مقطع القناة ثلاثي الأبعاد (CSS 3D)
src/components/calculators/   مانينج · فرويد · الهدارات
src/components/lesson/        التبويبات، المشاهدة، الاختبار، سجل الادعاءات
src/components/mindmaps/      خريطة الدرس (SVG)
src/components/home/          بطاقات المسارات، التقدّم، خط الإنتاج
src/data/                     tracks · lessons · sources · nav · mindmap
src/design/tokens.json        المصدر الوحيد للألوان والخطوط والأنصاف
src/lib/calculators.ts        دوال حسابية نقية (بلا React)
src/lib/types.ts              حالات المحتوى والأنواع
tests/                        اختبارات الوحدة
```

## التوكنز

`src/design/tokens.json` هو المصدر الوحيد. السكربت بيطلّع لكل لون نسختين: hex للـCSS والـSVG، و`R G B` للـTailwind عشان معدّلات الشفافية (`bg-accent/15`) تشتغل. تغيير لون واحد في الملف بيوصل لكل الموقع، الوضعين.

اللوحة: كحلي `#0B1F33` · أزرق `#145B8C` · فيروزي `#17B8B3` · ذهبي `#D6A84F` · أكوا `#A7E7E1` · ضبابي `#F1F6F8` · فحمي `#263746` · برتقالي `#EF6C00` للتحذير والخطأ فقط. مفيش بنفسجي ولا أخضر في أي مكوّن.

## نموذج المحتوى

كل سطر معلومة في الدرس بيعدّي على أربع حالات: `DRAFT` → `NEEDS_VERIFICATION` → `VERIFIED` → `PUBLISHED`.
كل ادعاء (`claims`) مربوط إجباريًا بمصدر (`sources.srcId` بصيغة `SRC-0001`) وبموضع في المصدر.
الحالات والمصادر في الموقع بتعرض الحقيقة زي ما هي: المصدر اللي ما اتقرأش مكتوب عليه «غير متاح».

## التصدير والنشر

`out/` مجلد صفحات ثابتة كامل، ينفع على GitHub Pages أو أي استضافة ملفات.
لو الموقع هينشر تحت مسار فرعي (مشروع Pages)، المسار الصح هو `/majra-platform`:

```bash
NEXT_PUBLIC_BASE_PATH=/majra-platform npm run build
```

`basePath` بيتطبّق على الروابط والأصول. الريبو ده مستقل تمامًا، ومش بيلمس أي ريبو تاني.

**القاعدة الإلزامية لأي نشر:** كل بناء لازم `NEXT_PUBLIC_BASE_PATH=/majra-platform`، وممنوع `SKIP_BUILD=1` على شجرة مبنية من غير الـbasePath. `npm run deploy` هو الطريق الوحيد المعتمد.

**ممنوع `SKIP_BUILD` على هذا المستودع.** النشر لازم يبني بـ`basePath=/majra-platform` (`npm run deploy` بيحطه لوحده). لو بنيت بـ`npm run build` من غير `NEXT_PUBLIC_BASE_PATH` وبعدين نشرت بـ`SKIP_BUILD=1`، الصفحات بتطلع بروابط من الجذر (`/legacy/...` بدل `/majra-platform/legacy/...`) وGitHub Pages بيرجّع ٤٠٤ جوه الإطارات — الموقع يبان منشور وهو مكسور. حصلت مرة، واتمسكت بفحص المتصفح مش بفحص الـHTTP.

## الاختبارات

`tests/calculators.test.ts` — قيم مرجعية محسوبة باليد لكل معادلة (مانينج، المقطع شبه المنحرف، فرويد، الهدار المستطيل والمثلث، العمق الحرج)، وحالات إدخال غلط.
`tests/content.test.ts` — سلامة الفهرس: كل مسار له درس، كل ادعاء له مصدر موجود، أرقام المثال المحلول في الدرس لازم تساوي مخرجات الحاسبة نفسها.
