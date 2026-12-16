"use client";

import { useMemo, useState } from "react";
import { NumberField } from "@/components/ui/NumberField";
import { ResultStat } from "@/components/ui/ResultStat";
import {
  OFFICIAL_POINTS,
  consumptionFromReadings,
  leakCost,
  leakRateFromVolume,
  leakVolumes,
  waterValue,
  type Consumption,
} from "@/lib/bill";
import { formatNum } from "@/lib/format";
import { ar } from "@/lib/ar";

type LeakMode = "cup" | "rate";

const EXAMPLE = {
  previous: "120.5",
  current: "138.2",
  days: "30",
  volumeMl: "200",
  seconds: "60",
};

const toNumber = (raw: string) => (raw.trim() === "" ? Number.NaN : Number(raw));

export function BillCalculator() {
  const [previous, setPrevious] = useState("");
  const [current, setCurrent] = useState("");
  const [days, setDays] = useState("30");
  const [price, setPrice] = useState("");

  const [leakMode, setLeakMode] = useState<LeakMode>("cup");
  const [volumeMl, setVolumeMl] = useState("");
  const [seconds, setSeconds] = useState("");
  const [rate, setRate] = useState("");

  const consumptionResult = useMemo(
    () => consumptionFromReadings(toNumber(previous), toNumber(current), toNumber(days)),
    [previous, current, days],
  );
  const consumption = useMemo<Consumption | null>(
    () => (consumptionResult.ok ? consumptionResult.data : null),
    [consumptionResult],
  );
  // رسالة مفهومة بدل شرطة سايبة: بتظهر لما القرايتين مكتوبين والنتيجة مش سليمة.
  const consumptionError =
    !consumptionResult.ok && previous.trim() !== "" && current.trim() !== ""
      ? (consumptionResult.errors[0]?.message ?? null)
      : null;

  const priceValue = useMemo<number | null>(() => {
    const value = toNumber(price);
    return Number.isFinite(value) && value >= 0 ? value : null;
  }, [price]);

  const waterCost = useMemo<number | null>(() => {
    if (!consumption || priceValue === null) return null;
    const result = waterValue(consumption.cubicMetres, priceValue);
    return result.ok ? result.data.cost : null;
  }, [consumption, priceValue]);

  const leakRate = useMemo<number | null>(() => {
    if (leakMode === "rate") {
      const value = toNumber(rate);
      return Number.isFinite(value) && value >= 0 ? value : null;
    }
    const result = leakRateFromVolume(toNumber(volumeMl), toNumber(seconds));
    return result.ok ? result.data.litresPerSecond : null;
  }, [leakMode, rate, volumeMl, seconds]);

  const leak = useMemo(() => {
    if (leakRate === null) return null;
    const volumes = leakVolumes(leakRate);
    if (!volumes.ok) return null;

    const money = priceValue === null ? null : leakCost(volumes.data, priceValue);

    return {
      rate: leakRate,
      ...volumes.data,
      monthlyMoney: money && money.ok ? money.data.monthly : null,
      annualMoney: money && money.ok ? money.data.annual : null,
    };
  }, [leakRate, priceValue]);

  return (
    <div className="space-y-6">
      {/* ── ١) قراية العداد ─────────────────────────────────────── */}
      <section className="card p-4 md:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-lg font-bold text-ink">{ar(1)}) قرايتين من العداد</h2>
          <button
            type="button"
            onClick={() => {
              setPrevious(EXAMPLE.previous);
              setCurrent(EXAMPLE.current);
              setDays(EXAMPLE.days);
            }}
            className="rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-bold text-accent-strong transition-colors hover:border-line-strong"
          >
            مثال جاهز
          </button>
        </div>
        <p className="mt-1 text-[12px] leading-6 text-muted">
          هات العداد واقرأ الرقم اللي على وشه. القراية بالمتر المكعب. لو فيه أرقام حمرا، دي كسور المتر
          (لترات) وبتتحاسب عليها الشركة ككسر، فاكتب القراية كاملة بالكسور.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <NumberField
            id="bill-previous"
            label="قراية الشهر اللي فات"
            unit="m³"
            value={previous}
            onChange={setPrevious}
            min="0"
          />
          <NumberField
            id="bill-current"
            label="قراية الشهر ده"
            unit="m³"
            value={current}
            onChange={setCurrent}
            min="0"
          />
          <NumberField
            id="bill-days"
            label="عدد الأيام بين القرايتين"
            unit="يوم"
            value={days}
            onChange={setDays}
            step="1"
            min="1"
            hint={`لو الفاتورة ${ar(30)} يوم سيبها زي ما هي`}
          />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <ResultStat
            label="الاستهلاك"
            value={consumption ? formatNum(consumption.cubicMetres, 2) : "—"}
            unit="m³"
            emphasis
          />
          <ResultStat
            label="في اليوم"
            value={consumption ? formatNum(consumption.litresPerDay, 0) : "—"}
            unit="لتر/يوم"
          />
          <ResultStat
            label="في اليوم بالمتر"
            value={consumption ? formatNum(consumption.cubicMetresPerDay, 3) : "—"}
            unit="m³/يوم"
          />
        </div>

        {consumptionError ? (
          <p
            role="alert"
            className="mt-3 rounded-md border border-line bg-surface-2 px-3 py-2 text-[12px] leading-6 text-ink"
          >
            {consumptionError}
          </p>
        ) : null}

        <p className="mt-3 rounded-md border border-line bg-surface-2 px-3 py-2 text-[11px] leading-6 text-muted">
          المعادلة: قراية الشهر ده ناقص قراية الشهر اللي فات، والفرق ده هو استهلاكك بالمتر المكعب.
          وبعدين بيتحوّل لترات بالضرب في ألف.
        </p>
        <p className="mt-2 text-[11px] leading-6 text-muted">
          لازم تكون القرايتين من فترتين على بُعد شهر تقريبًا. والمتوسط اليومي بيتحسب على عدد الأيام
          اللي إنت كتبته (الافتراضي {ar(30)} يوم)، فلو الفترة أطول أو أقصر غيّره.
        </p>
      </section>

      {/* ── ٢) الفلوس ───────────────────────────────────────────── */}
      <section className="card p-4 md:p-5">
        <h2 className="font-display text-lg font-bold text-ink">{ar(2)}) الاستهلاك ← فلوس</h2>
        <p className="mt-1 text-[12px] leading-6 text-muted">
          مفيش سعر ميه ثابت في الصفحة دي، لأن سعر المتر بيتغيّر بالشرائح ونوع النشاط وقطر العداد
          وعدد الوحدات. اكتب سعر المتر اللي إنت بتدفعه من فاتورتك، والقيمة بتتحسب عليه — والرقم ده
          تقديري على سعرك، مش فاتورة الشركة.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <NumberField
            id="bill-price"
            label="سعر المتر عندك"
            unit="جنيه/م³"
            value={price}
            onChange={setPrice}
            min="0"
            step="0.01"
            hint="من فاتورتك: بند المياه بس (من غير صرف ورسوم) ÷ عدد الأمتار. ده متوسط تقديري، مش سعر المتر الزيادة."
          />
          <ResultStat
            label="قيمة المياه على سعرك"
            value={waterCost === null ? "—" : formatNum(waterCost, 2)}
            unit="جنيه"
            emphasis
          />
        </div>

        {waterCost === null ? (
          <p className="mt-3 rounded-md border border-dashed border-line bg-surface-2 px-4 py-4 text-[12px] leading-6 text-muted">
            اكتب سعر المتر فوق، وهتلاقي هنا قيمة المياه. ولو مش عارف سعرك، تحت فيه أرقام الحاسبة
            الرسمية للشركة، وفي آخر الصفحة رابطها بتدّيك تقدير الشركة.
          </p>
        ) : null}

        <p className="mt-3 rounded-md border border-line bg-surface-2 px-3 py-2 text-[11px] leading-6 text-muted">
          المعادلة: قيمة المياه = الاستهلاك بالمتر المكعب × سعر المتر اللي إنت كتبته.
        </p>

        <div className="mt-5">
          <h3 className="font-display text-[13px] font-bold text-ink">
            أرقام مقاسة من حاسبة الشركة القابضة الرسمية
          </h3>
          <p className="mt-1 text-[11px] leading-6 text-muted">
            المدخلات في كل سطر: منزلي سكني · عداد {ar(formatNum(0.5, 1))} بوصة · وحدة واحدة · مخدوم
            بالصرف. القراءة يوم {ar(15)} ديسمبر {ar(2026)}، نسخة الحاسبة{" "}
            <span dir="ltr" className="font-mono">1.2.8</span>. دي نقاط اتقرأت من الحاسبة، مش جدول
            شرائح.
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[420px] text-right text-sm" data-mobile="cards">
              <thead>
                <tr className="border-b border-line text-[11px] font-bold text-muted">
                  <th className="px-3 py-2">الاستهلاك</th>
                  <th className="px-3 py-2">قيمة المياه</th>
                  <th className="px-3 py-2">إجمالي الفاتورة</th>
                </tr>
              </thead>
              <tbody>
                {OFFICIAL_POINTS.map((point) => (
                  <tr key={point.cubicMetres} className="border-b border-line/70 last:border-0">
                    <td data-label="الاستهلاك" className="num px-3 py-2.5 text-[12px] text-ink" dir="ltr">
                      {formatNum(point.cubicMetres, 0)} m³
                    </td>
                    <td data-label="قيمة المياه" className="num px-3 py-2.5 text-[12px] text-muted" dir="ltr">
                      {formatNum(point.water, 2)} EGP
                    </td>
                    <td data-label="إجمالي الفاتورة" className="num px-3 py-2.5 text-[12px] text-muted" dir="ltr">
                      {point.total === null ? "—" : `${formatNum(point.total, 2)} EGP`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] leading-6 text-muted">
            لاحظ إن الرقم بيقفز بعد {ar(30)} متر: {ar(30)} متر = {formatNum(102.25, 2)} جنيه، و
            {ar(35)} متر = {formatNum(175, 2)} جنيه. الشرائح مش خط مستقيم، ومحاولة تخمينها من برّه
            بتدّي رقم غلط.
          </p>
        </div>

        <div className="mt-4 rounded-lg border border-majra-gold/40 bg-majra-gold/10 p-4">
          <h3 className="font-display text-[13px] font-bold text-ink">الرقم ده قيمة المياه، مش الفاتورة</h3>
          <p className="mt-1 text-[12px] leading-6 text-ink">
            الفاتورة فيها كمان الصرف الصحي، ومقابل استدامة الخدمة، والرسم التنظيمي، والضريبة، وأحيانًا
            فرق تقريب. في مثال الحاسبة الرسمية لـ{ar(35)} متر، المياه {formatNum(175, 2)} جنيه
            والإجمالي {formatNum(332.5, 2)} جنيه. رقمك النهائي من الشركة.
          </p>
        </div>
      </section>

      {/* ── ٣) التسريب ──────────────────────────────────────────── */}
      <section className="card p-4 md:p-5">
        <h2 className="font-display text-lg font-bold text-ink">{ar(3)}) الحنفية اللي بتنقط</h2>
        <p className="mt-1 text-[12px] leading-6 text-muted">
          أسهل قياس من غير أجهزة: حُط كوب أو زجاجة تحت النقط، وشغّل ساعة الموبايل، وسجّل كام مل
          اتملوا في كام ثانية. الحساب بيحوّل ده لشهر.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="طريقة قياس التسريب"
            className="inline-flex rounded-md border border-line bg-surface-2 p-1"
          >
            {(
              [
                ["cup", "قِست بالكوب"],
                ["rate", "عندي الرقم باللتر/ث"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setLeakMode(value)}
                aria-pressed={leakMode === value}
                className={`rounded px-3 py-1.5 text-xs font-bold transition-colors ${
                  leakMode === value ? "bg-brand text-on-brand" : "text-muted hover:text-ink"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setLeakMode("cup");
              setVolumeMl(EXAMPLE.volumeMl);
              setSeconds(EXAMPLE.seconds);
            }}
            className="rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-bold text-accent-strong transition-colors hover:border-line-strong"
          >
            مثال: {ar(200)} مل في دقيقة
          </button>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {leakMode === "cup" ? (
            <>
              <NumberField
                id="leak-volume"
                label="الحجم اللي اتلم"
                unit="مل"
                value={volumeMl}
                onChange={setVolumeMl}
                min="0"
                hint={`الكوباية الصغيرة غالبًا ${ar(200)} مل، والكبيرة ${ar(300)}`}
              />
              <NumberField
                id="leak-seconds"
                label="الزمن"
                unit="ثانية"
                value={seconds}
                onChange={setSeconds}
                min="1"
                hint={`دقيقة = ${ar(60)} ثانية`}
              />
            </>
          ) : (
            <NumberField
              id="leak-rate"
              label="سرعة التسريب"
              unit="لتر/ثانية"
              value={rate}
              onChange={setRate}
              min="0"
              step="0.01"
            />
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          <ResultStat label="سرعة التسريب" value={leak ? formatNum(leak.rate, 4) : "—"} unit="لتر/ث" />
          <ResultStat label="في اليوم" value={leak ? formatNum(leak.litresPerDay, 0) : "—"} unit="لتر" />
          <ResultStat label="في الشهر" value={leak ? formatNum(leak.cubicMetresPerMonth, 2) : "—"} unit="m³" emphasis />
          <ResultStat
            label="على سعرك"
            value={leak && leak.monthlyMoney !== null ? formatNum(leak.monthlyMoney, 2) : "—"}
            unit="جنيه/شهر"
            emphasis={leak !== null && leak.monthlyMoney !== null}
          />
        </div>

        {leak ? (
          <div className="mt-4 space-y-2 text-[12px] leading-7 text-ink">
            <p>
              • التسريب ده لوحده بياكل{" "}
              <span className="font-mono" dir="ltr">{formatNum(leak.cubicMetresPerMonth, 2)}</span> متر مكعب في الشهر،
              يعني <span className="font-mono" dir="ltr">{formatNum(leak.cubicMetresPerYear, 1)}</span> متر في السنة.
            </p>
            {leak.monthlyMoney !== null ? (
              <p>
                • على سعر المتر اللي كتبته ({formatNum(priceValue ?? 0, 2)} جنيه)، التسريب بيكلفك{" "}
                <span className="font-mono" dir="ltr">{formatNum(leak.monthlyMoney, 2)}</span> جنيه في الشهر،
                و<span className="font-mono" dir="ltr">{formatNum(leak.annualMoney ?? 0, 2)}</span> جنيه في السنة
                على نفس الحجم السنوي (الشهر محسوب {ar(30)} يوم والسنة {ar(365)}، فالسنة مش الشهر ×{" "}
                {ar(12)}). وده تقديري: لو التسريب نقلك لشريحة أعلى، التكلفة الفعلية ممكن تختلف.
              </p>
            ) : (
              <p>
                • الفلوس محتاجة سعر المتر بتاعك. اكتبه في القسم التاني فوق، وهتلاقي هنا كام جنيه في
                الشهر بيسيل من الحنفية.
              </p>
            )}
          </div>
        ) : (
          <p className="mt-4 rounded-md border border-dashed border-line bg-surface-2 px-4 py-6 text-center text-[12px] text-muted">
            قِس الكوباية، وهتلاقي هنا كام لتر وكام متر مكعب في الشهر.
          </p>
        )}

        <p className="mt-3 rounded-md border border-line bg-surface-2 px-3 py-2 text-[11px] leading-6 text-muted">
          المعادلة: الحجم مقسوم على الزمن يدّي السرعة باللتر في الثانية، والسرعة مضروبة في ثواني اليوم
          وفي أيام الشهر ومقسومة على ألف تدّي المتر المكعب في الشهر.
        </p>
        <p className="mt-2 text-[11px] leading-6 text-muted">
          الحساب بيفترض إن التسريب مستمر بنفس المعدل على مدار الشهر والسنة. لو الحنفية بتفتح وتقفل،
          اللي بيسيل فعلًا أقل من الرقم ده.
        </p>
      </section>
    </div>
  );
}
