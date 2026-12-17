# handoff

## النشر — مسار واحد بس

- **`scripts/deploy.mjs` هو المسار الوحيد للنشر.** `npm run deploy` أو `SKIP_BUILD=1 node scripts/deploy.mjs` لو `out/` جاهزة.
- **أي دفعة نشر لازم تتأكد إن `.deploy/.git` موجود قبل أي git command.** السكربت بيحفظه؛ أي `rsync --delete out/ .deploy/` بيمسحه، وبعدها أوامر git بتشتغل في مستودع المصدر وبتدفع شجرة المصدر لـ`gh-pages`.
- الوصفة القديمة (`rsync --delete` + orphan يدوي) **اتشالت** — حصلت مرة في ١٧ ديسمبر ٢٠٢٦ ووقفت الموقع ~٤٠ ثانية.
