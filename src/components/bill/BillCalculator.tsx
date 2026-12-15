"use client";

import { useMemo, useState } from "react";
import { NumberField } from "@/components/ui/NumberField";
import { ResultStat } from "@/components/ui/ResultStat";
import {
  RESIDENTIAL_TIERS,
  consumptionFromReadings,
  leakRateFromVolume,
  leakVolumes,
  waterBill,
  type Bill,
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

const tierLabel = (to: number | null) => (to === null ? `أكثر من ${ar(30)}` : `حتى ${ar(to)}`);

export function BillCalculator() {
  const [previous, setPrevious] = useState("");
  const [current, setCurrent] = useState("");
  const [days, setDays] = useState("30");

  const [leakMode, setLeakMode] = useState<LeakMode>("cup");
  const [volumeMl, setVolumeMl] = useState("");
  const [seconds, setSeconds] = useState("");
  const [rate, setRate] = useState("");

  const consumption = useMemo<Consumption | null>(() => {
    const result = consumptionFromReadings(toNumber(previous), toNumber(current), toNumber(days));
    return result.ok ? result.data : null;
  }, [previous, current, days]);

  const bill = useMemo<Bill | null>(() => {
    if (!consumption) return null;
    const result = waterBill(consumption.cubicMetres);
    return result.ok ? result.data : null;
  }, [consumption]);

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

    const base = consumption ? consumption.cubicMetres : 0;
    const before = waterBill(base);
    const after = waterBill(base + volumes.data.cubicMetresPerMonth);
    if (!before.ok || !after.ok) return null;

    return {
      rate: leakRate,
      ...volumes.data,
      monthlyCost: after.data.total - before.data.total,
      afterCubicMetres: base + volumes.data.cubicMetresPerMonth,
      afterTier: after.data.tierNumber,
      afterBill: after.data,
    };
  }, [leakRate, consumption]);

  const hasConsumption = consumption !== null;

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

        <p className="mt-3 rounded-md border border-line bg-surface-2 px-3 py-2 text-[11px] leading-6 text-muted">
          المعادلة: قراية الشهر ده ناقص قراية الشهر اللي فات، والفرق ده هو استهلاكك بالمتر المكعب.
          وبعدين بيتحوّل لترات بالضرب في ألف.
        </p>
      </section>

      {/* ── ٢) الفاتورة ─────────────────────────────────────────── */}
      <section className="card p-4 md:p-5">
        <h2 className="font-display text-lg font-bold text-ink">{ar(2)}) الاستهلاك ← قيمة المياه</h2>
        <p className="mt-1 text-[12px] leading-6 text-muted">
          الشرائح تصاعدية: كل شريحة بتحاسب أمتارها بس. أول {ar(10)} أمتار بسعر، واللي بعدهم بسعر أعلى.
          الحساب ده بيوريك كل شريحة لوحدها، عشان تشوف المتر الزيادة بيكلفك كام.
        </p>

        {bill && bill.slices.length > 0 ? (
          <>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] text-right text-sm" data-mobile="cards">
                <thead>
                  <tr className="border-b border-line text-[11px] font-bold text-muted">
                    <th className="px-3 py-2">الشريحة</th>
                    <th className="px-3 py-2">كام متر فيها</th>
                    <th className="px-3 py-2">سعر المتر</th>
                    <th className="px-3 py-2">التكلفة</th>
                  </tr>
                </thead>
                <tbody>
                  {bill.slices.map((slice) => (
                    <tr key={`${slice.from}-${slice.to}`} className="border-b border-line/70 last:border-0">
                      <td data-label="الشريحة" className="px-3 py-2.5 text-[12px] text-ink">
                        {tierLabel(slice.to)}
                      </td>
                      <td data-label="كام متر" className="num px-3 py-2.5 font-mono text-[12px] text-muted" dir="ltr">
                        {formatNum(slice.cubicMetres, 2)}
                      </td>
                      <td data-label="سعر المتر" className="num px-3 py-2.5 font-mono text-[12px] text-muted" dir="ltr">
                        {formatNum(slice.price, 2)} EGP
                      </td>
                      <td data-label="التكلفة" className="num px-3 py-2.5 font-mono text-[12px] text-ink" dir="ltr">
                        {formatNum(slice.cost, 2)} EGP
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <ResultStat label="قيمة استهلاك المياه" value={formatNum(bill.total, 2)} unit="جنيه" emphasis />
              <ResultStat label="سعر المتر الزيادة" value={formatNum(bill.marginalPrice, 2)} unit="جنيه/م³" />
              <ResultStat label="واقف في الشريحة" value={ar(bill.tierNumber)} unit={`من ${ar(RESIDENTIAL_TIERS.length)}`} />
            </div>

            <p className="mt-3 rounded-md border border-line bg-surface-2 px-3 py-2 text-[11px] leading-6 text-muted">
          المعادلة: أمتار كل شريحة مضروبة في سعر مترها، ومجموع الشرائح هو قيمة المياه. الجدول فوق
          بيوريك الضرب ده سطر سطر.
        </p>
          </>
        ) : (
          <p className="mt-4 rounded-md border border-dashed border-line bg-surface-2 px-4 py-6 text-center text-[12px] text-muted">
            اكتب القرايتين فوق، وهتلاقي هنا كل شريحة وكام جنيه.
          </p>
        )}

        <div className="mt-4 rounded-lg border border-majra-gold/40 bg-majra-gold/10 p-4">
          <h3 className="font-display text-[13px] font-bold text-ink">الرقم ده قيمة المياه بس، مش الفاتورة اللي بتوصل</h3>
          <p className="mt-1 text-[12px] leading-6 text-ink">
            الفاتورة النهائية بتضيف الصرف الصحي، والشركة بتحسبه على {ar(80)}٪ من حجم المياه في مثالها المنشور،
            وكمان رسوم ثابتة وضريبة قيمة مضافة. الحاسبة دي مش بتخترع نسب الإضافات: بتحسب قيمة المياه
            بالشرائح المنشورة بس، والفاتورة الحقيقية أعلى منها. رقمك النهائي من الشركة.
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
            label={hasConsumption ? "بيضيف على فاتورتك" : "قيمة المياه لوحده"}
            value={leak ? formatNum(leak.monthlyCost, 2) : "—"}
            unit="جنيه/شهر"
            emphasis
          />
        </div>

        {leak ? (
          <div className="mt-4 space-y-2 text-[12px] leading-7 text-ink">
            <p>
              • التسريب ده لوحده بياكل{" "}
              <span className="font-mono" dir="ltr">{formatNum(leak.cubicMetresPerMonth, 2)}</span> متر مكعب في الشهر،
              يعني <span className="font-mono" dir="ltr">{formatNum(leak.cubicMetresPerYear, 1)}</span> متر في السنة.
            </p>
            {hasConsumption ? (
              <p>
                • استهلاكك بعد التسريب بقى{" "}
                <span className="font-mono" dir="ltr">{formatNum(leak.afterCubicMetres, 2)}</span> متر مكعب،
                وواقف في الشريحة {ar(leak.afterTier)} — يعني المتر الجاي بيكلفك{" "}
                <span className="font-mono" dir="ltr">{formatNum(leak.afterBill.marginalPrice, 2)}</span> جنيه.
              </p>
            ) : (
              <p>
                • من غير قراية العداد، الرقم ده قيمة المياه اللي التسريب بياكلها لوحده. اكتب قرايتك فوق
                عشان تعرف هو بيضيف كام على فاتورتك إنت.
              </p>
            )}
            <p>
              • لو نفس الشهر اتكرر {ar(12)} مرة:{" "}
              <span className="font-mono" dir="ltr">{formatNum(leak.monthlyCost * 12, 2)}</span> جنيه في السنة من
              حنفية واحدة.
            </p>
          </div>
        ) : (
          <p className="mt-4 rounded-md border border-dashed border-line bg-surface-2 px-4 py-6 text-center text-[12px] text-muted">
            قِس الكوباية، وهتلاقي هنا كام لتر وكام جنيه في الشهر.
          </p>
        )}

        <p className="mt-3 rounded-md border border-line bg-surface-2 px-3 py-2 text-[11px] leading-6 text-muted">
          المعادلة: الحجم مقسوم على الزمن يدّي السرعة باللتر في الثانية، والسرعة مضروبة في ثواني اليوم
          وفي أيام الشهر ومقسومة على ألف تدّي المتر المكعب في الشهر.
        </p>
      </section>
    </div>
  );
}
