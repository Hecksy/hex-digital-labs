import { esc, ago } from "../util.js";
import { call } from "../api.js";
import { state, updateUser } from "../store.js";
import { status, syncNow } from "../sync.js";
import { dirtyCount } from "../logic.js";
import { platformName, isIos, isStandalone } from "../platform.js";
import { act, icon, toast, confirmDialog } from "./dom.js";
import { signOut } from "../session.js";

export function renderProfile(el) {
  const u = state.session.user, db = state.db;
  const unsent = dirtyCount(db);
  el.innerHTML = '<div class="page narrow"><header class="ph"><h1>Me</h1><p>' + esc(u.email) + "</p></header>" +
    '<section class="card"><h3>Your details</h3><p class="hint">Your name and phone are filled into your emails.</p><form id="pf" novalidate>' +
    '<label>Name<input name="name" value="' + esc(u.name) + '" maxlength="100" autocomplete="name"></label>' +
    '<label>Phone<input name="phone" type="tel" value="' + esc(u.phone) + '" maxlength="40" autocomplete="tel"></label><div class="err" id="pf-e"></div><button class="btn primary" type="submit">Save</button></form></section>' +
    '<section class="card"><h3>Sync</h3><p>' + (status.state === "offline" ? "Offline. Your work is safe on this device." : status.state === "error" ? "Last sync failed: " + esc(status.error) : db.lastSyncAt ? "Synced " + esc(ago(db.lastSyncAt)) + "." : "Not synced yet.") + "</p>" +
    (unsent ? '<p class="hint">' + unsent + " change" + (unsent === 1 ? "" : "s") + " waiting to send.</p>" : "") +
    '<button class="btn" data-act="me.sync">' + icon("cloud", "sm") + " Sync now</button><p class=\"hint\">Sign in on your phone and your computer with the same email and you get the same leads on both.</p></section>" +
    '<section class="card"><h3>Change password</h3><form id="pw" novalidate><label>Current password<input name="cur" type="password" autocomplete="current-password"></label>' +
    '<label>New password<input name="next" type="password" autocomplete="new-password"><span class="hint">At least 10 characters. This signs you out of your other devices.</span></label><div class="err" id="pw-e"></div><button class="btn" type="submit">Change password</button></form></section>' +
    (isIos() && !isStandalone() ? '<section class="card"><h3>Put it on your iPhone</h3><ol class="plain num"><li>Open this page in <b>Safari</b>.</li><li>Tap the Share button.</li><li>Tap <b>Add to Home Screen</b>, then Add.</li></ol><p class="hint">It then opens like a normal app and works offline.</p></section>' : "") +
    '<section class="card"><h3>About</h3><p class="hint">HEX Scout Hub · ' + esc(platformName()) + " · version " + esc(window.HEX_SCOUT_VERSION || "dev") + "</p>" +
    '<button class="btn danger" data-act="me.out">Sign out</button></section></div>';
  el.querySelector("#pf").addEventListener("submit", async (e) => {
    e.preventDefault(); const f = new FormData(e.target), box = el.querySelector("#pf-e"); box.textContent = "";
    try { const r = await call("profile", { token: state.session.token, body: { name: String(f.get("name") || "").trim(), phone: String(f.get("phone") || "").trim() } }); updateUser(r.user); toast("Saved"); } catch (ex) { box.textContent = ex.message; }
  });
  el.querySelector("#pw").addEventListener("submit", async (e) => {
    e.preventDefault(); const f = new FormData(e.target), box = el.querySelector("#pw-e"); box.textContent = "";
    if (!f.get("cur") || !f.get("next")) { box.textContent = "Fill in both boxes."; return; }
    try { await call("password", { token: state.session.token, body: { current: String(f.get("cur")), next: String(f.get("next")) } }); e.target.reset(); toast("Password changed"); } catch (ex) { box.textContent = ex.message; }
  });
}
act("me.sync", async () => { toast("Syncing..."); const ok = await syncNow(); toast(ok ? "Up to date" : status.error || "Could not sync", ok ? "" : "bad"); });
act("me.out", async () => {
  const n = dirtyCount(state.db);
  const warn = n ? "You have " + n + " change" + (n === 1 ? "" : "s") + " that have not reached HEX yet. Press Cancel and try Sync now first. If you sign out anyway they stay on this device and send the next time you sign in with this account." : "Everything is saved at HEX. You will need your email and password to sign back in.";
  if (await confirmDialog("Sign out?", warn, "Sign out", true)) signOut();
});
