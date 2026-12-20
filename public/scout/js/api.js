// Talks to the HEX Scout server (hexdigitallabs.com/api/scout). Every call has a time limit and a plain-English error.
const DEFAULT_BASE = "https://hexdigitallabs.com/api/scout";

export function apiBase() {
  try {
    const o = localStorage.getItem("hs:api");              // testing only
    if (o && /^https?:\/\/[^\s]+$/.test(o)) return o.replace(/\/+$/, "");
  } catch (e) { /* storage blocked: use the normal address */ }
  const h = location.hostname;
  if (h === "hexdigitallabs.com" || h === "www.hexdigitallabs.com") return location.origin + "/api/scout";
  return DEFAULT_BASE;
}

export class ApiError extends Error {
  constructor(message, status, offline) { super(message); this.status = status || 0; this.offline = !!offline; }
}

export async function call(route, opts) {
  const o = opts || {};
  const ctl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), o.timeout || 25000) : null;
  const headers = { "Content-Type": "application/json" };
  if (o.token) headers.Authorization = "Bearer " + o.token;
  let res;
  try {
    res = await fetch(apiBase() + "/" + route, {
      method: o.method || "POST", headers, signal: ctl ? ctl.signal : undefined,
      body: (o.method || "POST") === "GET" ? undefined : JSON.stringify(o.body || {})
    });
  } catch (e) {
    throw new ApiError("Can't reach HEX right now. Your work is saved on this device and will sync when you have signal.", 0, true);
  } finally { if (timer) clearTimeout(timer); }
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  if (!res.ok || !data || data.ok === false) {
    const msg = data && data.error ? data.error : res.status >= 500 ? "HEX's server had a problem. Try again in a minute." : "Something went wrong (" + res.status + ").";
    throw new ApiError(msg, res.status, false);
  }
  return data;
}
