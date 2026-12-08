// تعريفات النوع لـ dash-rule.mjs — tsconfig عندها allowJs=false، فاستيراد .mjs
// من اختبار TypeScript محتاج ملف تعريف بالامتداد .d.mts وإلا tsc بيفشل وبيقفل سلسلة prebuild.
export declare function stripCompoundRefs(s: string): string;
export declare function hasNumericRange(s: string): boolean;
