import { esc, ago } from "./util.js";
import { state, loadSession, saveSession, openDb, subscribe } from "./store.js";
import { syncNow, startAutoSync, status, onAuthLost } from "./sync.js";
import { dirtyCount } from "./logic.js";
import { getPlatform, platformName } from "./platform.js";
import { mountActions, icon, hexLogo } from "./ui/dom.js";
import { renderLogin } from "./ui/login.js";
import { renderToday } from "./ui/today.js";
import { renderLeads, refreshLeads } from "./ui/leads.js";
import { renderPlaybook } from "./ui/playbook.js";
import { renderPay } from "./ui/pay.js";
import { renderProfile } from "./ui/profile.js";
import { signOut, setSignedOutHandler } from "./session.js";

const root = document.getElementById("app");
mountActions(document.body);
let routeInfo = { name: "today" };

function parse(hash) {
  const p = String(hash || "").replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const [a, b, c] = p;
  if (a === "leads") return { name: "leads" };
  if (a === "lead" && b === "new") return { name: "leads", id: "new", mode: "new" };
  if (a === "lead" && b) return { name: "leads", id: b, mode: c === "edit" ? "edit" : "" };
  if (a === "playbook") return { name: "playbook", sec: b };
  if (a === "pay") return { name: "pay" };
  if (a === "me") return { name: "me" };
  return { name: "today" };
}

const NAV = [["today", "Today", "today"], ["leads", "Leads", "leads"], ["playbook", "Playbook", "book"], ["pay", "Pay", "pay"], ["me", "Me", "me"]];

function shell() {
  root.innerHTML = '<div class="shell"><header class="topbar">' + hexLogo(26) + '<b class="brand">HEX Scout Hub</b><span class="grow"></span><button class="pill" id="syncpill" data-act="sync.now" aria-live="polite"></button></header>' +
    '<nav class="nav" aria-label="Main">' + NAV.map(([k, lab, ic]) => '<a href="#/' + k + '" data-nav="' + k + '">' + icon(ic) + "<span>" + lab + "</span></a>").join("") + "</nav>" +
    '<main id="main" tabindex="-1"></main></div>';
  pill();
}

function pill() {
  const p = document.getElementById("syncpill"); if (!p || !state.db) return;
  const n = dirtyCount(state.db);
  let label, cls = "";
  if (status.state === "syncing") { label = "Syncing..."; cls = "busy"; }
  else if (status.state === "offline" || navigator.onLine === false) { label = n ? "Offline · " + n + " unsent" : "Offline"; cls = "warn"; }
  else if (status.state === "error") { label = "Sync problem"; cls = "bad"; }
  else if (n) { label = n + " unsent"; cls = "warn"; }
  else { label = state.db.lastSyncAt ? "Synced" : "Not synced"; cls = state.db.lastSyncAt ? "ok" : "warn"; }
  p.className = "pill " + cls; p.innerHTML = icon("cloud", "xs") + " " + esc(label);
  p.title = state.db.lastSyncAt ? "Last synced " + ago(state.db.lastSyncAt) : "Tap to sync";
}

function render() {
  if (!state.session || !state.db) return;
  routeInfo = parse(location.hash);
  const main = document.getElementById("main");
  document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("on", a.dataset.nav === routeInfo.name));
  switch (routeInfo.name) {
    case "leads": renderLeads(main, routeInfo); break;
    case "playbook": renderPlaybook(main, routeInfo.sec); break;
    case "pay": renderPay(main); break;
    case "me": renderProfile(main); break;
    default: renderToday(main);
  }
  if (routeInfo.name !== "leads") window.scrollTo(0, 0);
}

function typing() { const a = document.activeElement; return a && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && document.getElementById("main").contains(a); }
subscribe(() => {
  pill();
  if (!state.session || !state.db) return;
  const main = document.getElementById("main"); if (!main) return;
  if (document.querySelector(".overlay")) return;
  if (routeInfo.name === "leads") refreshLeads(main);
  else if ((routeInfo.name === "today" || routeInfo.name === "pay") && !typing()) { const y = window.scrollY; render(); window.scrollTo(0, y); }
});
window.addEventListener("hashchange", render);
window.addEventListener("online", pill);
window.addEventListener("offline", pill);

import { act } from "./ui/dom.js";
act("sync.now", () => syncNow());

function enter() {
  openDb(state.session.user.id);
  shell();
  if (!location.hash || location.hash === "#") location.hash = "#/today";
  render();
  startAutoSync();
  syncNow();
}
function showLogin(note) {
  root.innerHTML = "";
  renderLogin(root, (session) => { saveSession(session); enter(); }, note);
}
setSignedOutHandler((note) => showLogin(note));
onAuthLost(() => signOut("Your sign-in ran out. Please sign in again. Anything you added is safe on this device."));

function registerWorker() {
  if (getPlatform() !== "web" || !("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) return;
  navigator.serviceWorker.register("./sw.js").catch(() => { /* the app works without it, just not offline */ });
}

function boot() {
  const s = loadSession();
  if (s) enter(); else showLogin("");
  registerWorker();
  document.documentElement.dataset.platform = getPlatform();
  window.__scout = { state, platform: platformName() };
}
boot();
