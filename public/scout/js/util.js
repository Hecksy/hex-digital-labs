// Small helpers shared by every screen. Pure functions only: no page access, so they can be tested in Node.

export const esc = (v) => String(v == null ? "" : v)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
export function uid() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  let s = "";
  for (const b of bytes) s += B64URL[b & 63];
  return s;
}

export function pad2(n) { return String(n).padStart(2, "0"); }
// Dates are kept as local calendar days ("2026-12-19") so "due today" means the scout's today.
export function todayISO(d) { const x = d || new Date(); return x.getFullYear() + "-" + pad2(x.getMonth() + 1) + "-" + pad2(x.getDate()); }
export function parseISO(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}
export function addDays(iso, n) { const d = parseISO(iso); if (!d) return ""; d.setDate(d.getDate() + n); return todayISO(d); }
export function daysBetween(a, b) { const da = parseISO(a), db = parseISO(b); return da && db ? Math.round((db - da) / 86400000) : null; }
export function weekStart(iso) { const d = parseISO(iso); if (!d) return ""; d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return todayISO(d); }

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export function niceDate(iso, today) {
  const d = parseISO(iso);
  if (!d) return "";
  const t = today || todayISO();
  const diff = daysBetween(t, iso);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return DAYS[d.getDay()];
  return MONTHS[d.getMonth()] + " " + d.getDate() + (d.getFullYear() !== parseISO(t).getFullYear() ? ", " + d.getFullYear() : "");
}
export function niceDateTime(ms) {
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return "";
  const h = d.getHours() % 12 || 12;
  return niceDate(todayISO(d)) + ", " + h + ":" + pad2(d.getMinutes()) + (d.getHours() < 12 ? " am" : " pm");
}
export function ago(ms, now) {
  const s = Math.max(0, Math.round(((now || Date.now()) - ms) / 1000));
  if (s < 45) return "just now";
  if (s < 3600) return Math.round(s / 60) + " min ago";
  if (s < 86400) return Math.round(s / 3600) + " h ago";
  const d = Math.round(s / 86400);
  return d + (d === 1 ? " day ago" : " days ago");
}

export function money(n, dp) {
  const v = Number(n);
  if (!Number.isFinite(v)) return "$0.00";
  const places = dp === undefined ? 2 : dp;
  const s = Math.abs(v).toFixed(places).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (v < 0 ? "-$" : "$") + s;
}

export function debounce(fn, ms) {
  let t = null;
  const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  d.cancel = () => clearTimeout(t);
  return d;
}

export const clip = (v, max) => String(v == null ? "" : v).trim().slice(0, max);
export function firstName(name) { return String(name || "").trim().split(/\s+/)[0] || ""; }

// Phone numbers: keep digits and a leading +, for tel: and sms: links.
export function telHref(phone) { const p = String(phone || "").replace(/[^\d+]/g, ""); return p.length >= 7 ? "tel:" + p : ""; }
export function smsHref(phone) { const p = String(phone || "").replace(/[^\d+]/g, ""); return p.length >= 7 ? "sms:" + p : ""; }
export function mailHref(email, subject, body) {
  const e = String(email || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return "";
  const q = [];
  if (subject) q.push("subject=" + encodeURIComponent(subject));
  if (body) q.push("body=" + encodeURIComponent(body));
  return "mailto:" + e + (q.length ? "?" + q.join("&") : "");
}
export function mapHref(lead) {
  const q = [lead.business, lead.address, lead.city].filter(Boolean).join(", ");
  return q ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q) : "";
}
