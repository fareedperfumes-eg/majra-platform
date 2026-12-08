import { describe, it, expect } from "vitest";
import { hasNumericRange } from "../scripts/lib/dash-rule.mjs";

describe("قاعدة الشرطة بين رقمين", () => {
  it("اسم موضع إنجليزي مش مدى", () => {
    expect(hasNumericRange("Figure 6-49 بيوضح العلاقة بين العمق والسرعة")).toBe(false);
    expect(hasNumericRange("الجدول Table 4-2")).toBe(false);
    expect(hasNumericRange("Section 3-4")).toBe(false);
    expect(hasNumericRange("Eq. 5-1")).toBe(false);
  });
  it("ترقيم مركّب بنقطة مش مدى", () => {
    expect(hasNumericRange("الموضع 634-4.2")).toBe(false);
    expect(hasNumericRange("الصفحة 5-5.14")).toBe(false);
  });
  it("المدى الحقيقي مدى", () => {
    expect(hasNumericRange("سرعة التصميم 150-200 mm")).toBe(true);
    expect(hasNumericRange("من ٥ إلى ٣٦٪")).toBe(false);
  });
});
