#!/usr/bin/env node
/**
 * scripts/check-numbers.mjs — فحص «الأرقام في الشاشة = الأرقام في البيانات».
 * بيقرأ صفحات out/ بعد البناء ويقارن كل رقم مطبوع بالمصدر. أي فرق = فشل (exit 1).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const AR = "٠١٢٣٤٥٦٧٨٩";
const toNum = (s) => Number(String(s).replace(/[٠-٩]/g, (d) => String(AR.indexOf(d))).replace(/[^\d]/g, ""));
const NUM = "[٠-٩0-9٬,]+";

const fails = [];
const ok = (cond, msg) => (cond ? console.log("✓", msg) : (fails.push(msg), console.log("✗", msg)));

// ── المحاضرات ────────────────────────────────────────────────────────────
const topics = JSON.parse(read("src/data/topics-index.json"));
const lec = read("out/lectures/index.html");
const headerN = toNum((lec.match(/([٠-٩]+)(?:<!-- -->)?\s*محاضرة نصية/) ?? [])[1] ?? "");
const chipNums = [...lec.matchAll(/<span class="num opacity-70">([٠-٩]+)<\/span>/g)].map((m) => toNum(m[1]));
const chipSum = chipNums.reduce((a, b) => a + b, 0);
ok(headerN === topics.length, `المحاضرات: العنوان ${headerN} = ${topics.length}`);
ok(chipNums.length >= 2 && chipSum - chipNums[0] === topics.length, `المحاضرات: مجموع شرائح التخصصات ${chipSum - (chipNums[0] ?? 0)} = ${topics.length} (${chipNums.length - 1} تخصصًا)`);
ok(chipNums[0] === topics.length, `المحاضرات: شريحة «الكل» ${chipNums[0]} = ${topics.length}`);

// ── المشروعات ────────────────────────────────────────────────────────────
const proj = read("out/projects/index.html");
const rows = [...proj.matchAll(/<li class="flex flex-wrap items-center gap-3 px-4 py-3">/g)].length;
const cases = [...proj.matchAll(/text-\[11px\] leading-6 text-muted">([^<]{20,})</g)].map((m) => m[1].trim());
const dupes = cases.length - new Set(cases).size;
const maxRepeat = cases.reduce((m, c) => Math.max(m, cases.filter((x) => x === c).length), 0);
const projectable = topics.filter((t) => (t.levels ?? 0) >= 3).length;
ok(rows === projectable, `المشروعات: ${rows} صفًا = ${projectable} موضوعًا بمستويات ٣+ من ${topics.length}`);
// العنوان لازم يقول الرقمين بنفسه، وكل رقم مربوط بمصدره — مش مجرد عدّ صفوف في الصفحة.
const head = proj.match(/([٠-٩٬,]+)(?:<!-- -->)?\s*حالة قرار من\s*(?:<!-- -->)?([٠-٩٬,]+)(?:<!-- -->)?\s*موضوعًا/);
const headRows = toNum(head?.[1] ?? "");
const headTopics = toNum(head?.[2] ?? "");
ok(headRows === rows && headRows === projectable,
  `المشروعات: العنوان بيقول «${headRows} حالة قرار» = ${rows} صفًا = ${projectable} موضوعًا بمستويات ٣+`);
ok(headTopics === topics.length,
  `المشروعات: العنوان بيقول «من ${headTopics} موضوعًا» = ${topics.length} موضوعًا في فهرس الموضوعات`);
ok(maxRepeat <= 3, `المشروعات: أقصى تكرار لنفس نص الحالة ${maxRepeat} (لازم ≤ ٣)`);
ok(dupes < cases.length / 2, `المشروعات: ${cases.length - dupes} نصًا مختلفًا من ${cases.length}`);

// ── الكروت ───────────────────────────────────────────────────────────────
const counts = JSON.parse(read("src/data/cards-counts.json"));
const cards = read("out/cards/index.html");
const cardsN = toNum((cards.match(/([٠-٩]+)(?:<!-- -->)?\s*بطاقة على/) ?? [])[1] ?? "");
ok(cardsN === counts.count, `الكروت: العنوان ${cardsN} = ${counts.count}`);

const cardSum = Object.entries(counts.counts)
  .filter(([k]) => k !== "skipped")
  .reduce((a, [, n]) => a + n, 0);
ok(cardSum === counts.count, `الكروت: مجموع الأنواع في البيانات ${cardSum} = ${counts.count}`);
ok(!/skipped/i.test(cards), "الكروت: مفيش شريحة تقنية باسم skipped في الصفحة");

// ── الرف ────────────────────────────────────────────────────────────────
const shelf = JSON.parse(read("src/data/shelf-static.json"));
const shelfHtml = read("out/shelf/index.html");
const shelfRows = [...shelfHtml.matchAll(/class="px-4 py-3"/g)].length;
ok(shelfRows >= shelf.count, `الرف: ${shelfRows} صفًا مقابل ${shelf.count} عنوانًا`);

// ── بنك الأسئلة ─────────────────────────────────────────────────────────
const bank = JSON.parse(read("public/data/bank.json"));
const bankHtml = read("out/bank/index.html");
const bankN = toNum((bankHtml.match(/([٠-٩]+)(?:<!-- -->)?\s*سؤالًا، كل واحد/) ?? [])[1] ?? "");
ok(bankN === bank.count, `البنك: العنوان ${bankN} = ${bank.count}`);
const bankSum = Object.entries(bank.groups).reduce((a, [, n]) => a + n, 0);
ok(bankSum === bank.count, `البنك: مجموع الأنواع في البيانات ${bankSum} = ${bank.count}`);

// ── المراجع · المسرد · الموضوعات · البحث ────────────────────────────────
const refs = (JSON.parse(read("content/references.json")).items ?? []).filter(
  (r) => !(r.src ?? "").includes("prof-eng.net"),
);
const refHtml = read("out/references/index.html");
const refRows = [...refHtml.matchAll(/<tbody[\s\S]*?<\/tbody>/g)][0]?.[0].match(/<tr/g)?.length ?? 0;
ok(refRows === refs.length, `المصادر: ${refRows} صفًا = ${refs.length} مادة`);

const searchData = JSON.parse(read("out/data/search.json"));
const gloss = searchData.items.filter((i) => i.kind === "مسرد").length;
const glossN = toNum((read("out/glossary/index.html").match(new RegExp("(" + NUM + ")(?:<!-- -->)?\\s*مصطلح")) ?? [])[1] ?? "");
ok(glossN === gloss, `المسرد: ${glossN} = ${gloss} مصطلحًا`);

const topicsN = toNum((read("out/topics/index.html").match(/([٠-٩]+)(?:<!-- -->)?\s*موضوع/) ?? [])[1] ?? "");
ok(topicsN === topics.length, `الموضوعات: ${topicsN} = ${topics.length}`);

const searchHtml = toNum((read("out/search/index.html").match(new RegExp("(" + NUM + ")(?:<!-- -->)?\\s*مدخلًا")) ?? [])[1] ?? "");
ok(searchHtml === searchData.count, `البحث: ${searchHtml} = ${searchData.count} مدخلًا`);

// ── الكورسات ─────────────────────────────────────────────────────────────
// الأرقام المطبوعة على صفحة كل كورس لازم تساوي بيانات المنهج والموضوعات والامتحان.
const courseSrc = read("src/data/courses.ts");
const allTopicIds = new Set(topics.map((t) => t.id));
const courseStart = courseSrc.indexOf("export const courses");
const courseBody = JSON.parse(
  courseSrc.slice(courseSrc.indexOf("= [", courseStart) + 2, courseSrc.lastIndexOf("]") + 1)
);
const examAll = JSON.parse(read("public/data/exam.json")).items;
const bankAll = JSON.parse(read("public/data/bank.json")).items;
const coursesIdx = read("out/courses/index.html");
const courseLinks = [...coursesIdx.matchAll(/href="[^"]*\/courses\/([a-z-]+)\//g)].map((m) => m[1]);
const uniqCourses = [...new Set(courseLinks)];
ok(uniqCourses.length === courseBody.length, `الكورسات: ${uniqCourses.length} رابط كورس = ${courseBody.length} كورسًا`);

for (const c of courseBody) {
  const html = read(`out/courses/${c.id}/index.html`);
  const ids = new Set(c.levels.flatMap((l) => l.topics.map((t) => t.id)));
  const mcq = examAll.filter((q) => ids.has(q.t)).length;
  const stat = (key) => toNum((html.match(new RegExp(`data-stat="${key}"[^>]*>([٠-٩]+)`)) ?? [])[1] ?? "");
  const printedMcq = stat("mcq");
  ok(printedMcq === mcq, `الكورسات/${c.id}: ${printedMcq} سؤال اختيار = ${mcq}`);
  ok(stat("topics") === c.topics, `الكورسات/${c.id}: ${stat("topics")} موضوعًا = ${c.topics}`);
  ok(stat("units") === c.units, `الكورسات/${c.id}: ${stat("units")} وحدة = ${c.units}`);
  ok(stat("levels") === c.levels.length, `الكورسات/${c.id}: ${stat("levels")} مستوى = ${c.levels.length}`);
  const unitTopicIds = new Set(c.series.flatMap((s) => s.unitList.filter((u) => u.topicId).map((u) => u.topicId)));
  const allowed = new Set([...ids, ...unitTopicIds]);
  const topicLinks = [...new Set([...html.matchAll(/href="[^"]*\/topic\/([a-z0-9-]+)\//g)].map((m) => m[1]))];
  ok(topicLinks.every((t) => allowed.has(t)), `الكورسات/${c.id}: ${topicLinks.length} رابط موضوع، كلهم إما من مواضيعه أو من ربط وحداته`);
  ok(stat("linked") === c.linkedUnits, `الكورسات/${c.id}: ${stat("linked")} وحدة مربوطة = ${c.linkedUnits}`);
  ok([...unitTopicIds].every((t) => allTopicIds.has(t)), `الكورسات/${c.id}: كل موضوع مربوط بوحدة موجود في الـ${allTopicIds.size} موضوعًا`);
  // قاعدة مؤقتة: مفيش رقم سعر في صفحات الكورسات لحد ما المستخدم يحدد أسعار المسارات.
  // أول ما الأسعار تتحدد، الشرط ده بيتغيّر (مش قاعدة أبدية).
  ok(!/سعر[^<]{0,24}\d/.test(html), `الكورسات/${c.id}: فيه رقم سعر في الصفحة`);
}
const courseTotals = courseBody.reduce((a, c) => a + c.topics, 0);
const authIds = topics.filter((t) => t.id.startsWith("auth-")).map((t) => t.id);
// محور البرامج بقى له صفحات موضوعات، فهو مش من العمود الفقري ولا من فصول المكتبة.
const spineIds = topics.filter((t) => !t.id.startsWith("auth-") && !t.id.startsWith("tool-")).map((t) => t.id);
const levelIds = (c, lid) => c.levels.filter((l) => l.id === lid).flatMap((l) => l.topics.map((t) => t.id));
const spinePlaced = courseBody.flatMap((c) => c.levels.filter((l) => l.id !== "LIB" && l.id !== "TOOLS").flatMap((l) => l.topics.map((t) => t.id)));
ok(spinePlaced.length === new Set(spinePlaced).size, `الكورسات: مواضيع العمود الفقري متوزّعة مرة واحدة بلا تكرار (${spinePlaced.length} موضعًا)`);
ok(spineIds.every((id) => spinePlaced.includes(id)) && new Set(spinePlaced).size === spineIds.length,
  `الكورسات: ${new Set(spinePlaced).size} موضوعًا من العمود الفقري موزّعين = ${spineIds.length}`);
const libPlaced = courseBody.flatMap((c) => levelIds(c, "LIB"));
ok(libPlaced.length === authIds.length && authIds.every((id) => libPlaced.includes(id)),
  `الكورسات: ${libPlaced.length} فصل مكتبة داخل كورس = ${authIds.length}`);
const axisPlaced = courseBody.flatMap((c) => levelIds(c, "TOOLS"));
const toolAxisData = JSON.parse(read("src/data/tool-topics.json"));
ok(axisPlaced.length === toolAxisData.topics.length, `الكورسات: ${axisPlaced.length} موضوع محور برامج = ${toolAxisData.topics.length}`);
ok(axisPlaced.every((id) => allTopicIds.has(id)), "الكورسات: كل موضوع في محور البرامج له صفحة في فهرس الموضوعات");
// (ب) الفهرس مش دليل كفاية — لازم ملف الصفحة نفسه موجود في out/topic/<id>/index.html
//     وفيه عنوان الموضوع وملاحظة إن الدرس لسه مش مكتوب.
for (const tp of toolAxisData.topics) {
  const file = path.join(ROOT, "out/topic", tp.id, "index.html");
  const exists = fs.existsSync(file);
  ok(exists, `محور البرامج/${tp.id}: ملف الصفحة out/topic/${tp.id}/index.html موجود`);
  if (!exists) continue;
  const h = fs.readFileSync(file, "utf8");
  ok(h.includes(tp.ar), `محور البرامج/${tp.id}: عنوان الموضوع «${tp.ar}» مطبوع في الصفحة`);
  ok(h.includes("لسه مش مكتوب"), `محور البرامج/${tp.id}: ملاحظة «الدرس لسه مش مكتوب» موجودة`);
}
ok(courseTotals === spineIds.length + authIds.length + axisPlaced.length,
  `الكورسات: مجموع مواضيع الكورسات ${courseTotals} = ${spineIds.length} عمود فقري + ${authIds.length} مكتبة + ${axisPlaced.length} محور برامج`);

// ── اسأل المهندس ─────────────────────────────────────────────────────────
const askHtml = read("out/ask/index.html");
const askData = JSON.parse(read("public/data/bank.json"));
const interviewN = askData.items.filter((i) => i.g === "interview").length;
ok(interviewN === askData.groups.interview, `اسأل المهندس: ${interviewN} سؤال مقابلة = groups.interview ${askData.groups.interview}`);
ok(/mailto:[^"]+/.test(askHtml), "اسأل المهندس: زر السؤال mailto موجود في الصفحة");
ok(askHtml.includes("الأسئلة بتوصل على البريد، والرد بيظهر هنا في الأرشيف"), "اسأل المهندس: الجملة الصريحة جنب الزر موجودة");

// ── بنك الأسئلة والامتحانات: كل رقم محسوب من الملف، والبوابة بتقارن ──────
const bzBank = JSON.parse(read("public/data/bank.json"));
const bzExam = JSON.parse(read("public/data/exam.json"));
const bzBankHtml = read("out/bank/index.html");
const bzNum = (html, rx) => toNum((html.match(rx) ?? [])[1] ?? "");
const bzHead = bzNum(bzBankHtml, /([٠-٩٬,]+)(?:<!-- -->)?\s*سؤالًا، كل واحد بإجابته/);
ok(bzHead === bzBank.count, `بنك الأسئلة: العنوان ${bzHead} = ${bzBank.count} في public/data/bank.json`);
const bzTopics = new Set(bzBank.items.map((i) => i.t)).size;
const bzTopicsShown = bzNum(bzBankHtml, /على(?:<!-- -->|\s)*([٠-٩٬,]+)(?:<!-- -->|\s)*موضوعًا/);
ok(bzTopicsShown === bzTopics, `بنك الأسئلة: «على ${bzTopicsShown} موضوعًا» = ${bzTopics} موضوعًا في الملف`);
const bzExamLink = bzNum(bzBankHtml, /([٠-٩٬,]+)(?:<!-- -->)?\s*سؤالًا في \/exam\//);
ok(bzExamLink === bzExam.count, `بنك الأسئلة: لينك الامتحان ${bzExamLink} = ${bzExam.count} في public/data/exam.json`);
const BZ_WORDS = { concept: "سؤال مفهوم", interview: "مقابلة", field: "ميدان", calc: "حساب", decision: "قرار" };
for (const [g, word] of Object.entries(BZ_WORDS)) {
  const shown = bzNum(bzBankHtml, new RegExp("([٠-٩٬,]+)(?:<!-- -->)?\\s*" + word));
  const real = bzBank.items.filter((i) => i.g === g).length;
  ok(shown === real, `بنك الأسئلة: ${word} ${shown} = ${real}`);
}
ok(!bzBankHtml.includes("١٧١ موضوعًا"), "بنك الأسئلة: الرقم القديم «١٧١ موضوعًا» مش موجود في الصفحة");
const bzSearchHtml = read("out/search/index.html");
const bzSbank = bzNum(bzSearchHtml, /([٠-٩٬,]+)(?:<!-- -->)?\s*سؤالًا في بنك الأسئلة/);
ok(bzSbank === bzBank.count, `البحث: «${bzSbank} سؤالًا في بنك الأسئلة» = ${bzBank.count} في bank.json`);
const bzSearchIdx = JSON.parse(read("public/data/search.json"));
const bzExamEntries = bzSearchIdx.items.filter((i) => i.kind === "امتحان").length;
const bzSexam = bzNum(bzSearchHtml, /([٠-٩٬,]+)(?:<!-- -->)?\s*منهم في الفهرس/);
ok(bzSexam === bzExamEntries, `البحث: «${bzSexam} منهم في الفهرس» = ${bzExamEntries} مدخل امتحان في الفهرس`);
ok(bzExamEntries === bzExam.count, `البحث: مدخلات الامتحان ${bzExamEntries} = ${bzExam.count} سؤالًا في exam.json (كل سؤال مفهرس)`);
const bzExamUrls = bzSearchIdx.items.filter((i) => i.kind === "امتحان" && /^\/exam\/\?q=/.test(i.url));
ok(bzExamUrls.length === bzExamEntries, `البحث: كل مدخل امتحان رابطه /exam/?q= (${bzExamUrls.length}/${bzExamEntries})`);
ok(new Set(bzExamUrls.map((i) => i.url)).size === bzExamEntries, "البحث: روابط أسئلة الامتحان مش مكررة");

if (fails.length) {
  console.error(`\nفشل ${fails.length} فحص أرقام`);
  process.exit(1);
}
console.log("\nكل الأرقام مطابقة للبيانات.");
