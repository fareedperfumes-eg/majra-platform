"use client";
import { useEffect, useState } from "react";
import { LocalBanner } from "./LocalBanner";
import { formatDateTimeAr } from "@/lib/format";
import {
  backup,
  getAccount,
  isSignedIn,
  recover,
  register,
  resetAccount,
  restore,
  sessionName,
  signIn,
  signOut,
  wipe,
  backupAgeDays,
  markBackup,
} from "@/lib/local";
import { ar } from "@/lib/ar";

type Mode = "register" | "login" | "recover" | "manage";

export function AccountPanel() {
  const [mode, setMode] = useState<Mode>("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [key, setKey] = useState("");
  const [msg, setMsg] = useState<{ kind: "ok" | "err" | "note"; text: string } | null>(null);
  const [freshKey, setFreshKey] = useState("");
  const [who, setWho] = useState({ signed: false, name: "", email: "", created: "" });
  const [busy, setBusy] = useState(false);
  const [importNote, setImportNote] = useState("");
  const [backupAge, setBackupAge] = useState<number | null>(null);

  const refresh = () => {
    const a = getAccount();
    setWho({
      signed: isSignedIn(),
      name: sessionName() || a?.name || "",
      email: a?.email || "",
      created: a?.createdAt || "",
    });
    setMode(a ? "login" : "register");
  };

  useEffect(() => {
    refresh();
    setBackupAge(backupAgeDays());
  }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await fn();
    } catch (e) {
      setMsg({ kind: "err", text: "حصل خطأ: " + (e instanceof Error ? e.message : String(e)) });
    } finally {
      setBusy(false);
    }
  };

  const doRegister = () =>
    run(async () => {
      if (name.trim().length < 2) {
        setMsg({ kind: "err", text: "اكتب اسم من حرفين على الأقل." });
        return;
      }
      if (pass.length < 8) {
        setMsg({ kind: "err", text: "كلمة السر ٨ حروف على الأقل." });
        return;
      }
      if (pass !== pass2) {
        setMsg({ kind: "err", text: "كلمتا السر مش متطابقتين." });
        return;
      }
      const { recoveryKey } = await register(name, email, pass);
      setFreshKey(recoveryKey);
      setMsg({ kind: "ok", text: "اتعمل الحساب المحلي. احفظ مفتاح الاسترجاع اللي تحت: مش هيتعرض تاني." });
      setPass("");
      setPass2("");
      refresh();
      setMode("manage");
    });

  const doLogin = () =>
    run(async () => {
      const ok = await signIn(pass);
      setMsg(ok ? { kind: "ok", text: "دخلت." } : { kind: "err", text: "كلمة السر غلط." });
      setPass("");
      refresh();
      if (ok) setMode("manage");
    });

  const doRecover = () =>
    run(async () => {
      if (pass.length < 8) {
        setMsg({ kind: "err", text: "كلمة السر الجديدة ٨ حروف على الأقل." });
        return;
      }
      const ok = await recover(key, pass);
      setMsg(
        ok
          ? { kind: "ok", text: "اتغيّرت كلمة السر بمفتاح الاسترجاع. المفتاح نفسه لسه صالح." }
          : { kind: "err", text: "مفتاح الاسترجاع غلط." },
      );
      setPass("");
      setKey("");
      refresh();
      if (ok) setMode("manage");
    });

  const download = () => {
    const blob = new Blob([backup()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `majra-local-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    markBackup();
    setBackupAge(0);
    setMsg({ kind: "ok", text: "نزّل ملف النسخة الاحتياطية." });
  };

  const field = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-ink";
  const labelCls = "mb-1 block text-[11px] font-bold text-muted";

  return (
    <div className="space-y-4">
      <LocalBanner what="الحساب هنا حساب محلي على المتصفح." />

      {who.signed ? (
        <div className="card p-4">
          <p className="text-[13px] font-bold text-ink">داخل باسم {who.name}</p>
          <p className="mt-1 text-[11px] leading-6 text-muted">
            {who.email ? who.email + " · " : ""}الحساب اتعمل في{" "}
            <span className="num">{formatDateTimeAr(who.created)}</span>
          </p>
          <button
            className="btn-primary mt-3"
            onClick={() => {
              signOut();
              refresh();
              setMsg({ kind: "note", text: "خرجت. الحساب والبيانات لسه على الجهاز." });
            }}
          >
            خروج
          </button>
        </div>
      ) : null}

      {!who.signed ? (
        <div className="card p-4">
          <div className="mb-3 flex flex-wrap gap-2 text-[11px]">
            {([
              ["register", "حساب جديد"],
              ["login", "دخول"],
              ["recover", "استرجاع بمفتاح"],
            ] as [Mode, string][]).map(([m, label]) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  setMsg(null);
                }}
                className={`rounded-md border px-3 py-1.5 font-bold ${
                  mode === m
                    ? "border-accent bg-accent-soft text-accent-strong"
                    : "border-line bg-surface text-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === "register" ? (
            <div className="space-y-3">
              <label className="block">
                <span className={labelCls}>الاسم</span>
                <input value={name} onChange={(e) => setName(e.target.value)} className={field} />
              </label>
              <label className="block">
                <span className={labelCls}>البريد (اختياري، مش بيتحقق منه)</span>
                <input value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr" className={field} />
              </label>
              <label className="block">
                <span className={labelCls}>كلمة السر</span>
                <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} dir="ltr" className={field} />
              </label>
              <label className="block">
                <span className={labelCls}>تأكيد كلمة السر</span>
                <input type="password" value={pass2} onChange={(e) => setPass2(e.target.value)} dir="ltr" className={field} />
              </label>
              <button className="btn-primary" disabled={busy} onClick={doRegister}>
                {busy ? "…" : "اعمل الحساب المحلي"}
              </button>
            </div>
          ) : null}

          {mode === "login" ? (
            <div className="space-y-3">
              <label className="block">
                <span className={labelCls}>كلمة السر</span>
                <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} dir="ltr" className={field} />
              </label>
              <button className="btn-primary" disabled={busy} onClick={doLogin}>
                {busy ? "…" : "دخول للحساب"}
              </button>
            </div>
          ) : null}

          {mode === "recover" ? (
            <div className="space-y-3">
              <label className="block">
                <span className={labelCls}>مفتاح الاسترجاع</span>
                <input
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  dir="ltr"
                  placeholder="XXXX-XXXX-XXXX-XXXX"
                  className={field + " font-mono"}
                />
              </label>
              <label className="block">
                <span className={labelCls}>كلمة السر الجديدة</span>
                <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} dir="ltr" className={field} />
              </label>
              <button className="btn-primary" disabled={busy} onClick={doRecover}>
                {busy ? "…" : "غيّر كلمة السر"}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {freshKey ? (
        <div className="card border-accent/50 p-4">
          <p className="text-[12px] font-bold text-ink">مفتاح الاسترجاع (بيتعرض مرة واحدة)</p>
          <p
            dir="ltr"
            className="mt-2 select-all rounded-md bg-surface-2 px-3 py-2 text-center font-mono text-[15px] font-bold tracking-wider text-accent-strong"
          >
            {freshKey}
          </p>
          <p className="mt-2 text-[11px] leading-6 text-muted">
            من غيره مفيش طريقة ترجّع الحساب: مفيش بريد استرجاع ولا خادم. لو ضاع، الحل الوحيد إنك تعمل
            حساب جديد على نفس الجهاز.
          </p>
        </div>
      ) : null}

      {msg ? (
        <p
          className={`text-[12px] leading-6 ${
            msg.kind === "ok" ? "text-accent-strong" : msg.kind === "err" ? "text-red-600" : "text-muted"
          }`}
        >
          {msg.text}
        </p>
      ) : null}

      <div className="card p-4">
        <p className="text-[12px] font-bold text-ink">النسخة الاحتياطية</p>
        {backupAge === null || backupAge >= 7 ? (
          <p className="mt-2 rounded-md border border-accent/40 bg-accent-soft px-3 py-2 text-[11px] leading-6 text-ink">
            <span className="font-bold">تنبيه نسخة احتياطية:</span>{" "}
            {backupAge === null
              ? "معملتش نسخة احتياطية على الجهاز ده لحد الآن."
              : `آخر نسخة كانت من ${ar(backupAge)} يوم.`}{" "}
            خد نسخة دلوقتي — ده تنبيه مش نسخ تلقائي: المتصفح ما بينسخش نفسه لوحده، والنسخ التلقائي
            محتاج خادم.
          </p>
        ) : null}
        <p className="mt-1 text-[11px] leading-6 text-muted">
          بتنزّل كل بياناتك المحلية في ملف JSON واحد (الحساب، التسجيل، مواضع الفيديو، نتائج الامتحانات،
          محتوى المدرّس، إعدادات الأدمن). الاسترجاع بيقرا نفس الملف ويرجّع المفاتيح المعروفة بس.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="btn-primary" onClick={download}>
            نزّل نسخة
          </button>
          <button
            className="rounded-md border border-line bg-surface px-3 py-2 text-[12px] font-bold text-ink"
            onClick={() => {
              const input = document.createElement("input");
              input.type = "file";
              input.accept = "application/json,.json";
              input.onchange = async () => {
                const f = input.files?.[0];
                if (!f) return;
                const text = await f.text();
                const r = restore(text);
                setImportNote(`${f.name} · ${ar(text.length)} حرف · ${r.ok ? `اترجعت ${ar(r.keys)} مجموعة` : r.error}`);
                setMsg(
                  r.ok
                    ? { kind: "ok", text: `اترجعت ${ar(r.keys)} مجموعة بيانات.` }
                    : { kind: "err", text: r.error || "فشل الاسترجاع." },
                );
                refresh();
              };
              input.click();
            }}
          >
            استرجع من ملف
          </button>
        </div>
        {importNote ? <p className="mt-2 text-[10px] text-muted">آخر ملف: {importNote}</p> : null}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
          <button
            className="rounded-md border border-line bg-surface px-3 py-2 text-[12px] font-bold text-ink"
            onClick={() => {
              if (!confirm("هيتشال الحساب المحلي وبياناته من الجهاز. متأكد؟")) return;
              resetAccount();
              refresh();
              setMsg({ kind: "note", text: "اتشال الحساب المحلي." });
            }}
          >
            امسح الحساب
          </button>
          <button
            className="rounded-md border border-red-300 bg-surface px-3 py-2 text-[12px] font-bold text-red-600"
            onClick={() => {
              if (!confirm("هيتشال كل شيء محلي: الحساب والتسجيل والنتائج ومحتوى المدرّس. متأكد؟")) return;
              wipe();
              refresh();
              setMsg({ kind: "note", text: "اتشال كل البيانات المحلية." });
            }}
          >
            امسح كل البيانات المحلية
          </button>
        </div>
      </div>
    </div>
  );
}
