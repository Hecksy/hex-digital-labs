// Scout Hub rules and calculations. Pure functions (no page access) so they are tested in Node.
import { todayISO, addDays, daysBetween, weekStart, clip, firstName, uid } from "./util.js";
import { INDUSTRIES, DEMO_URLS, SITE_URL } from "./playbook-data.js";

export const STATUSES = [
  { id: "new", label: "New", scoutCanSet: true },
  { id: "contacted", label: "Contacted", scoutCanSet: true },
  { id: "demo_booked", label: "Demo booked", scoutCanSet: true },
  { id: "proposal", label: "Quoting", scoutCanSet: true },
  { id: "lost", label: "Not a fit", scoutCanSet: true },
  { id: "won", label: "Won", scoutCanSet: false }       // only HEX can mark a lead Won
];
export const TEMPS = [
  { id: "hot", label: "Hot", hint: "Wants a demo now" },
  { id: "warm", label: "Warm", hint: "Interested, follow up" },
  { id: "cold", label: "Cold", hint: "Left the link only" }
];
export const statusLabel = (id) => (STATUSES.find((s) => s.id === id) || STATUSES[0]).label;
export const tempLabel = (id) => (TEMPS.find((t) => t.id === id) || TEMPS[2]).label;
export const CLAIM_DAYS = 60;
export const OPEN_STATUSES = ["new", "contacted", "demo_booked", "proposal"];
export const isOpen = (l) => OPEN_STATUSES.includes(l.status);

export function newLead(fields, now) {
  const t = now || Date.now();
  return Object.assign({
    id: uid(), business: "", industry: "", city: "", address: "", contactName: "", contactRole: "", email: "", phone: "",
    bestTime: "", setup: "", pain: "", devices: "", temp: "cold", status: "new", nextStep: "", nextDate: "", notes: "",
    createdAt: t, updatedAt: t, serverAt: 0, deleted: false, wonAt: 0
  }, fields || {});
}
export function newActivity(leadId, kind, text, now) {
  const t = now || Date.now();
  return { id: uid(), leadId, kind, text: clip(text, 2000), at: t, serverAt: 0, deleted: false };
}

// What a lead needs before it can be saved. Returns an error message or "".
export function leadProblem(l) {
  if (!clip(l.business, 120)) return "Enter the business name.";
  if (!clip(l.city, 80)) return "Enter the town or city. It stops two scouts logging the same shop.";
  if (l.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(l.email).trim())) return "That email address does not look right.";
  return "";
}

// ---------- today, follow-ups, stale leads ----------
export function lastTouch(lead, acts) {
  let t = lead.updatedAt || lead.createdAt || 0;
  for (const a of acts || []) if (!a.deleted && a.at > t) t = a.at;
  return t;
}
export function actsByLead(acts) {
  const m = {};
  for (const a of Object.values(acts || {})) { if (a.deleted) continue; (m[a.leadId] = m[a.leadId] || []).push(a); }
  for (const k of Object.keys(m)) m[k].sort((x, y) => y.at - x.at);
  return m;
}
export const isDue = (l, today) => isOpen(l) && !!l.nextDate && l.nextDate <= today;
export const isOverdue = (l, today) => isOpen(l) && !!l.nextDate && l.nextDate < today;

// Your claim on a business runs 60 days from your last activity on it. This is an estimate: the server decides.
export function claimDaysLeft(lead, acts, now) {
  if (!isOpen(lead)) return null;
  const end = lastTouch(lead, acts) + CLAIM_DAYS * 86400000;
  return Math.ceil((end - (now || Date.now())) / 86400000);
}

const STOP_WORDS = /\b(the|inc|incorporated|ltd|limited|llc|enr|enrg|corp|corporation|co|company|and|et)\b/g;
// Same rule as the server: used only to warn about a duplicate before it is sent.
export function claimKey(business, city) {
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ");
  return norm(business).replace(STOP_WORDS, " ").replace(/[^a-z0-9]/g, "") + "|" + norm(city).replace(/[^a-z0-9]/g, "");
}
export function findOwnDuplicate(db, business, city, exceptId) {
  const k = claimKey(business, city);
  return liveLeads(db).find((l) => l.id !== exceptId && !l._blocked && claimKey(l.business, l.city) === k) || null;
}

export function liveLeads(db) { return Object.values(db.leads || {}).filter((l) => !l.deleted); }

export function todayView(db, now) {
  const today = todayISO(new Date(now || Date.now()));
  const leads = liveLeads(db).filter((l) => !l._blocked);
  const byLead = actsByLead(db.acts);
  const due = leads.filter((l) => isDue(l, today)).sort((a, b) => (a.nextDate < b.nextDate ? -1 : a.nextDate > b.nextDate ? 1 : a.business.localeCompare(b.business)));
  const dueIds = new Set(due.map((l) => l.id));
  const hot = leads.filter((l) => isOpen(l) && l.temp === "hot" && !dueIds.has(l.id)).sort((a, b) => b.updatedAt - a.updatedAt);
  const hotIds = new Set(hot.map((l) => l.id));
  const expiring = leads.filter((l) => {
    const left = claimDaysLeft(l, byLead[l.id], now);
    return left !== null && left <= 14 && !dueIds.has(l.id) && !hotIds.has(l.id);
  }).sort((a, b) => claimDaysLeft(a, byLead[a.id], now) - claimDaysLeft(b, byLead[b.id], now));
  const wk = weekStart(today);
  const weekMs = new Date(wk + "T00:00:00").getTime();
  const thisWeek = {
    logged: leads.filter((l) => l.createdAt >= weekMs).length,
    contacts: Object.values(db.acts || {}).filter((a) => !a.deleted && a.at >= weekMs && ["call", "visit", "email", "text"].includes(a.kind)).length,
    demos: leads.filter((l) => l.status === "demo_booked").length
  };
  return { today, due, hot, expiring, thisWeek, open: leads.filter(isOpen).length, won: leads.filter((l) => l.status === "won").length };
}

// ---------- the Leads list ----------
export const FILTERS = [
  { id: "open", label: "Open" }, { id: "due", label: "Follow-up due" }, { id: "hot", label: "Hot" },
  { id: "new", label: "New" }, { id: "contacted", label: "Contacted" }, { id: "demo_booked", label: "Demo booked" },
  { id: "proposal", label: "Quoting" }, { id: "won", label: "Won" }, { id: "lost", label: "Not a fit" }, { id: "all", label: "All" }
];
export function filterLeads(db, filterId, query, now) {
  const today = todayISO(new Date(now || Date.now()));
  const q = String(query || "").trim().toLowerCase();
  let list = liveLeads(db);
  switch (filterId) {
    case "open": if (!q) list = list.filter(isOpen); break;       // searching looks at everything, so a Won or closed lead can still be found
    case "due": list = list.filter((l) => isDue(l, today)); break;
    case "hot": list = list.filter((l) => isOpen(l) && l.temp === "hot"); break;
    case "all": break;
    default: list = list.filter((l) => l.status === filterId);
  }
  if (q) {
    list = list.filter((l) => [l.business, l.city, l.contactName, l.industry, l.phone, l.email, l.notes].join(" ").toLowerCase().includes(q));
  }
  const rank = { hot: 0, warm: 1, cold: 2 };
  return list.sort((a, b) => {
    const da = isDue(a, today) ? 0 : 1, dbb = isDue(b, today) ? 0 : 1;
    if (da !== dbb) return da - dbb;
    if (rank[a.temp] !== rank[b.temp]) return rank[a.temp] - rank[b.temp];
    return b.updatedAt - a.updatedAt;
  });
}

// ---------- pitch help for a lead ----------
export function industryMatch(name) {
  const n = String(name || "").toLowerCase();
  return INDUSTRIES.find((i) => i.name.toLowerCase() === n) || null;
}
export function pitchFor(lead) {
  const ind = industryMatch(lead.industry);
  if (!ind) return null;
  if (ind.demo) return { kind: "demo", match: ind.match, tier: ind.tier, pain: ind.pain, url: DEMO_URLS[ind.demo], text: "Ready to demo. Show them " + ind.match + " at " + DEMO_URLS[ind.demo].replace("https://", "") + "." };
  return { kind: "custom", match: ind.match, tier: ind.tier, pain: ind.pain, url: SITE_URL, text: "Pitch this as a custom build (" + ind.match + "). Do not promise a live demo today." };
}

// Fills [Business Name], [Owner Name], [Scout Name], [Scout Phone Number], [Industry] and [today / earlier].
export function fillTemplate(text, lead, user, opts) {
  const l = lead || {};
  const u = user || {};
  const when = (opts && opts.when) || "today";
  return String(text || "")
    .replace(/\[Business Name\]/g, l.business || "your business")
    .replace(/\[Owner Name\]/g, firstName(l.contactName) || "there")
    .replace(/\[Scout Name\]/g, u.name || "[your name]")
    .replace(/\[Scout Phone Number\]/g, u.phone || "[your phone]")
    .replace(/\[Industry\]/g, l.industry && !/something else/i.test(l.industry) ? l.industry.replace(/ &.*$/, "").toLowerCase() : "local shops")
    .replace(/\[today \/ earlier\]/g, when);
}

// ---------- pay (shown from the statement HEX pushes; the estimate is only a guide) ----------
export const DEFAULT_TERMS = { baseRatePct: 15, accelRatePct: 18, accelAfter: 4, stipend: 50, weeklyBonus: 250, weeklyBonusMin: 5, clawbackDays: 30 };
export function estimateSale(netAmount, nthSaleThisMonth, terms) {
  const T = Object.assign({}, DEFAULT_TERMS, terms || {});
  const net = Math.max(0, Math.round(Number(netAmount) * 100) || 0);
  const nth = Math.max(1, Math.floor(Number(nthSaleThisMonth) || 1));
  const rate = nth > T.accelAfter ? T.accelRatePct : T.baseRatePct;
  const commission = Math.round(net * rate / 100);
  const stipend = Math.round(T.stipend * 100);
  return { rate, commission: commission / 100, stipend: stipend / 100, total: (commission + stipend) / 100 };
}
// A statement is data from another program: check its shape before drawing it.
export function cleanStatement(raw) {
  if (!raw || typeof raw !== "object" || !raw.data || typeof raw.data !== "object") return null;
  const d = raw.data, n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const sale = (s) => ({
    client: clip(s && s.client, 120), closedDate: clip(s && s.closedDate, 10), net: n(s && s.net), rate: n(s && s.rate),
    commission: n(s && s.commission), stipend: n(s && s.stipend), payable: !(s && s.payable === false),
    clawed: !!(s && s.clawed), clawback: n(s && s.clawback), note: clip(s && s.note, 200)
  });
  return {
    updatedAt: n(raw.updatedAt), asOf: clip(d.asOf, 10),
    owed: n(d.owed != null ? d.owed : d.totals && d.totals.balance),
    month: { count: n(d.month && d.month.count), nextRate: n(d.month && d.month.nextRate) },
    week: { count: n(d.week && d.week.count), need: n(d.week && d.week.need) || 5, bonus: n(d.week && d.week.bonus), earned: !!(d.week && d.week.earned) },
    totals: Object.assign({ commission: 0, stipend: 0, bonus: 0, clawback: 0, adjustments: 0, paid: 0, balance: 0 }, ...[Object.keys(d.totals || {}).reduce((o, k) => { o[k] = n(d.totals[k]); return o; }, {})]),
    pending: Array.isArray(d.pending) ? d.pending.slice(0, 50).map((p) => ({ client: clip(p && p.client, 120), net: n(p && p.net) })) : [],
    sales: Array.isArray(d.sales) ? d.sales.slice(0, 500).map(sale) : [],
    nextPayout: clip(d.nextPayout, 10),
    terms: Object.assign({}, DEFAULT_TERMS, d.terms && typeof d.terms === "object" ? Object.keys(d.terms).reduce((o, k) => { if (k in DEFAULT_TERMS) o[k] = n(d.terms[k]); return o; }, {}) : {})
  };
}

// ---------- sync merge (pure, so the rules are tested) ----------
// Server copy wins unless this device has an unsent newer edit.
export function mergeLead(local, server) {
  if (!local) return Object.assign({}, server, { _dirty: false });
  if (local._dirty && local.updatedAt > server.updatedAt) return local;
  return Object.assign({}, server, { _dirty: false });
}
export function mergeActivity(local, server) {
  if (!local) return Object.assign({}, server, { _dirty: false });
  if (local._dirty && !server.deleted) return local;
  return Object.assign({}, server, { _dirty: false });
}
export function stripLocal(rec) {
  const out = {};
  for (const k of Object.keys(rec)) if (k[0] !== "_") out[k] = rec[k];
  return out;
}
export function dirtyCount(db) {
  return Object.values(db.leads || {}).filter((l) => l._dirty && !l._blocked).length + Object.values(db.acts || {}).filter((a) => a._dirty).length;
}
export { addDays, daysBetween };
