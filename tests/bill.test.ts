import { describe, expect, it } from "vitest";
import {
  consumptionFromReadings,
  leakAtPressure,
  leakRateFromVolume,
  leakVolumes,
  meterError,
  waterBill,
} from "@/lib/bill";

/**
 * القيم المرجعية محسوبة بالإيد، والحساب مكتوب جنب كل حالة.
 * الأرقام المعلَّمة «ح٢٥» و«ح٢٣» هي أرقام الحلقتين على المنصة — الدوال دي لازم
 * تطلعها بنفسها، وإلا يبقى الصفحة بتحسب حاجة والحلقة بتقول حاجة.
 */
describe("شرائح الفاتورة", () => {
  it("35 م³ = 112.5 جنيه (المثال المنشور: 20 + 30 + 40 + 22.5)", () => {
    const r = waterBill(35);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.total).toBeCloseTo(112.5, 9);
    expect(r.data.slices.map((s) => s.cubicMetres)).toEqual([10, 10, 10, 5]);
    expect(r.data.slices.map((s) => s.cost)).toEqual([20, 30, 40, 22.5]);
    expect(r.data.marginalPrice).toBe(4.5);
    expect(r.data.tierNumber).toBe(4);
  });

  it("10 م³ = 20 جنيه، وواقف في أول شريحة", () => {
    const r = waterBill(10);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.total).toBeCloseTo(20, 9);
    expect(r.data.marginalPrice).toBe(2);
    expect(r.data.tierNumber).toBe(1);
  });

  it("10.5 م³ = 20 + 0.5×3 = 21.5 — النص متر بسعر الشريحة التانية", () => {
    const r = waterBill(10.5);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.total).toBeCloseTo(21.5, 9);
    expect(r.data.marginalPrice).toBe(3);
    expect(r.data.tierNumber).toBe(2);
  });

  it("حدود الشرائح متصلة: 20 = 50 و30 = 90", () => {
    const twenty = waterBill(20);
    const thirty = waterBill(30);
    expect(twenty.ok && thirty.ok).toBe(true);
    if (!twenty.ok || !thirty.ok) return;
    expect(twenty.data.total).toBeCloseTo(50, 9);
    expect(thirty.data.total).toBeCloseTo(90, 9);
  });

  it("صفر استهلاك = صفر جنيه، ومفيش شرائح", () => {
    const r = waterBill(0);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.total).toBe(0);
    expect(r.data.slices).toHaveLength(0);
  });

  it("استهلاك سالب مرفوض", () => {
    const r = waterBill(-5);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors.map((e) => e.field)).toEqual(["cubicMetres"]);
  });
});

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

  it("نفس العداد على قراية 4 لتر/ث: الخطأ المطلق زي ما هو، ونسبته 30%", () => {
    const r = meterError(1.5, 80, 4);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.absolute).toBeCloseTo(1.2, 9);
    expect(r.data.percentOfReading).toBeCloseTo(30, 9);
  });
});
