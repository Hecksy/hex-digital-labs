// Copies unsent changes to the server and pulls the newest copies back. Safe to call as often as you like.
import { call, ApiError } from "./api.js";
import { state, saveDb, change, notify, updateUser } from "./store.js";
import { mergeLead, mergeActivity, stripLocal } from "./logic.js";

export const status = { state: "idle", error: "", running: false };   // state: idle | syncing | offline | error | auth
const events = new EventTarget();
export const onAuthLost = (fn) => events.addEventListener("auth", fn);
function setStatus(s, err) { status.state = s; status.error = err || ""; notify(); }

let again = false;
export async function syncNow() {
  if (!state.session || !state.db) return false;
  if (status.running) { again = true; return false; }
  status.running = true; setStatus("syncing");
  const token = state.session.token;
  const db = state.db;
  try {
    for (let round = 0; round < 40; round++) {
      const dirtyLeads = Object.values(db.leads).filter((l) => l._dirty && !l._blocked).slice(0, 100);
      const dirtyActs = Object.values(db.acts).filter((a) => a._dirty).slice(0, 100);
      const sentLeads = new Map(dirtyLeads.map((l) => [l.id, l.updatedAt]));
      const sentActs = new Map(dirtyActs.map((a) => [a.id, a.serverAt + ":" + a.deleted + ":" + a.text]));
      const res = await call("sync", { token, body: { since: db.since, leads: dirtyLeads.map(stripLocal), activities: dirtyActs.map(stripLocal) } });

      const rejected = new Map((res.rejected || []).map((r) => [r.kind + ":" + r.id, r]));
      for (const [id, sentAt] of sentLeads) {
        const l = db.leads[id]; if (!l) continue;
        const rej = rejected.get("lead:" + id);
        if (rej) { l._dirty = false; l._blocked = rej.reason === "claimed" ? "claimed" : "invalid"; l._blockedDetail = rej.detail || ""; }
        else if (l.updatedAt === sentAt) l._dirty = false;       // not edited again while the request was out
      }
      for (const [id] of sentActs) {
        const a = db.acts[id]; if (!a) continue;
        const rej = rejected.get("activity:" + id);
        if (rej) { if (rej.reason === "no-lead") delete db.acts[id]; else a._dirty = false; }
        else if ((a.serverAt + ":" + a.deleted + ":" + a.text) === sentActs.get(id)) a._dirty = false;
      }
      let maxServer = 0;
      for (const s of res.leads || []) { db.leads[s.id] = mergeLead(db.leads[s.id], s); if (s.serverAt > maxServer) maxServer = s.serverAt; if (db.leads[s.id]._blocked && !db.leads[s.id]._dirty && s.serverAt) delete db.leads[s.id]._blocked; }
      for (const s of res.activities || []) { db.acts[s.id] = mergeActivity(db.acts[s.id], s); if (s.serverAt > maxServer) maxServer = s.serverAt; }
      // Drop anything the server says is deleted and that we have nothing left to say about.
      for (const [id, l] of Object.entries(db.leads)) if (l.deleted && !l._dirty) delete db.leads[id];
      for (const [id, a] of Object.entries(db.acts)) if (a.deleted && !a._dirty) delete db.acts[id];
      db.statement = res.statement || null;
      if (res.user) updateUser(res.user);
      db.since = res.more ? maxServer : Math.max(0, (res.now || Date.now()) - 120000);
      db.lastSyncAt = Date.now(); db.lastError = "";
      saveDb();
      const left = Object.values(db.leads).some((l) => l._dirty && !l._blocked) || Object.values(db.acts).some((a) => a._dirty);
      if (!res.more && !left) break;
      if (!res.more && left && round > 2) break;
    }
    change();
    setStatus("idle");
    return true;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) { setStatus("auth", e.message); events.dispatchEvent(new Event("auth")); return false; }
    if (e instanceof ApiError && e.offline) { db.lastError = e.message; saveDb(); setStatus("offline", e.message); return false; }
    db.lastError = e && e.message || "Sync failed"; saveDb();
    setStatus("error", db.lastError);
    return false;
  } finally {
    status.running = false;
    if (again) { again = false; setTimeout(syncNow, 500); }
  }
}

// Is this business already logged by another scout? true / false, or null if we can't tell (offline).
export async function checkClaim(business, city, id) {
  if (!state.session) return null;
  try { const r = await call("check", { token: state.session.token, body: { business, city, id }, timeout: 8000 }); return !!r.claimed; }
  catch (e) { return null; }
}

let timer = null, started = false, queued = null;
export function queueSync(ms) { clearTimeout(queued); queued = setTimeout(syncNow, ms || 2500); }
export function startAutoSync() {
  if (started) return; started = true;
  window.addEventListener("hs:changed", () => queueSync(2500));
  window.addEventListener("online", () => syncNow());
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") syncNow(); });
  timer = setInterval(() => { if (document.visibilityState === "visible" && navigator.onLine !== false) syncNow(); }, 60000);
}
export function stopAutoSync() { clearInterval(timer); clearTimeout(queued); started = false; }
