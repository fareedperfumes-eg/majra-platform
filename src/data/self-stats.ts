import fs from "node:fs";
import path from "node:path";

/**
 * أرقام المنصة عن نفسها — تتولّد وقت البناء من ملفات موجودة في الشجرة،
 * مش مكتوبة بالإيد في الـJSX. لو الحاجة اللي بتتقاس اتغيّرت، الرقم بيتغيّر معاها.
 */
const root = process.cwd();

function walk(dir: string, test: (name: string) => boolean): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === "out") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, test));
    else if (test(entry.name)) out.push(full);
  }
  return out;
}

/** عدد الجداول في نموذج المحتوى: كل سطر بيبدأ بـmodel في prisma/schema.prisma. */
function countPrismaModels(): number {
  const file = path.join(root, "prisma/schema.prisma");
  if (!fs.existsSync(file)) return 0;
  return (fs.readFileSync(file, "utf8").match(/^model\s+\w+/gm) || []).length;
}

/** عدد حالات الاختبار الفعلية: كل it(...) أو test(...) في ملفات الاختبار. */
function countTestCases(): number {
  const isTest = (n: string) => /\.(test|spec)\.(ts|tsx|js|mjs|cjs)$/.test(n);
  const files = walk(path.join(root, "tests"), isTest).concat(walk(path.join(root, "tools"), isTest));
  let n = 0;
  for (const f of files) {
    const src = fs.readFileSync(f, "utf8");
    n += (src.match(/^\s*(it|test)(\.\w+)?\s*\(/gm) || []).length;
  }
  return n;
}

/** عدد ملفات الاختبار الفعلية في الشجرة (tests/ + tools/). */
function countTestFiles(): number {
  const isTest = (n: string) => /\.(test|spec)\.(ts|tsx|js|mjs|cjs)$/.test(n);
  return walk(path.join(root, "tests"), isTest).length + walk(path.join(root, "tools"), isTest).length;
}

/** عدد الحاسبات: كل مكوّن اسمه بينتهي بـCalculator.tsx. */
function countCalculators(): number {
  return walk(path.join(root, "src/components/calculators"), (n) => /Calculator\.tsx$/.test(n)).length;
}

export const selfStats = {
  prismaModels: countPrismaModels(),
  testFiles: countTestFiles(),
  testCases: countTestCases(),
  calculators: countCalculators(),
};
