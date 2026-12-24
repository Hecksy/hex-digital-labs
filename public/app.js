// HEX Digital Labs home page: the drawing at the top, the app picker, the question form and the owner's settings box.

// Quotes go to this Google Apps Script (see scripts/google-apps-script.gs). If it's blank, the form opens an email instead.
const WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbyRUZ1YqKWhsC5GmG0dzQIMZhhinh75lktkz5rsEVqrE_bHFF7b8Nye3_WUcAHxcFsF/exec";
const CONTACT_EMAIL = "hello@hexdigitallabs.com";
const DRAFT_KEY = "hex_digital_labs_ask_draft_v4";
const LOCAL_CFG_KEY = "hex_digital_labs_site_config_v1";
const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
// Only plain http(s) links may ever reach an href (blocks javascript:, data: and so on)
function safeHttpUrl(u) {
  u = String(u || "").trim();
  return u.length <= 500 && /^https?:\/\/[^\s<>"']+$/i.test(u) ? u : "";
}

// Links to parts of the old home page still land somewhere sensible.
(function () {
  const old = { demos: "ready", deals: "ready", pricing: "ready", faq: "questions", process: "custom", "the-lab": "custom" }, h = location.hash.slice(1);
  if (h === "why-hex") location.replace("/compare/");
  else if (Object.prototype.hasOwnProperty.call(old, h)) location.replace("#" + old[h]);
})();

/* ---------- The drawing that turns into an app ---------- */
(function () {
  const dev = document.querySelector(".dev-in"), range = $("cut"), name = $("biz");
  const TRADES = {
    garage: { light: "#b45309", dark: "#e9a13b", go: "New job", jobs: [["Front brakes, F-150", "9:00"], ["Oil change, Civic", "10:30"], ["Winter tires, Rogue", "1:00"]] },
    groomer: { light: "#0f766e", dark: "#3bb5a5", go: "Check in a pet", jobs: [["Full groom, Milo", "9:00"], ["Nail trim, Bella", "10:15"], ["First visit, Olive", "1:00"]] },
    bakery: { light: "#b3315f", dark: "#e08aa6", go: "New order", jobs: [["Birthday cake, two tier", "10:00"], ["Dinner rolls, 3 dozen", "11:30"], ["Cake tasting for two", "2:00"]] },
    yard: { light: "#3f7a2c", dark: "#8dbd74", go: "New visit", jobs: [["Mow and trim, Pine St", "8:30"], ["Hedges, Oak Ave", "11:00"], ["Fall cleanup, Main St", "2:00"]] }
  };
  let trade = "garage", moving = true;
  function cut(v) { dev.style.setProperty("--cut", v + "%"); }
  function draw() {
    const t = TRADES[trade], light = document.documentElement.getAttribute("data-theme") === "light", n = name.value.trim() || "Your business";
    dev.style.setProperty("--acc", light ? t.light : t.dark);
    dev.style.setProperty("--on", light ? "#fff" : "#0a1220");
    dev.querySelectorAll(".skin").forEach((s) => {
      s.querySelector(".ini").textContent = Array.from(n)[0].toUpperCase();
      s.querySelector(".nm").textContent = n;
      s.querySelector(".go").textContent = t.go;
      s.querySelectorAll(".job").forEach((j, i) => { j.querySelector("b").textContent = t.jobs[i][0]; j.querySelector("time").textContent = t.jobs[i][1]; });
    });
    document.querySelectorAll("[data-trade]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.trade === trade)));
  }
  document.querySelectorAll("[data-trade]").forEach((b) => b.addEventListener("click", () => { trade = b.dataset.trade; draw(); }));
  name.addEventListener("input", draw);
  range.addEventListener("input", () => { moving = false; cut(range.value); });
  document.addEventListener("hextheme", draw);
  cut(range.value);
  draw();
  // A small nudge on arrival, so people can tell it slides
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const from = performance.now() + 900;
    requestAnimationFrame(function step(now) {
      if (!moving) return;
      const k = Math.max(0, Math.min(1, (now - from) / 2400)), v = 50 + 13 * Math.sin(k * Math.PI * 2);
      range.value = v; cut(v);
      if (k < 1) requestAnimationFrame(step);
    });
  }
})();

/* ---------- Ready-made apps: pick your trade ---------- */
let shown = "gt"; // garage, with a team
(function () {
  let kind = "g", size = "t";
  function show() {
    shown = kind === "s" ? "s" : kind + size;
    $("size-pick").hidden = kind === "s";
    document.querySelectorAll("[data-app]").forEach((p) => { p.hidden = p.dataset.app !== shown; });
    document.querySelectorAll("[data-kind]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === kind)));
    document.querySelectorAll("[data-size]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.size === size)));
  }
  document.querySelectorAll("[data-kind]").forEach((b) => b.addEventListener("click", () => { kind = b.dataset.kind; show(); }));
  document.querySelectorAll("[data-size]").forEach((b) => b.addEventListener("click", () => { size = b.dataset.size; show(); }));
})();

/* ---------- The question form ---------- */
// "pick" is what your sheet and Command Center see, so keep those names. Prices match each app's own page; "deal" matches /deals.js.
const APPS = {
  wrenchflow: { name: "WrenchFlow", pick: "WrenchFlow Shop Suite", price: "$1,800 to $2,200", deal: "wrenchflow", now: "$1,300 to $1,600", spots: "the first 2 to 3 shops", ask: "How many bays and mechanics do you have? What do you use now?" },
  "wrenchflow-solo": { name: "WrenchFlow SOLO", pick: "WrenchFlow SOLO", price: "$499", deal: "solo", now: "$349", spots: "the first 5 SOLO buyers", solo: true, ask: "Do you drive to customers, or do they come to you? What do you use now?" },
  pawflow: { name: "PawFlow", pick: "PawFlow Salon Suite", price: "$1,300 to $1,600", deal: "pawflow", now: "$1,000 to $1,250", spots: "the first 2 to 3 salons", ask: "How many tables or daycare runs, and how many staff? What do you use now?" },
  "pawflow-solo": { name: "PawFlow SOLO", pick: "PawFlow SOLO", price: "$499", deal: "solo", now: "$349", spots: "the first 5 SOLO buyers", solo: true, ask: "Do you drive to customers, or do they come to you? What do you use now?" },
  salonhub: { name: "SalonHub", pick: "SalonHub Salon Suite", price: "$1,200 to $1,500", deal: "salonhub", now: "$950 to $1,200", spots: "the first 2 to 3 salons", ask: "How many chairs and stylists do you have? A counter PC, a tablet, or both?" }
};
const form = $("quote-form"), which = $("q-which"), device = $("q-device"), notes = $("q-notes"), statusEl = $("quote-status"), sendBtn = $("quote-submit-btn");
let ask = "unsure", siteConfig = {};
const dealOn = (k) => !window.HEX_DEALS || window.HEX_DEALS[k] !== false;
const isBoth = () => device.value === "Android and Windows";

function drawForm() {
  const app = ask === "ready" ? APPS[which.value] : null;
  document.querySelectorAll("[data-ask]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.ask === ask)));
  $("which-box").hidden = !app;
  $("device-box").hidden = !(app && app.solo);
  $("notes-label").textContent = app ? "Tell us about your business" : "What's slowing you down?";
  notes.placeholder = app ? app.ask : "We write every order on paper and lose half of them";
  let line = "";
  if (app && app.solo && isBoth()) line = "$599 for a phone and a laptop together.";
  else if (app) line = dealOn(app.deal) ? `${app.now} for ${app.spots}, then ${app.price}. We'll tell you if a spot is open.` : `${app.price}, paid once.`;
  $("which-price").textContent = line;
}
function setAsk(next, app) {
  ask = next;
  if (app) which.value = app;
  statusEl.textContent = "";
  drawForm();
  saveDraft();
}
const FIELDS = ["name", "business", "email", "phone", "notes"];
function saveDraft() {
  const d = { ask: ask, which: which.value, device: device.value };
  FIELDS.forEach((f) => { d[f] = form.elements[f].value; });
  store.set(DRAFT_KEY, d);
}
function loadDraft() {
  const d = store.get(DRAFT_KEY);
  if (!d) return;
  FIELDS.forEach((f) => { if (typeof d[f] === "string") form.elements[f].value = d[f]; });
  if (["custom", "ready", "unsure"].includes(d.ask)) ask = d.ask;
  if (APPS[d.which]) which.value = d.which;
  if (Array.from(device.options).some((o) => o.value === d.device)) device.value = d.device;
}
document.querySelectorAll("[data-ask]").forEach((b) => b.addEventListener("click", () => setAsk(b.dataset.ask)));
document.querySelectorAll("[data-ask-for]").forEach((a) => a.addEventListener("click", () => (a.dataset.askFor === "custom" ? setAsk("custom") : setAsk("ready", a.dataset.askFor))));
form.addEventListener("input", () => { drawForm(); saveDraft(); });
document.addEventListener("hexdeals", drawForm);

function readForm() {
  const app = ask === "ready" ? APPS[which.value] : null, val = (f) => form.elements[f].value.trim(), both = app && app.solo && isBoth();
  return {
    action: "submitQuote", name: val("name"), business: val("business"), email: val("email"), phone: val("phone"),
    startingPoint: app ? app.pick : ask === "custom" ? "Custom app from scratch" : "Not sure yet",
    platforms: app && app.solo ? device.value : "Not asked",
    addons: "None", carePlan: "Not asked",
    estimateRange: !app ? "To be quoted" : both ? "$599 CAD" : app.price + " CAD" + (dealOn(app.deal) ? ` (founding deal ${app.now})` : ""),
    notes: val("notes"), submittedAt: new Date().toISOString()
  };
}
function mailto(q) {
  const body = `Name: ${q.name}\nBusiness: ${q.business || "N/A"}\nEmail: ${q.email}\nPhone: ${q.phone || "N/A"}\n\nLooking for: ${q.startingPoint}\nRuns on: ${q.platforms}\nPrice: ${q.estimateRange}\n\n${q.notes}`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Quote request: " + (q.business || q.name))}&body=${encodeURIComponent(body)}`;
}
function say(text, kind) { statusEl.textContent = text; statusEl.className = "say " + (kind || ""); }
function paintSend(busy) { sendBtn.disabled = busy || !!siteConfig.paused; sendBtn.textContent = busy ? "Sending..." : siteConfig.paused ? "Paused" : "Send it"; }

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (siteConfig.paused) return say(siteConfig.pauseMessage || "We're not taking new requests right now.", "err");
  if (!form.reportValidity()) return;
  const q = readForm();
  if (!WEBHOOK_URL) { location.href = mailto(q); return say("Opening your email app with everything filled in.", "ok"); }
  paintSend(true);
  say("");
  let result = null; // null means the server couldn't be reached, or answered with something unreadable
  try {
    const res = await fetch(WEBHOOK_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(q) });
    const json = res.ok ? await res.json().catch(() => null) : null;
    if (json && typeof json.ok === "boolean") result = json;
  } catch (err) { result = null; }
  paintSend(false);
  if (result && result.ok) {
    store.del(DRAFT_KEY);
    form.hidden = true;
    $("quote-done").hidden = false;
    $("quote-done").focus();
  } else if (result) {
    let msg = result.error || "That didn't send.";
    if (/^Request failed/.test(msg)) msg += " If it keeps failing, email " + CONTACT_EMAIL + ".";
    say(msg, "err");
  } else {
    location.href = mailto(q);
    say("We couldn't reach our server, so we're opening your email app with everything filled in instead.");
  }
});
$("quote-again").addEventListener("click", () => { notes.value = ""; $("quote-done").hidden = true; form.hidden = false; notes.focus(); });

/* ---------- Site settings: paused or not, and the booking calendar ---------- */
function applySiteConfig(cfg) {
  siteConfig = Object.assign({}, siteConfig, cfg || {});
  siteConfig.bookingUrl = safeHttpUrl(siteConfig.bookingUrl);
  $("pause-banner").hidden = !siteConfig.paused;
  if (siteConfig.pauseMessage) $("pause-msg").textContent = siteConfig.pauseMessage;
  paintSend(false);
  document.querySelectorAll(".booking-link").forEach((a) => {
    a.href = siteConfig.bookingUrl || "#quote";
    if (siteConfig.bookingUrl) { a.target = "_blank"; a.rel = "noopener noreferrer"; } else { a.removeAttribute("target"); a.removeAttribute("rel"); }
  });
}
document.querySelectorAll(".booking-link").forEach((a) => a.addEventListener("click", () => {
  if (siteConfig.bookingUrl) return; // the calendar opens instead
  if (!notes.value.trim()) { notes.value = "I'd like to book a free 15-minute call. Days and times that work for me: "; saveDraft(); }
  setTimeout(() => { notes.focus({ preventScroll: true }); notes.setSelectionRange(notes.value.length, notes.value.length); }, 60);
}));
async function loadSiteConfig() {
  const cached = store.get(LOCAL_CFG_KEY);
  if (cached) applySiteConfig(cached);
  const take = (cfg) => { if (cfg && typeof cfg === "object" && Object.keys(cfg).length && !cfg.error) { applySiteConfig(cfg); store.set(LOCAL_CFG_KEY, siteConfig); } };
  try { const r = await fetch("/site-config.json", { cache: "no-store" }); if (r.ok) take(await r.json()); } catch (e) {}
  if (!WEBHOOK_URL) return;
  try { const r = await fetch(WEBHOOK_URL + "?action=getConfig&t=" + Date.now(), { cache: "no-store" }); if (r.ok) take(await r.json()); } catch (e) {} // the live settings win
}

/* ---------- The owner's settings box: 5 taps on the name at the bottom, or #hex-admin ---------- */
const box = $("admin-modal"), adminSay = $("admin-status");
// The sheet expects every one of these numbers back, so they're sent along unchanged even though the site no longer shows them.
const KEEP = { starterMin: 350, starterMax: 500, scratchMin: 450, scratchMax: 750, addonWin: 100, addonCloud: 120, addonLabels: 150, addonShopify: 200, addonQuickbooks: 200, careStandard: 40, carePro: 75 };
function openAdmin() {
  $("adm-pin").value = "";
  $("adm-paused").checked = !!siteConfig.paused;
  $("adm-pause-msg").value = siteConfig.pauseMessage || "";
  $("adm-booking-url").value = siteConfig.bookingUrl || "";
  adminSay.textContent = "";
  box.hidden = false;
  $("adm-booking-url").focus();
}
function closeAdmin() {
  $("adm-pin").value = "";
  box.hidden = true;
  if (location.hash === "#hex-admin") history.replaceState(null, "", location.pathname + location.search);
}
$("admin-close-btn").addEventListener("click", closeAdmin);
box.addEventListener("click", (e) => { if (e.target === box) closeAdmin(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !box.hidden) closeAdmin(); });
let taps = 0, tapTimer;
$("admin-secret-trigger").addEventListener("click", () => {
  clearTimeout(tapTimer);
  if (++taps >= 5) { taps = 0; openAdmin(); } else tapTimer = setTimeout(() => { taps = 0; }, 2200);
});
const checkAdminHash = () => { if (location.hash === "#hex-admin") openAdmin(); };
window.addEventListener("hashchange", checkAdminHash);
$("admin-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pin = $("adm-pin").value.trim(), next = {};
  $("adm-pin").value = "";
  Object.keys(KEEP).forEach((k) => { const n = Number(siteConfig[k]); next[k] = siteConfig[k] != null && isFinite(n) ? n : KEEP[k]; });
  next.paused = $("adm-paused").checked;
  next.pauseMessage = $("adm-pause-msg").value.trim();
  next.bookingUrl = $("adm-booking-url").value.trim();
  const tell = (t, k) => { adminSay.textContent = t; adminSay.className = "say " + (k || ""); };
  if (next.bookingUrl && !safeHttpUrl(next.bookingUrl)) return tell("The booking link has to start with https://", "err");
  const btn = $("admin-save-btn");
  btn.disabled = true; btn.textContent = "Saving...";
  try {
    const res = await fetch(WEBHOOK_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action: "updateConfig", pin: pin, config: next }) });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || "That didn't save.");
    applySiteConfig(next);
    store.set(LOCAL_CFG_KEY, siteConfig);
    tell("Saved. Everyone sees it now.", "ok");
  } catch (err) { tell(err.message || "That didn't save.", "err"); }
  btn.disabled = false; btn.textContent = "Save";
});

/* ---------- Start ---------- */
loadDraft();
(function () { // arriving from an app's page: /?ask=wrenchflow#quote
  let a = "";
  try { a = new URLSearchParams(location.search).get("ask") || ""; } catch (e) {}
  if (a === "custom") setAsk("custom");
  else if (Object.prototype.hasOwnProperty.call(APPS, a)) setAsk("ready", a);
  else return;
  try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
})();
drawForm();
applySiteConfig({});
loadSiteConfig();
checkAdminHash();
