import { parseCsvLine } from "./csv.mjs";
export const BASE = (process.env.DEPLOY_BASE || "https://fareedperfumes-eg.github.io/majra-platform").replace(/\/$/, "");
export const PAGES = parseCsvLine(process.env.DEPLOY_PAGES || "/,/map/,/series/gw-s1-e4/,/curriculum/,/series/gw-s1-e1/")
  .map((s) => s.trim())
  .filter(Boolean);
export function localPath(root, page) {
  const rel = page.replace(/^\//, "").replace(/\/$/, "");
  return rel ? `${root}/${rel}/index.html` : `${root}/index.html`;
}
export async function fetchPage(page, timeoutMs = 20000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(`${BASE}${page}?cb=${Date.now()}`, { signal: ctrl.signal, redirect: "follow" });
    return { status: r.status, text: await r.text(), headers: Object.fromEntries(r.headers) };
  } catch (e) {
    return { status: 0, text: "", error: String(e && e.message ? e.message : e) };
  } finally {
    clearTimeout(t);
  }
}
