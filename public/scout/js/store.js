// The scout's data on this device. Everything works from here, offline; sync.js copies it to and from the server.
import { uid } from "./util.js";
import { newLead, newActivity } from "./logic.js";

const SESSION_KEY = "hs:session";
const dbKey = (userId) => "hs:v1:db:" + userId;
const memory = {};                                           // used if the browser blocks storage
export const state = { session: null, db: null, memoryOnly: false };
const listeners = new Set();

function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { state.memoryOnly = true; return memory[k] === undefined ? null : memory[k]; } }
function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { state.memoryOnly = true; memory[k] = v; } }
function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { delete memory[k]; } }

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function notify() { listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); }

export function loadSession() {
  try { const s = JSON.parse(lsGet(SESSION_KEY) || "null"); state.session = s && s.token && s.user && s.user.id ? s : null; } catch (e) { state.session = null; }
  return state.session;
}
export function saveSession(session) { state.session = session; lsSet(SESSION_KEY, JSON.stringify(session)); }
export function updateUser(user) { if (state.session) { state.session.user = user; lsSet(SESSION_KEY, JSON.stringify(state.session)); notify(); } }
export function clearSession() { state.session = null; lsDel(SESSION_KEY); }

function emptyDb(userId) { return { v: 1, userId, leads: {}, acts: {}, since: 0, statement: null, lastSyncAt: 0, lastError: "" }; }
export function openDb(userId) {
  let db = null;
  try { db = JSON.parse(lsGet(dbKey(userId)) || "null"); } catch (e) { db = null; }
  if (!db || db.v !== 1 || db.userId !== userId) db = emptyDb(userId);
  db.leads = db.leads || {}; db.acts = db.acts || {};
  state.db = db;
  return db;
}
export function saveDb() { if (state.db) lsSet(dbKey(state.db.userId), JSON.stringify(state.db)); }
export function dropDb(userId) { lsDel(dbKey(userId)); if (state.db && state.db.userId === userId) state.db = null; }
export function change() { saveDb(); notify(); window.dispatchEvent(new Event("hs:changed")); }

// ----- edits (each marks the record unsent so sync.js pushes it) -----
export function saveLead(lead, now) {
  const t = now || Date.now();
  const prev = state.db.leads[lead.id];
  const next = Object.assign({}, prev || {}, lead, { updatedAt: Math.max(t, prev ? prev.updatedAt + 1 : 0), _dirty: true });
  if (next._blocked && (!prev || prev.business !== next.business || prev.city !== next.city)) delete next._blocked;   // re-try the claim after a rename
  state.db.leads[lead.id] = next;
  change();
  return next;
}
export function addLead(fields) {
  const l = newLead(fields);
  l._dirty = true;
  state.db.leads[l.id] = l;
  change();
  return l;
}
export function removeLead(id) {
  const l = state.db.leads[id];
  if (!l) return;
  if (!l.serverAt) { delete state.db.leads[id]; for (const a of Object.values(state.db.acts)) if (a.leadId === id) delete state.db.acts[a.id]; }
  else { state.db.leads[id] = Object.assign({}, l, { deleted: true, updatedAt: Math.max(Date.now(), l.updatedAt + 1), _dirty: true, _blocked: undefined }); }
  change();
}
export function logActivity(leadId, kind, text, now) {
  const a = newActivity(leadId, kind, text, now);
  a._dirty = true;
  state.db.acts[a.id] = a;
  const l = state.db.leads[leadId];
  if (l && l.status === "new" && kind !== "note" && kind !== "status") saveLead(Object.assign({}, l, { status: "contacted" }));   // saveLead calls change()
  else change();
  return a;
}
export function removeActivity(id) {
  const a = state.db.acts[id];
  if (!a) return;
  if (!a.serverAt) delete state.db.acts[id];
  else state.db.acts[id] = Object.assign({}, a, { deleted: true, _dirty: true });
  change();
}
export { uid };
