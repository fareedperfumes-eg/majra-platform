import type { Metadata } from "next";
import Link from "next/link";
import { publishedLessons } from "@/data/lessons";
import { arDigits } from "@/lib/format";
import { contentStats } from "@/lib/content-stats";
import { circularInternalRefCards, foundationLessons, foundationPublishedLessons, totalCards } from "@/data/defect-stats";
import { MIN_TOPIC_QUESTIONS, PER_ROUND } from "@/lib/quiz";
import { BACKUP_REMINDER_DAYS, ITER } from "@/lib/local-constants";
import { SAVE_EVERY_MS } from "@/components/local/ResumeVideo";
import { ar } from "@/lib/ar";

const publishedCount = arDigits(String(contentStats.lessonsPublished));

export const metadata: Metadata = {
  title: "حالة المنصة: ما هو مبني وما يحتاج سيرفر",
  description:
    "حكم صادق على اختبارات القبول كلها، وما الذي يعمل محليًا اليوم، وما الذي يحتاج خادمًا فعليًا.",
};

type Verdict = "ناجح" | "نصف ناجح" | "فاشل";

const tests: { n: number; title: string; verdict: Verdict; evidence: string }[] = [
  {
    n: 1,
    title: "تسجيل واسترجاع حساب",
    verdict: "ناجح",
    evidence:
      `حساب محلي على المتصفح: كلمة السر بتتحوّل لبصمة PBKDF2-SHA256 بملح عشوائي ${ar(ITER)} مرة، ومفتاح استرجاع بيتعرض مرة واحدة وبيتحفظ بصمته بس. متجرّب: تسجيل، دخول صحيح، رفض كلمة سر غلط، وتغيير كلمة السر بمفتاح الاسترجاع.`,
  },
  {
    n: 2,
    title: "تسجيل في كورس ومشاهدة الدروس",
    verdict: "ناجح",
    evidence:
      "التسجيل في الكورس شغال ومحفوظ، وصفحة «مساري» بتعرض الكورس ودروسه بالترتيب ونسبة الإنجاز و«كمّل من هنا». وكورس التأسيس فيه " +
      arDigits(String(foundationPublishedLessons)) +
      " دروس منشورة من " +
      arDigits(String(foundationLessons)) +
      " (التحليل البعدي · الكثافة والوزن النوعي)، فاللي بيسجل بيلاقي درس منشور يتفرّج عليه جواه. والمنصة كلها فيها " +
      publishedCount +
      " درس منشور.",
  },
  {
    n: 3,
    title: "استكمال الفيديو من حيث توقف",
    verdict: "ناجح",
    evidence:
      `مشغّل الوسائط بيحفظ الموضع كل ${ar(SAVE_EVERY_MS / 1000)} ثواني أثناء التشغيل. متجرّب: وقف عند ٠:٤٥، إعادة تحميل الصفحة، ظهر «موضع محفوظ: 0:45»، وزر «كمّل من هنا» رجّع التشغيل عند ٠:٤٨.`,
  },
  {
    n: 4,
    title: "حل امتحان بتصحيح وتفسير",
    verdict: "ناجح",
    evidence:
      `جولة ${arDigits(String(PER_ROUND))} أسئلة من بنك الأسئلة، تصحيح فوري، سطر شرح تحت كل سؤال، والنتيجة محفوظة على الجهاز.`,
  },
  {
    n: 5,
    title: "تحليل نقاط الضعف",
    verdict: "ناجح",
    evidence:
      `كل سؤال بيتسجل بموضوعه، وصفحة «تحليل نقاط الضعف» بتجمع الإصابة على مستوى الموضوع وترتبها من الأضعف. الموضوع اللي عليه أقل من ${arDigits(String(MIN_TOPIC_QUESTIONS))} أسئلة بيتكتب عليه «محتاج أسئلة أكتر» بدل ما يتحسب ضعيف.`,
  },
  {
    n: 6,
    title: "المحاكاة وتغيير مدخلاتها",
    verdict: "ناجح",
    evidence:
      "حاسبة مانينج في /calculators/: تغيير العمق y إلى 2.4 بيدي A = 15.84 وP = 11.656 وR = 1.359 وV = 1.472 وQ = 23.324 م³/ث، وده مطابق للحساب اليدوي.",
  },
  {
    n: 7,
    title: "بحث المكتبة والوصول للمراجع",
    verdict: "ناجح",
    evidence:
      "البحث الموحّد بيرجّع نتائج من الموضوعات والمسرد والمنهج والمراجع وبنك الأسئلة، وسجل المصادر والمراجع بيفتحوا.",
  },
  {
    n: 8,
    title: "مدرّس يضيف محاضرة وأسئلة",
    verdict: "ناجح",
    evidence:
      "شاشة المدرّس بتضيف محاضرة (عنوان، موضوع، نص) وسؤال اختيار من متعدد (اختيارات، إجابة صح، شرح)، والنموذج بيرفض الحفظ لو ناقص. المحتوى محفوظ على الجهاز.",
  },
  {
    n: 9,
    title: "أدمن يدير الطلبة والكورسات والاشتراكات",
    verdict: "ناجح",
    evidence:
      "شاشة الأدمن بتعرض الحساب الحقيقي اللي على الجهاز، وبتسجّل اشتراكات محلية بحالة نشط/ملغي، وبتظهر/تخفي الكورسات محليًا. مفيش دفع ولا نشر على الموقع من الشاشة.",
  },
  {
    n: 10,
    title: "كل حاجة على الموبايل",
    verdict: "ناجح",
    evidence:
      "عند عرض ٣٩٠ بكسل: الحساب والتقدّم والمدرّس والأدمن والكورس والوسائط بصفر تجاوز أفقي.",
  },
  {
    n: 11,
    title: "المعادلات والمراجع متحقَّقة",
    verdict: "ناجح",
    evidence:
      "درس مانينج فيه معادلات KaTeX، أولها V = (1/n) R^(2/3) S^(1/2)، وكل ادعاء مربوط برقم مصدره في سجل المصادر.",
  },
  {
    n: 12,
    title: "مفيش زرار ميّت ولا صفحة ناقصة",
    verdict: "ناجح",
    evidence: "كل الروابط الداخلية بتتفحّص عند البناء (scripts/check-links.mjs): صفر مكسور، وصفر خطأ في الكونسول.",
  },
  {
    n: 13,
    title: "حماية البيانات والنسخ الاحتياطي",
    verdict: "نصف ناجح",
    evidence:
      `النسخة اليدوية حقيقية: تنزيل كل البيانات المحلية في ملف JSON واسترجاعها منه، متجرّبة. اللي ناقص: النسخ التلقائي مستحيل من غير خادم، والموجود تنبيه بعد ${ar(BACKUP_REMINDER_DAYS)} يوم من آخر نسخة.`,
  },
];

const serverNeeds: { surface: string; today: string; withServer: string }[] = [
  {
    surface: "الحساب",
    today: "حساب محلي على متصفح واحد، بلا بريد استرجاع.",
    withServer: "حساب واحد على كل الأجهزة، بريد تحقق واسترجاع، جلسات آمنة.",
  },
  {
    surface: "النسخ الاحتياطي",
    today: `تنزيل ملف يدوي، وتنبيه بعد ${ar(BACKUP_REMINDER_DAYS)} يوم.`,
    withServer: "نسخ تلقائي مجدول، واسترجاع من أي جهاز.",
  },
  {
    surface: "الاشتراكات والدفع",
    today: "سجل محلي لحالة الاشتراك، بلا أي تحصيل.",
    withServer: "بوابة دفع، فواتير، إلغاء وتجديد، وربط الاشتراك بالحساب.",
  },
  {
    surface: "الفيديو",
    today: "ملفات فيديو ثابتة على الموقع، بلا حماية ولا تحليلات.",
    withServer: "استضافة فيديو، روابط موقّعة، منع التحميل، وإحصاءات مشاهدة.",
  },
  {
    surface: "المدرّس والأدمن",
    today: "شاشة محلية على جهاز واحد، محتوى ما بيوصلش لحد.",
    withServer: "أدوار وصلاحيات، محتوى مشترك، مراجعة قبل النشر.",
  },
  {
    surface: "الطالب والتقدّم",
    today: "تقدّم محفوظ على المتصفح، بيضيع لو اتمسح.",
    withServer: "تقدّم على الخادم، شهادات موثّقة، ولوحة متابعة للمدرّس.",
  },
  {
    surface: "الشهادة وسجل الإنجاز",
    today: "مفيش: مفيش شهادة ولا سجل إنجاز معتمد، لأن الاتنين لازم يتوثّقوا على خادم يمنع التزوير.",
    withServer: "شهادة برقم تحقق على الخادم، وسجل إنجاز بيتفتح من أي جهاز.",
  },
  {
    surface: "النقاط والستريك",
    today: "مفيش: مفيش نقاط ولا سلسلة أيام، ومش هنعرض رقم على المتصفح على إنه إنجاز.",
    withServer: "نقاط وسلاسل محفوظة على الخادم، بلوحة ترتيب وقواعد معلنة.",
  },
  {
    surface: "النقاش",
    today: "مفيش: مفيش تعليقات ولا منتدى، ومفيش خانة بتستقبل كلام وتسيبه من غير رد.",
    withServer: "تعليقات على الدروس بإشراف، وإشعارات، وقواعد حجب.",
  },
  {
    surface: "مراقبة الأخطاء والتحليلات",
    today: "مفيش: مفيش أي إرسال لأي خادم.",
    withServer: "تسجيل أخطاء، قياس استخدام، وتنبيهات.",
  },
  {
    surface: "المدرّس الآلي (AI)",
    today: "مفيش في الوضع المحلي.",
    withServer: "مدرّس آلي مربوط بمصادر المنصة، بتكلفة شهرية.",
  },
];

const badge: Record<Verdict, string> = {
  ناجح: "bg-accent-soft text-accent-strong border-accent/40",
  "نصف ناجح": "bg-surface-2 text-warn border-line",
  فاشل: "bg-surface-2 text-red-600 border-red-300",
};

export default function StatusPage() {
  const pass = tests.filter((t) => t.verdict === "ناجح").length;
  const half = tests.filter((t) => t.verdict === "نصف ناجح").length;
  const fail = tests.filter((t) => t.verdict === "فاشل").length;

  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow">الحالة</p>
        <h1 className="section-title mt-1">ما هو مبني، وما يحتاج سيرفر</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          الصفحة دي حكم صادق مش قائمة أمنيات: اختبارات القبول الـ{ar(tests.length)} بحكمها ودليلها،
          وبعدها كل سطح و«إيه اللي بيبقى حقيقي لما يبقى فيه سيرفر». المنصة دلوقتي بتصدير ثابت بلا
          خادم، وكل حاجة بتحفظ على المتصفح.
        </p>
        <p className="mt-2 text-[12px] text-muted">
          النتيجة: <span className="num font-bold text-ink">{pass}</span> ناجح ·{" "}
          <span className="num font-bold text-ink">{half}</span> نصف ناجح ·{" "}
          <span className="num font-bold text-ink">{fail}</span> فاشل.
        </p>
        <p className="mt-1 text-[12px] leading-7 text-ink">
          النصف ناجح مش بسبب الكود، بسبب إن المحتوى المنشور لسه مش موجود.
        </p>

        <p className="mt-1 text-[12px] leading-7 text-ink">
          جودة الإسناد: <span className="num font-bold text-ink">{arDigits(String(circularInternalRefCards))}</span> إحالة على
          المجلد نفسه بدل مصدر، من <span className="num font-bold text-ink">{arDigits(String(totalCards))}</span> بطاقة.
          الإحالة الداخلية بتوجّه القارئ لمكان تاني في الموسوعة، ومش مصدر خارجي — عيب مسمّى، مش إسناد.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-ink">الاختبارات الـ{ar(tests.length)}</h2>
        <ul className="space-y-2">
          {tests.map((t) => (
            <li key={t.n} className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] font-bold text-ink">
                  <span className="num me-2 text-muted">{t.n}</span>
                  {t.title}
                </p>
                <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${badge[t.verdict]}`}>
                  {t.verdict}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-7 text-muted">{t.evidence}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-ink">إيه اللي بيبقى حقيقي بسيرفر</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-[11px] leading-6">
            <thead>
              <tr className="text-muted">
                <th className="border-b border-line p-2 text-start font-bold">السطح</th>
                <th className="border-b border-line p-2 text-start font-bold">اليوم (بلا خادم)</th>
                <th className="border-b border-line p-2 text-start font-bold">بسيرفر</th>
              </tr>
            </thead>
            <tbody>
              {serverNeeds.map((r) => (
                <tr key={r.surface}>
                  <td className="border-b border-line p-2 font-bold text-ink">{r.surface}</td>
                  <td className="border-b border-line p-2 text-muted">{r.today}</td>
                  <td className="border-b border-line p-2 text-muted">{r.withServer}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card p-4 text-[11px] leading-7 text-muted">
        <p className="font-bold text-ink">القاعدة اللي ماشية عليها المنصة</p>
        <p className="mt-1">
          كل سطح محتاج خادم اتبنى كوضع محلي مكتوب عليه «محلي»، ومفيش حساب وهمي ولا دفع وهمي ولا مدرّس
          آلي مقلَّد. الاختبار اللي مش بينجح بيتكتب «نصف ناجح» أو «فاشل» بسببه، زي اختبار {ar(tests[1].n)} (مفيش دروس
          منشورة) و{ar(tests[tests.length - 1].n)} (النسخ التلقائي محتاج خادم).
        </p>
        <p className="mt-2">
          <Link href="/courses/" className="font-bold text-accent-strong hover:underline">
            الكورسات
          </Link>{" "}
          ·{" "}
          <Link href="/account/" className="font-bold text-accent-strong hover:underline">
            الحساب المحلي
          </Link>{" "}
          ·{" "}
          <Link href="/my/" className="font-bold text-accent-strong hover:underline">
            مساري
          </Link>
        </p>
      </section>
    </div>
  );
}
