# مصادر فيديو الحلقات

الصفحة بتعرض فيديو الحلقة من تلات مسارات، بالترتيب ده:

1. **ملف في الشجرة** — `public/media/series/<سلسلة>-e<رقم>.mp4` (بيتولّد منه `src/data/series-videos.ts` بـ`build-series-videos.mjs`). ده المسار المفضّل لأنه مش معتمد على حاجة برّه الريبو.
2. **مسار محلي قديم** — `ep.video = "assets/media/gw-s1-e1.mp4"` بيتخدم من `public/legacy/assets/media/`. مستخدم في `gw-s1` e1–e3.
3. **URL كامل على release** — `ep.video` بيبدأ بـ`https://`، والصفحة بتمرّره زي ما هو (`videoSrc` في `src/app/series/[episode]/page.tsx`).

## الاعتماد على الـrelease — لازم يبقى مكتوب

`gw-s1` e4–e13 (١٠ حلقات) فيديوها على:

- الريبو: `fareedperfumes-eg/rafid` (مش `majra-platform`)
- الـrelease: `videos-v1`
- الشكل: `https://github.com/fareedperfumes-eg/rafid/releases/download/videos-v1/<asset>.mp4`

**لو الـrelease ده اتمسح أو الـtag اتغيّر، الـ١٠ حلقات دي هتفضل من غير فيديو.** الصفحة هتقول «الفيديو مش متاح دلوقتي — الملف مش راجع من مصدره» بدل ما تسيب الإطار فاضي من غير تفسير (`VideoFrame` بيقرا `onError`).

## الفيديوهات مش دروس كاملة

المقاطع ٩:١٦، ٦٥–٨٣ ثانية لـ`ir-s1`، و١٤٥–٣٥١ ثانية لـ`gw-s1`. الحلقة في البيانات `minutes: 7` أو أكتر. يعني المربوط **مقدمة/مقطع**، مش الدرس الكامل — والنمط ده قايم من `ir-s1-e1` اللي مربوط بنفس الشكل.

## اللي لسه مش مربوط

- `ir-s1` e3–e16: أسماؤهم في `videos-v1` على `majra-platform`، ومحتاجين تحقق بالصورة قبل الربط.
- `ir-s1` e2: موجود كـ`majra-ir-s1-e2-C-7f2e408e.mp4` — مستني قرار (نسخة C).
- ٣٤ أصل بأسماء قديمة (`majra_epNN` · `majra_rN` · `mawrid_epNN` · `majra-08-0N` · منفردين): مرفوعين ومش مربوطين، ومش بالضرورة حلقات المنصة.
- `mawrid_gw_ep14` · `ep15`: مالهمش حلقة (`gw-s1` = ١٣).
