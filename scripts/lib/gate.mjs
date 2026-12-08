/**
 * حالة البوابة: OK · FAIL · NOT_MEASURED.
 *
 * FAIL = المحتوى غلط. NOT_MEASURED = الفاحص مش قادر يقيس: ملف مش موجود، عمود اتغيّر،
 * مدخل فاضي، أو الحاجة اللي بتتقاس لسه ما وصلتش.
 *
 * «مش لاقي» نتيجة عن الأداة، مش عن الوثيقة. البوابة اللي بتطلع FAIL لأن مدخلها ناقص
 * بتعلّم الناس تتخطى البوابة، واللي بتطلع OK لأنها مالقيتش حاجة بتخفي الشغل كله.
 * NOT_MEASURED لا ده ولا ده: بيطلع في تقرير البناء بالرقم والسبب، وبيسيب السلسلة تكمل
 * (exit 0) — بوابة بتوقف النشر لأن وثيقة مش عندنا بتتحوّل حيطة.
 *
 * الاستخدام:
 *   import { notMeasured } from "./lib/gate.mjs";
 *   if (!fs.existsSync(F)) notMeasured("check-x", "الملف F مش موجود — مفيش حاجة تتقاس");
 *   notMeasured("check-x", "12 بطاقة مش مقروءة", { count: 12, sample, exit: false });
 */
export function notMeasured(gate, reason, { count = 0, sample = [], exit = true } = {}) {
  console.log(`⚪ NOT_MEASURED · ${gate} · ${count} · ${reason}`);
  for (const s of sample.slice(0, 5)) console.log(`   ${s}`);
  if (exit) {
    console.log(`RESULT: NOT_MEASURED (${gate}: ${reason})`);
    process.exit(0);
  }
}
