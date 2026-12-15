import { describe, expect, it } from "vitest";
import {
  OFFICIAL_35_BREAKDOWN,
  OFFICIAL_POINTS,
  consumptionFromReadings,
  leakAtPressure,
  leakCost,
  leakRateFromVolume,
  leakVolumes,
  meterError,
  waterValue,
} from "@/lib/bill";

/**
 * القيم المرجعية محسوبة بالإيد، والحساب مكتوب جنب كل حالة.
 * الأرقام المعلَّمة «ح٢٥» و«ح٢٣» هي أرقام الحلقتين على المنصة — الدوال دي لازم
 * تطلعها بنفسها، وإلا يبقى الصفحة بتحسب حاجة والحلقة بتقول حاجة.
 * نقاط OFFICIAL_POINTS اتقرأت من حاسبة الشركة القابضة الرسمية (١٥ ديسمبر ٢٠٢٦).
 */
describe("من القراية للاستهلاك", () => {
  it("120.5 ← 138.2 = 17.7 م³، و590 لتر في اليوم على 30 يوم", () => {
    const r = consumptionFromReadings(120.5, 138.2, 30);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.cubicMetres).toBeCloseTo(17.7, 9);
    expect(r.data.cubicMetresPerDay).toBeCloseTo(0.59, 9);
    expect(r.data.litresPerDay).toBeCloseTo(590, 9);
  });

  it("قراية أقل من اللي فات مرفوضة برسالة مش رقم سالب", () => {
    const r = consumptionFromReadings(200, 190, 30);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors[0].code).toBe("out-of-range");
  });
});

describe("التسريب", () => {
  it("200 مل في 60 ثانية = 0.00333 لتر/ث ← 288 لتر/يوم ← 8.64 م³/شهر ← 105.12 م³/سنة", () => {
    const rate = leakRateFromVolume(200, 60);
    expect(rate.ok).toBe(true);
    if (!rate.ok) return;
    expect(rate.data.litresPerSecond).toBeCloseTo(200 / 1000 / 60, 12);

    const volumes = leakVolumes(rate.data.litresPerSecond);
    expect(volumes.ok).toBe(true);
    if (!volumes.ok) return;
    expect(volumes.data.litresPerDay).toBeCloseTo(288, 9);
    expect(volumes.data.cubicMetresPerMonth).toBeCloseTo(8.64, 9);
    expect(volumes.data.cubicMetresPerYear).toBeCloseTo(105.12, 9);
  });

  it("ح٢٥: 0.268 لتر/ث = 694.656 م³ في الشهر (الحلقة بتقول 695)", () => {
    const volumes = leakVolumes(0.268, 30);
    expect(volumes.ok).toBe(true);
    if (!volumes.ok) return;
    // 0.268 × 86400 × 30 ÷ 1000 = 694.656
    expect(volumes.data.cubicMetresPerMonth).toBeCloseTo(694.656, 9);
    expect(Math.round(volumes.data.cubicMetresPerMonth)).toBe(695);
  });

  it("0.3 لتر/ث لوحده = 777.6 م³ في الشهر", () => {
    const volumes = leakVolumes(0.3, 30);
    expect(volumes.ok).toBe(true);
    if (!volumes.ok) return;
    expect(volumes.data.cubicMetresPerMonth).toBeCloseTo(777.6, 9);
  });

  it("ح٢٥: الضغط من 4 لـ3.2 بار يرجّع 0.3 لتر/ث لـ0.268", () => {
    const r = leakAtPressure(0.3, 4, 3.2);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // 0.3 × √(3.2/4) = 0.3 × 0.894427 = 0.268328
    expect(r.data.litresPerSecond).toBeCloseTo(0.2683281, 6);
    expect(r.data.litresPerSecond.toFixed(3)).toBe("0.268");
  });

  it("الزمن صفر مرفوض — القسمة عليه مش رقم", () => {
    const r = leakRateFromVolume(200, 0);
    expect(r.ok).toBe(false);
  });
});

describe("دقة العداد", () => {
  it("ح٢٣: دقة 1.5% ومدى 80 ← خطأ 1.2، ولو القراية 8 يبقى 15% منها", () => {
    const r = meterError(1.5, 80, 8);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.absolute).toBeCloseTo(1.2, 9);
    expect(r.data.percentOfReading).toBeCloseTo(15, 9);
  });

  it("نفس العداد على قراية 4: الخطأ المطلق زي ما هو، ونسبته 30%", () => {
    const r = meterError(1.5, 80, 4);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.absolute).toBeCloseTo(1.2, 9);
    expect(r.data.percentOfReading).toBeCloseTo(30, 9);
  });
});

describe("الفلوس على سعر المستخدم", () => {
  it("17.7 م³ × 3.00 جنيه = 53.10", () => {
    const r = waterValue(17.7, 3);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.cost).toBeCloseTo(53.1, 9);
  });

  it("صفر استهلاك = صفر جنيه", () => {
    const r = waterValue(0, 5);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.cost).toBe(0);
  });

  it("سعر سالب مرفوض، واستهلاك سالب مرفوض", () => {
    expect(waterValue(10, -1).ok).toBe(false);
    expect(waterValue(-1, 2).ok).toBe(false);
  });

  it("مفيش سعر افتراضي: الدالة محتاجة سعر من برّه", () => {
    expect(waterValue.length).toBe(2);
  });
});

describe("نقاط الحاسبة الرسمية", () => {
  it("أول نقطة: 10 م³ ← 20 جنيه، يعني أول شريحة 2.00 جنيه للمتر", () => {
    const first = OFFICIAL_POINTS[0];
    expect(first.cubicMetres).toBe(10);
    expect(first.water).toBeCloseTo(10 * 2, 9);
  });

  it("النقاط بتزيد مع الاستهلاك — مفيش نقطة مقلوبة", () => {
    for (let i = 1; i < OFFICIAL_POINTS.length; i++) {
      expect(OFFICIAL_POINTS[i].cubicMetres).toBeGreaterThan(OFFICIAL_POINTS[i - 1].cubicMetres);
      expect(OFFICIAL_POINTS[i].water).toBeGreaterThan(OFFICIAL_POINTS[i - 1].water);
    }
  });

  it("تفصيل 35 م³ يجمع 332.50 — نفس إجمالي الحاسبة الرسمية", () => {
    const sum = OFFICIAL_35_BREAKDOWN.reduce((total, line) => total + line.amount, 0);
    expect(sum).toBeCloseTo(332.5, 9);
  });

  it("المياه لوحدها أقل من نص الإجمالي في مثال 35 م³", () => {
    const water = OFFICIAL_35_BREAKDOWN[0].amount;
    expect(water).toBeCloseTo(175, 9);
    expect(water / 332.5).toBeLessThan(0.6);
  });
});

describe("تكلفة التسريب", () => {
  it("السنة على الحجم السنوي (365 يوم)، مش الشهر × 12 (360 يوم)", () => {
    const volumes = leakVolumes(200 / 1000 / 60);
    expect(volumes.ok).toBe(true);
    if (!volumes.ok) return;
    const cost = leakCost(volumes.data, 3);
    expect(cost.ok).toBe(true);
    if (!cost.ok) return;
    // 8.64 م³/شهر × 3 = 25.92 · 105.12 م³/سنة × 3 = 315.36 (مش 25.92 × 12 = 311.04)
    expect(cost.data.monthly).toBeCloseTo(25.92, 9);
    expect(cost.data.annual).toBeCloseTo(315.36, 9);
    expect(Math.abs(cost.data.annual - cost.data.monthly * 12)).toBeGreaterThan(1);
  });

  it("سعر سالب مرفوض", () => {
    const volumes = leakVolumes(0.01);
    expect(volumes.ok).toBe(true);
    if (!volumes.ok) return;
    expect(leakCost(volumes.data, -1).ok).toBe(false);
  });
});
