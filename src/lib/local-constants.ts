/**
 * ثوابت الوضع المحلي — بلا "use client" عشان صفحات السيرفر تقدر تقراها.
 * أي رقم هنا بيتعرض في نص صفحة (زي /account و/status) لازم يبقى في ملف مش client،
 * وإلا React بيحطّ رسالة خطأ مكان الرقم في الصفحة المبنية.
 */
export const ITER = 120000;
export const BACKUP_REMINDER_DAYS = 7;

/** كل كام مللي ثانية المشغّل بيحفظ موضع التشغيل. بيتعرض في /status كرقم ثواني. */
export const SAVE_EVERY_MS = 3000;
