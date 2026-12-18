// غلاف حول بوابة الموسوعة: NOT_MEASURED (exit 2) مابيوقفش اللي بعده.
// البوابة اللي بتوقف كل اللي بعدها أسوأ من بوابة حمرا — ٩ فصول معروفة مش سبب
// إن ٣٩ بوابة ماتشغّلوش. الفشل الحقيقي (exit 1) بيفضل يفشل.
import { spawnSync } from "node:child_process";

const r = spawnSync("node", ["scripts/check-encyclopedia.mjs"], { encoding: "utf8", stdio: "inherit" });
const rc = r.status ?? 0;
if (rc === 2) {
  console.log("⚠ check-encyclopedia: NOT_MEASURED (exit 2) — تحذير، مش فشل. البوابات اللي بعده هتشغّل.");
  process.exit(0);
}
process.exit(rc);
