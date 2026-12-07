/** أرقام عربية-هندية للعرض. الحساب يبقى بالإنجليزية. */
const D = "٠١٢٣٤٥٦٧٨٩";
export function ar(n: number | string): string {
  return String(n).replace(/\d/g, (d) => D[Number(d)]);
}
export function arCount(n: number, one: string, few: string, many: string): string {
  const s = ar(n);
  if (n === 1) return `${s} ${one}`;
  if (n === 2) return `${s} ${few}`;
  if (n >= 3 && n <= 10) return `${s} ${few}`;
  return `${s} ${many}`;
}
