import type { Metadata } from "next";
import Link from "next/link";
import { BillCalculator } from "@/components/bill/BillCalculator";
import { ar } from "@/lib/ar";
import { formatDateAr, formatNum } from "@/lib/format";
import {
  DAYS_PER_MONTH,
  LITERS_PER_CUBIC_METRE,
  RESIDENTIAL_TIERS,
  SECONDS_PER_DAY,
  leakAtPressure,
  leakVolumes,
  meterError,
} from "@/lib/bill";

export const metadata: Metadata = {
  title: "حاسبة الفاتورة والتسريب",
  description:
    "من قراية العداد للاستهلاك، ومن الاستهلاك لقيمة المياه بالشرائح المنشورة، وكام لتر وكام جنيه بتاكلهم الحنفية اللي بتنقط في الشهر.",
};

const SOURCES = [
  {
    title: "الوطن — أسعار شرائح المياه 2026 في مصر.. جدول الاستهلاك المنزلي وطريقة حساب الفاتورة",
    date: formatDateAr("2026-11-08"),
    url: "https://www.elwatannews.com/news/details/8392602",
    what: `جدول الشرائح الأربعة (${ar(10)} · ${ar(20)} · ${ar(30)} · أكثر من ${ar(30)} متر مكعب) وأسعار المتر، والمثال المحسوب لـ${ar(35)} متر مكعب.`,
  },
  {
    title: "المصري اليوم — أسعار شرائح المياه في القاهرة والمحافظات.. كيفية حساب الفاتورة الجديدة",
    date: formatDateAr("2026-06-03"),
    url: "https://www.almasryalyoum.com/news/details/4284311",
    what: `نفس جدول الشرائح، منسوبًا للشركة القابضة لمياه الشرب والصرف الصحي، وبنود الفاتورة: الصرف على ${ar(80)}٪ من حجم المياه، ورسوم ثابتة، وضريبة قيمة مضافة.`,
  },
  {
    title: "حلقة مجرى ٢٥ — الرقم اللي بيوصلك في الفاتورة",
    date: "من محتوى القناة",
    url: "",
    what: `تسريب ${ar(formatNum(0.3, 1))} لتر/ث عند ${ar(4)} بار، والضغط ينزل لـ${ar(formatNum(3.2, 1))} بار فيصير ${ar(formatNum(0.268, 3))} لتر/ث، وده ${ar(695)} متر مكعب في الشهر بثوابت اليوم والشهر.`,
  },
  {
    title: "حلقة مجرى ٢٣ — إنت بتدفع أكتر من اللي بتستهلكه؟",
    date: "من محتوى القناة",
    url: "",
    what: `دقة العداد نسبة من المدى الكامل مش من القراية: عداد ${ar(80)} لتر/ث بدقة ${ar(formatNum(1.5, 1))}٪ يبقى خطؤه ${ar(formatNum(1.2, 1))} لتر/ث، وده ${ar(15)}٪ من قراية ${ar(8)} لتر/ث.`,
  },
];

export default function BillPage() {
  // الأرقام المنشورة بتتحسب هنا بنفس دوال الحاسبة، عشان اللي على الصفحة واللي في الحساب رقم واحد.
  const pressure = leakAtPressure(0.3, 4, 3.2);
  const afterDrop = pressure.ok ? leakVolumes(pressure.data.litresPerSecond) : null;
  const beforeDrop = leakVolumes(0.3);
  const meter = meterError(1.5, 80, 8);
  const afterDropMonth = afterDrop?.ok ? afterDrop.data.cubicMetresPerMonth : 0;

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">للبيت مش للمكتب</p>
        <h1 className="section-title mt-1">فاتورتك وتسريبك — بالحساب</h1>
        <p className="mt-2 max-w-3xl text-sm leading-8 text-muted">
          العداد بيقيس ميّة، والشركة بتحوّل الميّة لفلوس. الصفحة دي بتعمل الخطوتين قدامك: من القراية
          للاستهلاك، ومن الاستهلاك لقيمة المياه بالشرائح المنشورة. وبعدها حنفية واحدة بتنقط: كام لتر
          وكام جنيه بتاخد منك في الشهر. مفيش رقم هنا من غير معادلة ظاهرة ومصدر مكتوب.
        </p>
      </header>

      <BillCalculator />

      {/* ── دقة العداد ─────────────────────────────────────────── */}
      <section className="card p-4 md:p-5">
        <h2 className="font-display text-lg font-bold text-ink">ليه قرايتك ممكن تكون غلط من غير ما حد يغش</h2>
        <p className="mt-1 text-[12px] leading-6 text-muted">
          دقة العداد بتتكتب كنسبة من <strong className="text-ink">المدى الكامل</strong> بتاعه، مش من
          قرايتك إنت. يعني عداد دقيق «على الورق» ممكن يبقى غلط بنسبة كبيرة في قراية صغيرة — وده اللي
          بيخلي فاتورة بيت قليل الاستهلاك مش مطابقة لإحساسه.
        </p>

        {meter.ok ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-right text-sm" data-mobile="cards">
              <thead>
                <tr className="border-b border-line text-[11px] font-bold text-muted">
                  <th className="px-3 py-2">الخطوة</th>
                  <th className="px-3 py-2">المعادلة</th>
                  <th className="px-3 py-2">مثال حلقة {ar(23)}</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-line/70">
                  <td data-label="الخطوة" className="px-3 py-2.5 text-[12px] text-ink">الخطأ المسموح</td>
                  <td data-label="المعادلة" className="px-3 py-2.5 font-mono text-[11px] text-muted" dir="ltr">
                    error = accuracy% × full scale
                  </td>
                  <td data-label="المثال" className="num px-3 py-2.5 font-mono text-[12px] text-ink" dir="ltr">
                    {formatNum(meter.data.absolute, 2)} L/s
                  </td>
                </tr>
                <tr>
                  <td data-label="الخطوة" className="px-3 py-2.5 text-[12px] text-ink">نسبته من قرايتك</td>
                  <td data-label="المعادلة" className="px-3 py-2.5 font-mono text-[11px] text-muted" dir="ltr">
                    error ÷ reading × 100
                  </td>
                  <td data-label="المثال" className="num px-3 py-2.5 font-mono text-[12px] text-ink" dir="ltr">
                    {formatNum(meter.data.percentOfReading, 2)}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        <p className="mt-3 text-[12px] leading-6 text-muted">
          الحساب ده مش معناه إن العداد بتاعك غلط. معناه إن رقم الدقة اللي على العداد بيقيس حاجة تانية
          غير اللي إنت متخيله، ولو شاكك في قراية، راجع الشركة قبل ما تحاسب نفسك.
        </p>
      </section>

      {/* ── الثوابت والمعادلات ──────────────────────────────────── */}
      <section className="card p-4 md:p-5">
        <h2 className="font-display text-lg font-bold text-ink">كل معادلة وكل ثابت في الصفحة</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-right text-sm" data-mobile="cards">
            <thead>
              <tr className="border-b border-line text-[11px] font-bold text-muted">
                <th className="px-3 py-2">الحاجة</th>
                <th className="px-3 py-2">القيمة أو المعادلة</th>
                <th className="px-3 py-2">منين</th>
              </tr>
            </thead>
            <tbody>
              {RESIDENTIAL_TIERS.map((tier, index) => (
                <tr key={`tier-${index}`} className="border-b border-line/70">
                  <td data-label="الحاجة" className="px-3 py-2.5 text-[12px] text-ink">
                    شريحة {ar(index + 1)}
                  </td>
                  <td data-label="القيمة" className="num px-3 py-2.5 font-mono text-[12px] text-muted" dir="ltr">
                    {formatNum(tier.price, 2)} EGP/m³
                  </td>
                  <td data-label="منين" className="px-3 py-2.5 text-[11px] text-muted">
                    جدول الشركة القابضة المنشور
                  </td>
                </tr>
              ))}
              <tr className="border-b border-line/70">
                <td data-label="الحاجة" className="px-3 py-2.5 text-[12px] text-ink">ثواني اليوم</td>
                <td data-label="القيمة" className="num px-3 py-2.5 font-mono text-[12px] text-muted" dir="ltr">
                  {formatNum(SECONDS_PER_DAY, 0)}
                </td>
                <td data-label="منين" className="px-3 py-2.5 text-[11px] text-muted">
                  {ar(60)} × {ar(60)} — ونفس الثابت في حلقة {ar(25)}
                </td>
              </tr>
              <tr className="border-b border-line/70">
                <td data-label="الحاجة" className="px-3 py-2.5 text-[12px] text-ink">لتر في المتر المكعب</td>
                <td data-label="القيمة" className="num px-3 py-2.5 font-mono text-[12px] text-muted" dir="ltr">
                  {formatNum(LITERS_PER_CUBIC_METRE, 0)}
                </td>
                <td data-label="منين" className="px-3 py-2.5 text-[11px] text-muted">ثابت تحويل معلن</td>
              </tr>
              <tr className="border-b border-line/70">
                <td data-label="الحاجة" className="px-3 py-2.5 text-[12px] text-ink">أيام الشهر</td>
                <td data-label="القيمة" className="num px-3 py-2.5 font-mono text-[12px] text-muted" dir="ltr">
                  {formatNum(DAYS_PER_MONTH, 0)}
                </td>
                <td data-label="منين" className="px-3 py-2.5 text-[11px] text-muted">
                  نفس الشهر المستخدم في حلقة {ar(25)}
                </td>
              </tr>
              <tr className="border-b border-line/70">
                <td data-label="الحاجة" className="px-3 py-2.5 text-[12px] text-ink">التسريب مع الضغط</td>
                <td data-label="القيمة" className="px-3 py-2.5 font-mono text-[11px] text-muted" dir="ltr">
                  Q₂ = Q₁ × √(P₂ ÷ P₁)
                </td>
                <td data-label="منين" className="px-3 py-2.5 text-[11px] text-muted">
                  حلقة {ar(25)}
                </td>
              </tr>
              <tr>
                <td data-label="الحاجة" className="px-3 py-2.5 text-[12px] text-ink">دقة العداد</td>
                <td data-label="القيمة" className="px-3 py-2.5 font-mono text-[11px] text-muted" dir="ltr">
                  error = accuracy% × full scale
                </td>
                <td data-label="منين" className="px-3 py-2.5 text-[11px] text-muted">
                  حلقة {ar(23)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* ── شاهد من الحلقة ──────────────────────────────────────── */}
      <section className="card p-4 md:p-5">
        <h2 className="font-display text-lg font-bold text-ink">شاهد: نفس حساب الحلقة</h2>
        <p className="mt-1 text-[12px] leading-6 text-muted">
          حلقة {ar(25)} بتحسب تسريب {ar(formatNum(0.3, 1))} لتر/ث عند {ar(4)} بار، والضغط ينزل
          لـ{ar(formatNum(3.2, 1))} بار. الصفحة بتحسب نفس الحكاية بنفس الدوال اللي بيختبروها الاختبارات:
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div className="rounded-md border border-line bg-surface p-3">
            <p className="text-[11px] font-semibold text-muted">قبل هبوط الضغط</p>
            <p className="mt-1 font-mono text-lg font-bold text-ink" dir="ltr">
              {formatNum(0.3, 3)} L/s
            </p>
            <p className="mt-1 font-mono text-[11px] text-muted" dir="ltr">
              {beforeDrop.ok ? `${formatNum(beforeDrop.data.cubicMetresPerMonth, 1)} m³/month` : "—"}
            </p>
          </div>
          <div className="rounded-md border border-accent/40 bg-accent/10 p-3">
            <p className="text-[11px] font-semibold text-muted">بعد هبوط الضغط لـ{ar(formatNum(3.2, 1))} بار</p>
            <p className="mt-1 font-mono text-lg font-bold text-accent-strong" dir="ltr">
              {pressure.ok ? `${formatNum(pressure.data.litresPerSecond, 3)} L/s` : "—"}
            </p>
            <p className="mt-1 font-mono text-[11px] text-muted" dir="ltr">
              {formatNum(afterDropMonth, 1)} m³/month
            </p>
          </div>
          <div className="rounded-md border border-line bg-surface p-3">
            <p className="text-[11px] font-semibold text-muted">اللي قالته الحلقة</p>
            <p className="mt-1 font-mono text-lg font-bold text-ink" dir="ltr">
              0.268 L/s
            </p>
            <p className="mt-1 font-mono text-[11px] text-muted" dir="ltr">695 m³/month</p>
          </div>
        </div>
        <p className="mt-3 text-[12px] leading-6 text-muted">
          الفرق بين {ar(formatNum(afterDropMonth, 1))} و{ar(695)} هو التقريب: الحلقة قرّبت
          لـ{ar(695)}، والحساب بيطلع {ar(formatNum(afterDropMonth, 3))}. نفس الرقم.
        </p>
      </section>

      {/* ── الحدود ─────────────────────────────────────────────── */}
      <section className="rounded-lg border border-majra-gold/40 bg-majra-gold/10 p-5">
        <h2 className="font-display text-base font-bold text-ink">اللي الصفحة دي مش بتحسبه</h2>
        <ul className="mt-2 space-y-1.5 text-[12px] leading-6 text-ink">
          <li>• الصرف الصحي والرسوم الثابتة والضريبة: الشركة بتضيفها، والفاتورة النهائية أعلى من قيمة المياه المحسوبة هنا.</li>
          <li>• التعريفة بتتحدّث بقرارات، والصفحة مبنية على المنشور في ٢٠٢٦. لو فاتورتك مختلفة، راجع شركة المياه عندك.</li>
          <li>• التسريب اللي جوه الحيطة أو تحت البلاط مش بيتقاس بالكوب؛ ده محتاج فحص.</li>
          <li>• الحاسبة بتفترض شهر {ar(30)} يوم عشان تقارن. لو دورتك {ar(28)} أو {ar(31)}، غيّر عدد الأيام فوق.</li>
        </ul>
      </section>

      {/* ── المصادر ─────────────────────────────────────────────── */}
      <section className="card p-4 md:p-5">
        <h2 className="font-display text-lg font-bold text-ink">المصادر</h2>
        <ul className="mt-3 space-y-3">
          {SOURCES.map((source) => (
            <li key={source.title} className="rounded-md border border-line bg-surface p-3">
              <p className="text-[12px] font-bold text-ink">{source.title}</p>
              <p className="mt-0.5 text-[11px] text-muted">{source.date}</p>
              <p className="mt-1 text-[11px] leading-6 text-muted">{source.what}</p>
              {source.url ? (
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-block break-all font-mono text-[10px] text-accent-strong hover:underline"
                  dir="ltr"
                >
                  {source.url}
                </a>
              ) : null}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] leading-6 text-muted">
          ملاحظة على الدقة: المصدرين المنشورين بيدوا نفس الشرائح، لكن مثال الحاسبة الرسمي عندهم بيعرض
          قيمة مياه {ar(175)} جنيه لـ{ar(35)} متر مكعب، وحساب الشرائح بيدّي{" "}
          {ar(formatNum(112.5, 1))}. الصفحة بتحسب الشرائح نفسها، فخد رقمها كحد أدنى لقيمة المياه، مش
          كفاتورة نهائية.
        </p>
      </section>

      <p className="text-[11px] leading-6 text-muted">
        بتدور على الحاسبات الهندسية؟{" "}
        <Link href="/calculators/" className="text-accent-strong hover:underline">
          المختبر التفاعلي
        </Link>{" "}
        فيه مانينج وفرويد والهدارات.
      </p>
    </div>
  );
}
