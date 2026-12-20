import { call } from "./api.js";
import { state, clearSession, dropDb, saveDb } from "./store.js";
import { stopAutoSync } from "./sync.js";
import { dirtyCount } from "./logic.js";

let onOut = () => {};
export const setSignedOutHandler = (fn) => { onOut = fn; };

// Ends this device's session. Unsent changes stay on the device; a clean copy is wiped so nothing lingers on a shared computer.
export async function signOut(note) {
  const token = state.session && state.session.token;
  const userId = state.session && state.session.user.id;
  stopAutoSync();
  if (token) { try { await call("logout", { token, timeout: 5000 }); } catch (e) { /* the server forgets old sessions on its own */ } }
  if (state.db && userId) { if (dirtyCount(state.db) === 0) dropDb(userId); else saveDb(); }
  clearSession();
  state.db = null;
  onOut(note || "");
}
