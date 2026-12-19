"use client";
/**
 * الوضع المحلي: كل ما في هذا الملف بيحفظ على جهاز الزائر (localStorage) ومفيش خادم.
 * الحساب هنا حساب محلي: كلمة السر بتتحوّل لبصمة PBKDF2-SHA256 بملح عشوائي،
 * ومفتاح الاسترجاع بيتحفظ بصمته بس. مفيش بريد بيتعاد، ومفيش استرجاع عن طريق السيرفر.
 */
export const K = {
  account: "majra:local:account",
  session: "majra:local:session",
  enroll: "majra:local:enroll",
  video: "majra:local:video",
  exam: "majra:local:exam",
  lectures: "majra:local:lectures",
  admin: "majra:local:admin",
  lessons: "majra:completed-lessons",
} as const;

export type LocalAccount = {
  name: string;
  email: string;
  salt: string;
  hash: string;
  recoverySalt: string;
  recoveryHash: string;
  createdAt: string;
};

export type ExamRecord = {
  ts: string;
  total: number;
  correct: number;
  items: { t: string; tt: string; ok: boolean }[];
};

export type LocalLecture = { id: string; title: string; topic: string; body: string; createdAt: string };
export type LocalQuestion = {
  id: string;
  text: string;
  options: string[];
  answer: number;
  explain: string;
  topic: string;
  createdAt: string;
};
export type LocalTeacher = { lectures: LocalLecture[]; questions: LocalQuestion[] };
export type LocalSubscription = {
  id: string;
  student: string;
  plan: string;
  start: string;
  end: string;
  status: "نشط" | "ملغي";
};
export type LocalAdmin = {
  published: Record<string, boolean>;
  subscriptions: LocalSubscription[];
};

import { ITER } from "./local-constants";
export { ITER, BACKUP_REMINDER_DAYS } from "./local-constants";
/** بعد كام يوم من غير نسخة احتياطية يظهر التنبيه. */

export function readJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

const enc = new TextEncoder();

function toB64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

export function randomSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toB64(bytes.buffer);
}

export async function derive(password: string, saltB64: string): Promise<string> {
  const salt = Uint8Array.from(atob(saltB64), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: ITER, hash: "SHA-256" }, key, 256);
  return toB64(bits);
}

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function makeRecoveryKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const chars = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]);
  return [chars.slice(0, 4), chars.slice(4, 8), chars.slice(8, 12), chars.slice(12, 16)].map((g) => g.join("")).join("-");
}

export function getAccount(): LocalAccount | null {
  return readJSON<LocalAccount | null>(K.account, null);
}

export function isSignedIn(): boolean {
  const s = readJSON<{ name: string; at: string } | null>(K.session, null);
  return Boolean(s && getAccount());
}

export function sessionName(): string {
  return readJSON<{ name: string } | null>(K.session, null)?.name ?? "";
}

export async function register(name: string, email: string, password: string): Promise<{ recoveryKey: string }> {
  const salt = randomSalt();
  const hash = await derive(password, salt);
  const recoverySalt = randomSalt();
  const recoveryKey = makeRecoveryKey();
  const recoveryHash = await derive(recoveryKey, recoverySalt);
  const account: LocalAccount = {
    name: name.trim(),
    email: email.trim(),
    salt,
    hash,
    recoverySalt,
    recoveryHash,
    createdAt: new Date().toISOString(),
  };
  writeJSON(K.account, account);
  writeJSON(K.session, { name: account.name, at: new Date().toISOString() });
  return { recoveryKey };
}

export async function signIn(password: string): Promise<boolean> {
  const a = getAccount();
  if (!a) return false;
  const hash = await derive(password, a.salt);
  if (hash !== a.hash) return false;
  writeJSON(K.session, { name: a.name, at: new Date().toISOString() });
  return true;
}

export function signOut(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(K.session);
  } catch {}
}

export async function recover(recoveryKey: string, newPassword: string): Promise<boolean> {
  const a = getAccount();
  if (!a) return false;
  const key = recoveryKey.trim().toUpperCase();
  const hash = await derive(key, a.recoverySalt);
  if (hash !== a.recoveryHash) return false;
  const salt = randomSalt();
  const next = await derive(newPassword, salt);
  writeJSON(K.account, { ...a, salt, hash: next });
  writeJSON(K.session, { name: a.name, at: new Date().toISOString() });
  return true;
}

export function resetAccount(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(K.account);
    window.localStorage.removeItem(K.session);
  } catch {}
}

/* ---------- التسجيل في الكورسات ---------- */
export function enrolled(): string[] {
  return readJSON<string[]>(K.enroll, []);
}

export function isEnrolled(id: string): boolean {
  return enrolled().includes(id);
}

export function setEnrolled(id: string, on: boolean): string[] {
  const list = enrolled().filter((x) => x !== id);
  if (on) list.push(id);
  writeJSON(K.enroll, list);
  return list;
}

/* ---------- الدروس المكتملة ---------- */
export function completedLessons(): string[] {
  return readJSON<string[]>(K.lessons, []);
}

export function toggleLesson(slug: string): string[] {
  const list = completedLessons();
  const next = list.includes(slug) ? list.filter((x) => x !== slug) : [...list, slug];
  writeJSON(K.lessons, next);
  return next;
}

/* ---------- موضع الفيديو ---------- */
export type VideoSpot = { t: number; at: string; dur: number };
export function videoSpots(): Record<string, VideoSpot> {
  return readJSON<Record<string, VideoSpot>>(K.video, {});
}
export function saveVideoSpot(file: string, t: number, dur: number): void {
  const all = videoSpots();
  all[file] = { t: Math.max(0, Math.floor(t)), dur: Math.floor(dur || 0), at: new Date().toISOString() };
  writeJSON(K.video, all);
}
export function clearVideoSpot(file: string): void {
  const all = videoSpots();
  delete all[file];
  writeJSON(K.video, all);
}

/* ---------- نتائج الامتحانات ---------- */
export function examHistory(): ExamRecord[] {
  return readJSON<ExamRecord[]>(K.exam, []);
}
export function pushExam(rec: ExamRecord): ExamRecord[] {
  const all = [rec, ...examHistory()].slice(0, 60);
  writeJSON(K.exam, all);
  return all;
}

export type TopicStat = { t: string; tt: string; correct: number; total: number; pct: number; verdict: string };
export function weakness(min = 3): { stats: TopicStat[]; rounds: number; answered: number; correct: number } {
  const all = examHistory();
  const map = new Map<string, { tt: string; correct: number; total: number }>();
  for (const r of all) {
    for (const it of r.items) {
      const cur = map.get(it.t) ?? { tt: it.tt || it.t, correct: 0, total: 0 };
      cur.correct += it.ok ? 1 : 0;
      cur.total += 1;
      map.set(it.t, cur);
    }
  }
  const stats: TopicStat[] = [...map.entries()].map(([t, v]) => {
    const pct = v.total ? Math.round((v.correct / v.total) * 100) : 0;
    const verdict = v.total < min ? "محتاج أسئلة أكتر" : pct < 50 ? "ضعيف" : pct < 75 ? "متوسط" : "قوي";
    return { t, tt: v.tt, correct: v.correct, total: v.total, pct, verdict };
  });
  stats.sort((a, b) => (a.total >= min && b.total >= min ? a.pct - b.pct : b.total - a.total));
  const answered = stats.reduce((n, s) => n + s.total, 0);
  const correct = stats.reduce((n, s) => n + s.correct, 0);
  return { stats, rounds: all.length, answered, correct };
}

/* ---------- المدرّس ---------- */
export function teacher(): LocalTeacher {
  return readJSON<LocalTeacher>(K.lectures, { lectures: [], questions: [] });
}
export function saveTeacher(v: LocalTeacher): void {
  writeJSON(K.lectures, v);
}

/* ---------- الأدمن ---------- */
export function admin(): LocalAdmin {
  return readJSON<LocalAdmin>(K.admin, { published: {}, subscriptions: [] });
}
export function saveAdmin(v: LocalAdmin): void {
  writeJSON(K.admin, v);
}

/* ---------- نسخة احتياطية ---------- */
export function backup(): string {
  const out: Record<string, unknown> = { v: 1, at: new Date().toISOString(), data: {} };
  const data = out.data as Record<string, unknown>;
  if (typeof window !== "undefined") {
    for (const key of Object.values(K)) {
      const raw = window.localStorage.getItem(key);
      if (raw) data[key] = JSON.parse(raw);
    }
  }
  return JSON.stringify(out, null, 2);
}

export function restore(json: string): { ok: boolean; keys: number; error?: string } {
  let parsed: { v?: number; data?: Record<string, unknown> };
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, keys: 0, error: "الملف مش JSON صالح." };
  }
  const data = parsed?.data;
  if (!data || typeof data !== "object") return { ok: false, keys: 0, error: "الملف مفيهوش حقل data." };
  const allowed = new Set<string>(Object.values(K));
  let n = 0;
  for (const [key, value] of Object.entries(data)) {
    if (!allowed.has(key)) continue;
    writeJSON(key, value);
    n += 1;
  }
  if (!n) return { ok: false, keys: 0, error: "مفيش مفاتيح معروفة في الملف." };
  return { ok: true, keys: n };
}

export function wipe(): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of Object.values(K)) window.localStorage.removeItem(key);
  } catch {}
}

/* ---------- تنبيه النسخة الاحتياطية ---------- */
export const BACKUP_KEY = "majra:local:lastBackup";

export function markBackup(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BACKUP_KEY, new Date().toISOString());
  } catch {}
}

export function backupAgeDays(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BACKUP_KEY);
    if (!raw) return null;
    const t = new Date(raw).getTime();
    if (Number.isNaN(t)) return null;
    return Math.floor((Date.now() - t) / 86400000);
  } catch {
    return null;
  }
}
