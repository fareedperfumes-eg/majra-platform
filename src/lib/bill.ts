/**
 * حاسبة الفاتورة والتسريب — دوال نقية، بلا React وبلا DOM.
 *
 * الملف بيحسب حاجتين بيقين: الاستهلاك من قرايتين، والتسريب من قياس بالكوب.
 * أما الفلوس: مفيش سعر ميه مزروع في الكود. السعر بييجي من المستخدم (سعر المتر
 * من فاتورته)، والقيمة بتتحسب على سعره. نقاط الحاسبة الرسمية تحت مرجع مش معادلة.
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
/* ١) قرايتين → استهلاك                                                  */
/* ------------------------------------------------------------------ */

export interface Consumption {
  cubicMetres: number;
  litresPerDay: number;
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
          message: "قراية الشهر ده أقل من اللي فات. يا إما الأرقام مقلوبة، يا إما العداد لفّ لصفر بعد آخر رقم.",
        },
      ],
    };
  }

  return {
    ok: true,
    data: {
      cubicMetres,
      cubicMetresPerDay: cubicMetres / days,
      litresPerDay: (cubicMetres * LITERS_PER_CUBIC_METRE) / days,
    },
  };
}

/* ------------------------------------------------------------------ */
/* ٢) التسريب                                                            */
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
/* ٣) دقة العداد                                                        */
/* ------------------------------------------------------------------ */

export interface MeterError {
  absolute: number;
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

/* ------------------------------------------------------------------ */
/* ٤) الفلوس — بسعر المستخدم                                             */
/* ------------------------------------------------------------------ */

/** قيمة المياه = الاستهلاك × سعر المتر اللي المستخدم دخّله. مفيش سعر افتراضي. */
export function waterValue(
  cubicMetres: number,
  pricePerCubicMetre: number,
): CalcResult<{ cost: number }> {
  const errors: FieldError[] = [];
  check(cubicMetres, "cubicMetres", "الاستهلاك", "non-negative", errors);
  check(pricePerCubicMetre, "pricePerCubicMetre", "سعر المتر", "non-negative", errors);
  if (errors.length) return { ok: false, errors };
  return { ok: true, data: { cost: cubicMetres * pricePerCubicMetre } };
}

/**
 * فلوس التسريب على سعر المستخدم.
 * الشهر محسوب ٣٠ يوم والسنة ٣٦٥، فالتكلفة السنوية بتتحسب على الحجم السنوي نفسه
 * (مش الشهر × ١٢) — وإلا الرقمين بيتناقضوا.
 */
export function leakCost(
  volumes: LeakVolumes,
  pricePerCubicMetre: number,
): CalcResult<{ monthly: number; annual: number }> {
  const errors: FieldError[] = [];
  check(pricePerCubicMetre, "pricePerCubicMetre", "سعر المتر", "non-negative", errors);
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    data: {
      monthly: volumes.cubicMetresPerMonth * pricePerCubicMetre,
      annual: volumes.cubicMetresPerYear * pricePerCubicMetre,
    },
  };
}

/* ------------------------------------------------------------------ */
/* ٥) مرجع: نقاط مقاسة من حاسبة الشركة القابضة الرسمية                   */
/* ------------------------------------------------------------------ */

/**
 * نقاط اتقرأت من الحاسبة الرسمية للشركة القابضة (dsp.hcww.com.eg/calcBill)
 * بتاريخ ١٥ ديسمبر ٢٠٢٦، نسخة 1.2.8، بنفس المدخلات لكل نقطة:
 * منزلي - سكني · قطر العداد 0.5 بوصة · وحدة واحدة · مخدوم بالصرف الصحي.
 *
 * دي نقاط مقاسة، مش معادلة: الصفحة بتعرضها كمرجع، ومش بتستنبط منها سعر متر
 * ولا بتستخدمها في حساب المستخدم. الغرض إن القارئ يشوف فين استهلاكه بالنسبة
 * لأرقام الحاسبة الرسمية، ويعرف إن قيمة المياه لوحدها مش الفاتورة.
 */
export interface OfficialPoint {
  cubicMetres: number;
  water: number;
  /** إجمالي الفاتورة وقت القراءة، لو اتسجل. */
  total: number | null;
}

export const OFFICIAL_POINTS: readonly OfficialPoint[] = [
  { cubicMetres: 10, water: 20, total: null },
  { cubicMetres: 20, water: 54.75, total: null },
  { cubicMetres: 25, water: 78.5, total: 155.5 },
  { cubicMetres: 30, water: 102.25, total: null },
  { cubicMetres: 35, water: 175, total: 332.5 },
  { cubicMetres: 40, water: 200, total: 377.5 },
];

/** تفصيل فاتورة ٣٥ متر مكعب كما عرضته الحاسبة الرسمية. */
export const OFFICIAL_35_BREAKDOWN: readonly { label: string; amount: number }[] = [
  { label: "مياه", amount: 175 },
  { label: "تنظيمي", amount: 0.35 },
  { label: "صرف صحي", amount: 140 },
  { label: "مقابل استدامة خدمة", amount: 15 },
  { label: "الضريبة", amount: 2.1 },
  { label: "فرق تقريب", amount: 0.05 },
];
