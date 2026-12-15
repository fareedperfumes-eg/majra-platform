/**
 * حاسبة الفاتورة والتسريب — دوال نقية، بلا React وبلا DOM.
 *
 * كل ثابت في الملف ده له مصدر مكتوب على الصفحة (src/app/bill/page.tsx):
 *  - الشرائح: الشركة القابضة لمياه الشرب والصرف الصحي، جدول الاستهلاك المنزلي ٢٠٢٦.
 *  - 86400 و1000 و30: ثوابت تحويل معلنة، ومستخدمة في ح٢٥ على المنصة نفسها.
 *  - نسبة التصريف مع الضغط (الجذر التربيعي): ح٢٥.
 *  - دقة العداد نسبة من المدى الكامل: ح٢٣.
 */

export const LITERS_PER_CUBIC_METRE = 1000;
export const SECONDS_PER_DAY = 86400;
export const DAYS_PER_MONTH = 30;
export const DAYS_PER_YEAR = 365;

export type FieldErrorCode = "not-finite" | "not-positive" | "not-non-negative" | "out-of-range";

export interface FieldError {
  field: string;
  code: FieldErrorCode;
  message: string;
}

export type CalcResult<T> = { ok: true; data: T } | { ok: false; errors: FieldError[] };

type Rule = "positive" | "non-negative";

function check(value: number, field: string, label: string, rule: Rule, errors: FieldError[]): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    errors.push({ field, code: "not-finite", message: `${label}: اكتب رقمًا صحيحًا.` });
    return;
  }
  if (rule === "positive" && value <= 0) {
    errors.push({ field, code: "not-positive", message: `${label} لازم يكون أكبر من صفر.` });
  }
  if (rule === "non-negative" && value < 0) {
    errors.push({ field, code: "not-non-negative", message: `${label} ما ينفعش يكون سالب.` });
  }
}

/* ------------------------------------------------------------------ */
/* ١) شرائح الاستهلاك المنزلي                                            */
/* ------------------------------------------------------------------ */

export interface WaterTier {
  /** آخر متر في الشريحة؛ null يعني مفتوحة. */
  upTo: number | null;
  /** جنيه للمتر المكعب. */
  price: number;
}

/**
 * جدول الاستهلاك المنزلي المنشور (٢٠٢٦): 0–10 · 11–20 · 21–30 · أكثر من 30.
 * المصدر على الصفحة، والأرقام هنا هي نفسها اللي في الجدول المنشور.
 */
export const RESIDENTIAL_TIERS: readonly WaterTier[] = [
  { upTo: 10, price: 2 },
  { upTo: 20, price: 3 },
  { upTo: 30, price: 4 },
  { upTo: null, price: 4.5 },
];

export interface BillSlice {
  /** أول متر في الشريحة (يبدأ من 1 للعرض). */
  from: number;
  to: number | null;
  /** كام متر وقع في الشريحة دي. */
  cubicMetres: number;
  price: number;
  cost: number;
}

export interface Bill {
  slices: BillSlice[];
  /** قيمة استهلاك المياه بالجنيه، قبل الصرف والرسوم والضريبة. */
  total: number;
  /** سعر المتر الزيادة (الشريحة اللي واقف عليها الاستهلاك). */
  marginalPrice: number;
  /** رقم الشريحة اللي واقف عليها الاستهلاك، يبدأ من 1. */
  tierNumber: number;
}

/** الفاتورة تصاعدية: كل شريحة بتحاسب أمتارها بس، مش الاستهلاك كله بسعر واحد. */
export function waterBill(cubicMetres: number): CalcResult<Bill> {
  const errors: FieldError[] = [];
  check(cubicMetres, "cubicMetres", "الاستهلاك", "non-negative", errors);
  if (errors.length) return { ok: false, errors };

  if (cubicMetres === 0) {
    return {
      ok: true,
      data: { slices: [], total: 0, marginalPrice: RESIDENTIAL_TIERS[0].price, tierNumber: 1 },
    };
  }

  const slices: BillSlice[] = [];
  let remaining = cubicMetres;
  let cursor = 0;
  let tierNumber = 1;
  let marginalPrice = RESIDENTIAL_TIERS[0].price;

  RESIDENTIAL_TIERS.forEach((tier, index) => {
    const width = tier.upTo === null ? remaining : tier.upTo - cursor;
    const taken = Math.min(remaining, Math.max(width, 0));
    if (taken > 0) {
      slices.push({
        from: cursor + 1,
        to: tier.upTo,
        cubicMetres: taken,
        price: tier.price,
        cost: taken * tier.price,
      });
      tierNumber = index + 1;
      marginalPrice = tier.price;
      remaining -= taken;
    }
    cursor = tier.upTo === null ? cursor + taken : tier.upTo;
  });

  const total = slices.reduce((sum, slice) => sum + slice.cost, 0);
  return { ok: true, data: { slices, total, marginalPrice, tierNumber } };
}

/* ------------------------------------------------------------------ */
/* ٢) العداد → الاستهلاك                                                 */
/* ------------------------------------------------------------------ */

export interface Consumption {
  cubicMetres: number;
  litresPerDay: number;
  /** متوسط الاستهلاك اليومي للمتر المكعب. */
  cubicMetresPerDay: number;
}

/** الاستهلاك = فرق القرايتين. القراية على العداد بالمتر المكعب. */
export function consumptionFromReadings(
  previousReading: number,
  currentReading: number,
  days: number = DAYS_PER_MONTH,
): CalcResult<Consumption> {
  const errors: FieldError[] = [];
  check(previousReading, "previousReading", "قراية الشهر اللي فات", "non-negative", errors);
  check(currentReading, "currentReading", "قراية الشهر ده", "non-negative", errors);
  check(days, "days", "عدد الأيام", "positive", errors);
  if (errors.length) return { ok: false, errors };

  const cubicMetres = currentReading - previousReading;
  if (cubicMetres < 0) {
    return {
      ok: false,
      errors: [
        {
          field: "currentReading",
          code: "out-of-range",
          message: "قراية الشهر ده أقل من اللي فات. يا إما الأرقام مقلوبة، يا إما العداد لفّ لصفر بعد 9999.",
        },
      ],
    };
  }

  const cubicMetresPerDay = cubicMetres / days;
  return {
    ok: true,
    data: {
      cubicMetres,
      cubicMetresPerDay,
      litresPerDay: (cubicMetres * LITERS_PER_CUBIC_METRE) / days,
    },
  };
}

/* ------------------------------------------------------------------ */
/* ٣) التسريب                                                            */
/* ------------------------------------------------------------------ */

export interface LeakVolumes {
  litresPerDay: number;
  cubicMetresPerMonth: number;
  cubicMetresPerYear: number;
}

/** السرعة باللتر في الثانية من قياس بالكوب: الحجم (مل) ÷ 1000 ÷ الزمن (ث). */
export function leakRateFromVolume(volumeMl: number, seconds: number): CalcResult<{ litresPerSecond: number }> {
  const errors: FieldError[] = [];
  check(volumeMl, "volumeMl", "الحجم", "positive", errors);
  check(seconds, "seconds", "الزمن", "positive", errors);
  if (errors.length) return { ok: false, errors };
  return { ok: true, data: { litresPerSecond: volumeMl / LITERS_PER_CUBIC_METRE / seconds } };
}

/** التحويل لليوم والشهر والسنة: ثانية × 86400، والمتر المكعب 1000 لتر. */
export function leakVolumes(
  litresPerSecond: number,
  days: number = DAYS_PER_MONTH,
): CalcResult<LeakVolumes> {
  const errors: FieldError[] = [];
  check(litresPerSecond, "litresPerSecond", "سرعة التسريب", "non-negative", errors);
  check(days, "days", "عدد الأيام", "positive", errors);
  if (errors.length) return { ok: false, errors };

  const litresPerDay = litresPerSecond * SECONDS_PER_DAY;
  return {
    ok: true,
    data: {
      litresPerDay,
      cubicMetresPerMonth: (litresPerDay * days) / LITERS_PER_CUBIC_METRE,
      cubicMetresPerYear: (litresPerDay * DAYS_PER_YEAR) / LITERS_PER_CUBIC_METRE,
    },
  };
}

/**
 * التسريب بيتغير مع الضغط بالجذر التربيعي (ح٢٥): Q₂ = Q₁ × √(P₂/P₁).
 * مثال الحلقة: 0.3 لتر/ث عند 4 بار، والضغط نزل لـ3.2 بار ← 0.268 لتر/ث.
 */
export function leakAtPressure(
  litresPerSecond: number,
  fromBar: number,
  toBar: number,
): CalcResult<{ litresPerSecond: number; ratio: number }> {
  const errors: FieldError[] = [];
  check(litresPerSecond, "litresPerSecond", "سرعة التسريب", "non-negative", errors);
  check(fromBar, "fromBar", "الضغط الأول", "positive", errors);
  check(toBar, "toBar", "الضغط التاني", "non-negative", errors);
  if (errors.length) return { ok: false, errors };
  const ratio = Math.sqrt(toBar / fromBar);
  return { ok: true, data: { litresPerSecond: litresPerSecond * ratio, ratio } };
}

/* ------------------------------------------------------------------ */
/* ٤) دقة العداد                                                        */
/* ------------------------------------------------------------------ */

export interface MeterError {
  /** الخطأ المسموح بنفس وحدة القراية. */
  absolute: number;
  /** الخطأ كنسبة من القراية نفسها. */
  percentOfReading: number;
}

/**
 * دقة العداد نسبة من المدى الكامل، مش من قرايتك (ح٢٣).
 * عداد مداه 80 لتر/ث ودقته 1.5% ← الخطأ 1.2 لتر/ث؛ ولو بتسحب 8 لتر/ث يبقى 15% من قرايتك.
 */
export function meterError(
  accuracyPercent: number,
  fullScale: number,
  reading: number,
): CalcResult<MeterError> {
  const errors: FieldError[] = [];
  check(accuracyPercent, "accuracyPercent", "دقة العداد", "non-negative", errors);
  check(fullScale, "fullScale", "المدى الكامل", "positive", errors);
  check(reading, "reading", "القراية", "positive", errors);
  if (errors.length) return { ok: false, errors };

  const absolute = (accuracyPercent / 100) * fullScale;
  return { ok: true, data: { absolute, percentOfReading: (absolute / reading) * 100 } };
}
