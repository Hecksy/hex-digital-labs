// ============================================================
// HEX DIGITAL LABS — CONFIG (Zero-Cost Stack)
// ============================================================
// Paste your deployed Google Apps Script Web App URL here:
const WEBHOOK_URL = "https://script.google.com/macros/s/AKfycbyRUZ1YqKWhsC5GmG0dzQIMZhhinh75lktkz5rsEVqrE_bHFF7b8Nye3_WUcAHxcFsF/exec";

// Fallback business email when WEBHOOK_URL is blank:
const CONTACT_EMAIL = "hello@hexdigitallabs.com";

const DRAFT_KEY = "hex_digital_labs_quote_draft_v3";
const LOCAL_CFG_KEY = "hex_digital_labs_site_config_v1";

// Only plain http(s) URLs may ever reach an href (blocks javascript:, data:, etc.)
function safeHttpUrl(u) {
  u = String(u || "").trim();
  return u.length <= 500 && /^https?:\/\/[^\s<>"']+$/i.test(u) ? u : "";
}

const DEFAULT_CONFIG = {
  paused: false,
  pauseMessage: "We are currently at capacity for new custom builds. Check back soon or reach out to reserve a spot in the next build window.",
  starterMin: 350,
  starterMax: 500,
  scratchMin: 450,
  scratchMax: 750,
  addonWin: 100,
  addonCloud: 120,
  addonLabels: 150,
  addonShopify: 200,
  addonQuickbooks: 200,
  careStandard: 40,
  carePro: 75,
  bookingUrl: ""
};

let siteConfig = Object.assign({}, DEFAULT_CONFIG);

// Ready-made apps in the quote form. "deal" matches the switches in /deals.js. Keep prices the same as each app's own page.
const READY = {
  "WrenchFlow Shop Suite": { price: "$1,800–$2,200", low: 1800, high: 2200, deal: "wrenchflow", dealPrice: "$1,300–$1,600", spots: "first 2–3 shops", care: "$65–$95 a month" },
  "PawFlow Salon Suite": { price: "$1,300–$1,600", low: 1300, high: 1600, deal: "pawflow", dealPrice: "$1,000–$1,250", spots: "first 2–3 salons", care: "$65–$95 a month" },
  "SalonHub Salon Suite": { price: "$1,200–$1,500", low: 1200, high: 1500, deal: "salonhub", dealPrice: "$950–$1,200", spots: "first 2–3 salons", care: "$65–$95 a month" },
  "WrenchFlow SOLO": { price: "$499", low: 499, high: 499, both: 599, solo: true, deal: "solo", dealPrice: "$349", spots: "first 5 SOLO buyers", care: "$99 a year" },
  "PawFlow SOLO": { price: "$499", low: 499, high: 499, both: 599, solo: true, deal: "solo", dealPrice: "$349", spots: "first 5 SOLO buyers", care: "$99 a year" }
};
const dealOn = (k) => !window.HEX_DEALS || window.HEX_DEALS[k] !== false;

// ============================================================
// 0. Mobile Navigation Toggle
// ============================================================
const navToggle = document.getElementById("nav-toggle");
const primaryNav = document.getElementById("primary-nav");
if (navToggle && primaryNav) {
  navToggle.addEventListener("click", () => {
    const isOpen = primaryNav.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });
  primaryNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      primaryNav.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  });
}

// ============================================================
// 1. Apply Live Site Config (Pricing, Pause State & Booking URL)
// ============================================================
const form = document.getElementById("quote-form");
const baseSelect = document.getElementById("q-base");
const careSelect = document.getElementById("q-care");
const estBuildEl = document.getElementById("est-build");
const estDepositEl = document.getElementById("est-deposit");
const estCareEl = document.getElementById("est-care");
const estItemsEl = document.getElementById("est-items");
const statusEl = document.getElementById("quote-status");
const submitBtn = document.getElementById("quote-submit-btn");

function applySiteConfig(cfg) {
  siteConfig = Object.assign({}, DEFAULT_CONFIG, cfg || {});
  siteConfig.bookingUrl = safeHttpUrl(siteConfig.bookingUrl);

  const sMin = Number(siteConfig.starterMin) || 350;
  const sMax = Number(siteConfig.starterMax) || 500;
  const cMin = Number(siteConfig.scratchMin) || 450;
  const cMax = Number(siteConfig.scratchMax) || 750;
  const stdCare = Number(siteConfig.careStandard) || 40;
  const proCare = Number(siteConfig.carePro) || 75;

  const starterStr = `$${sMin}–$${sMax} CAD`;
  const whichStarter = document.getElementById("price-which-starter");
  const whichScratch = document.getElementById("price-which-scratch");
  const cardStarter = document.getElementById("price-card-starter");
  const cardCare = document.getElementById("price-card-care");
  if (whichStarter) whichStarter.textContent = `$${sMin}–$${sMax}`;
  if (whichScratch) whichScratch.textContent = `$${cMin}–$${cMax}`;
  if (cardStarter) cardStarter.textContent = starterStr;
  if (cardCare) cardCare.textContent = `$${stdCare}–$${proCare} / mo`;

  const liCloud = document.getElementById("price-li-cloud");
  const liLabels = document.getElementById("price-li-labels");
  const liSync = document.getElementById("price-li-sync");
  const liWin = document.getElementById("price-li-win");
  if (liCloud) liCloud.textContent = `Cloud backup and Excel export (+$${siteConfig.addonCloud})`;
  if (liLabels) liLabels.textContent = `Shipping and barcode labels (+$${siteConfig.addonLabels})`;
  if (liSync) liSync.textContent = `Shopify or QuickBooks sync (+$${siteConfig.addonShopify})`;
  if (liWin) liWin.textContent = `Windows version (+$${siteConfig.addonWin})`;

  // Quote form: prices in the "made for you" options
  Array.from(baseSelect.options).forEach((opt) => {
    if (opt.dataset.tier === "starter") opt.textContent = `${opt.value} ($${sMin}–$${sMax})`;
    else if (opt.dataset.tier === "scratch") opt.textContent = `${opt.value} ($${cMin}–$${cMax})`;
  });

  const lblWin = document.getElementById("lbl-addon-win");
  const lblCloud = document.getElementById("lbl-addon-cloud");
  const lblLabels = document.getElementById("lbl-addon-labels");
  const lblShopify = document.getElementById("lbl-addon-shopify");
  const lblQb = document.getElementById("lbl-addon-quickbooks");
  if (lblWin) lblWin.textContent = `Windows (+$${siteConfig.addonWin})`;
  if (lblCloud) lblCloud.textContent = `Cloud backup and Excel export (+$${siteConfig.addonCloud})`;
  if (lblLabels) lblLabels.textContent = `Shipping and barcode labels (+$${siteConfig.addonLabels})`;
  if (lblShopify) lblShopify.textContent = `Shopify or store sync (+$${siteConfig.addonShopify})`;
  if (lblQb) lblQb.textContent = `QuickBooks sync (+$${siteConfig.addonQuickbooks})`;

  const optStd = document.getElementById("opt-care-std");
  const optPro = document.getElementById("opt-care-pro");
  if (optStd) optStd.textContent = `Standard: updates and priority fixes ($${stdCare} a month)`;
  if (optPro) optPro.textContent = `Pro: adds backup checks and small monthly changes ($${proCare} a month)`;

  // Pause intake state
  const pauseBanner = document.getElementById("pause-banner");
  const pauseMsg = document.getElementById("pause-banner-msg");
  const isPaused = !!siteConfig.paused;
  if (pauseBanner) pauseBanner.hidden = !isPaused;
  if (pauseMsg && siteConfig.pauseMessage) pauseMsg.textContent = siteConfig.pauseMessage;
  if (submitBtn) {
    submitBtn.disabled = isPaused;
    submitBtn.textContent = isPaused ? "Paused" : "Send";
  }

  // Booking links: a calendar if one is set up, otherwise the quote form
  const bookHow = document.getElementById("book-how");
  if (bookHow) bookHow.textContent = siteConfig.bookingUrl ? "Pick a time that works for you on our calendar." : "This takes you to the form. Tell us a few times that work and we'll confirm one.";
  document.querySelectorAll(".booking-link").forEach((link) => {
    if (siteConfig.bookingUrl) {
      link.href = siteConfig.bookingUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    } else {
      link.href = "#quote";
      link.removeAttribute("target");
      link.removeAttribute("rel");
    }
  });

  updateSaasCalc();
  computeQuote();
}

async function loadSiteConfig() {
  // 1. Load cached local config immediately
  try {
    const cached = localStorage.getItem(LOCAL_CFG_KEY);
    if (cached) applySiteConfig(JSON.parse(cached));
  } catch (e) {}

  // 2. Load repo-hosted site-config.json (auto-updated via GitHub Actions / your own app)
  try {
    const staticRes = await fetch("./site-config.json?v=" + Date.now(), { cache: "no-store" });
    if (staticRes.ok) {
      const staticCfg = await staticRes.json();
      if (staticCfg && typeof staticCfg === "object") {
        applySiteConfig(staticCfg);
        try { localStorage.setItem(LOCAL_CFG_KEY, JSON.stringify(staticCfg)); } catch (e) {}
      }
    }
  } catch (e) {}

  // 3. Fetch live override from Google Apps Script if configured
  if (!WEBHOOK_URL) return;
  try {
    const res = await fetch(WEBHOOK_URL + "?action=getConfig&t=" + Date.now(), { method: "GET", cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (data && typeof data === "object" && Object.keys(data).length && !data.error) {
      applySiteConfig(data);
      try { localStorage.setItem(LOCAL_CFG_KEY, JSON.stringify(data)); } catch (e) {}
    }
  } catch (e) {
    // fallback to site-config.json / cached config silently
  }
}

// ============================================================
// 2. Own vs. Rent 3-Year Savings Calculator
// ============================================================
const seatsEl = document.getElementById("calc-seats");
const feeEl = document.getElementById("calc-fee");
const seatsValEl = document.getElementById("calc-seats-val");
const feeValEl = document.getElementById("calc-fee-val");
const saasTotalEl = document.getElementById("calc-saas-total");
const hexTotalEl = document.getElementById("calc-hex-total");
const savingsEl = document.getElementById("calc-savings");

const calcAppEl = document.getElementById("calc-app");
function updateSaasCalc() {
  if (!seatsEl || !feeEl || !calcAppEl) return;
  const app = calcAppEl.options[calcAppEl.selectedIndex];
  const solo = !!app.dataset.solo;
  if (solo) seatsEl.value = 1;
  seatsEl.disabled = solo;
  const seats = Number(seatsEl.value);
  const fee = Number(feeEl.value);
  const saas3yr = seats * fee * 36;
  const once = app.value === "starter" ? Math.round(((Number(siteConfig.starterMin) || 350) + (Number(siteConfig.starterMax) || 500)) / 2) : Number(app.value);
  const saved = Math.max(0, saas3yr - once);
  seatsValEl.textContent = seats + (seats === 1 ? " person" : " people");
  feeValEl.textContent = "$" + fee + " CAD";
  saasTotalEl.textContent = "$" + saas3yr.toLocaleString("en-CA");
  hexTotalEl.textContent = "$" + once.toLocaleString("en-CA");
  savingsEl.textContent = saved ? "$" + saved.toLocaleString("en-CA") + " CAD" : "Nothing yet";
}

if (seatsEl && feeEl) {
  seatsEl.addEventListener("input", updateSaasCalc);
  feeEl.addEventListener("input", updateSaasCalc);
  if (calcAppEl) calcAppEl.addEventListener("change", updateSaasCalc);
}

// Booking fallback click handler
document.querySelectorAll(".booking-link").forEach((link) => {
  link.addEventListener("click", () => {
    if (siteConfig.bookingUrl) return;
    const notes = document.getElementById("q-notes");
    const session = link.dataset.session || "15-minute call";
    if (notes && !notes.value.trim()) {
      notes.value = `I'd like to book a free ${session}. Days and times that work for me: `;
      saveDraft();
    }
  });
});

// ============================================================
// 3. Interactive Quote Builder + Local Draft Persistence
// ============================================================
function getAddonCost(key) {
  if (key === "win") return Number(siteConfig.addonWin) || 0;
  if (key === "cloud") return Number(siteConfig.addonCloud) || 0;
  if (key === "labels") return Number(siteConfig.addonLabels) || 0;
  if (key === "shopify") return Number(siteConfig.addonShopify) || 0;
  if (key === "quickbooks") return Number(siteConfig.addonQuickbooks) || 0;
  return 0;
}

const picked = (name) => Array.from(form.querySelectorAll('input[name="' + name + '"]:checked'));
const dollars = (n) => "$" + Math.round(n).toLocaleString("en-CA");
const range = (a, b) => (a === b ? dollars(a) : dollars(a) + "–" + dollars(b));

function computeQuote() {
  const opt = baseSelect.options[baseSelect.selectedIndex] || baseSelect.options[0];
  const tier = opt.dataset.tier, app = READY[opt.value], custom = tier === "starter" || tier === "scratch";
  form.querySelectorAll("[data-for]").forEach((el) => {
    const k = el.dataset.for;
    el.hidden = !(k === "custom" ? custom : k === "ready" ? !!app : !!(app && app.solo));
  });

  const items = [], out = { platforms: [], addons: [], carePlan: "None", estimateRange: "To be discussed" };
  let price = "Let's talk", deposit = "Pick something on the form to see its price.", care = "None", deal = "";

  if (app) {
    const device = app.solo ? (picked("device")[0] || {}).value : "", both = device === "Android and Windows";
    const low = both ? app.both : app.low, high = both ? app.both : app.high;
    items.push(opt.value);
    if (device) { items.push(both ? "Phone and laptop" : device); out.platforms.push(device); }
    price = range(low, high) + " CAD";
    deposit = "50% deposit to start: " + range(low / 2, high / 2) + " CAD";
    if (dealOn(app.deal)) deal = both ? "The founding price is for one device. Ask us about two." : `Founding deal: ${app.dealPrice} for the ${app.spots}. We'll tell you if a spot is open.`;
    document.getElementById("ready-care-price").textContent = app.care;
    if (picked("readyCare").length) { care = app.care; out.carePlan = "Wants to hear about it (" + app.care + ")"; }
    out.estimateRange = price + (deal && !both ? ` (founding deal ${app.dealPrice})` : "");
  } else if (custom) {
    let low = Number(tier === "scratch" ? siteConfig.scratchMin : siteConfig.starterMin), high = Number(tier === "scratch" ? siteConfig.scratchMax : siteConfig.starterMax);
    items.push(opt.value);
    picked("platform").forEach((el) => { const c = getAddonCost(el.dataset.costKey); low += c; high += c; items.push("Runs on: " + el.value); out.platforms.push(el.value); });
    picked("addon").forEach((el) => { const c = getAddonCost(el.dataset.costKey); low += c; high += c; items.push(el.value); out.addons.push(el.value); });
    price = range(low, high) + " CAD";
    deposit = "50% deposit to start: " + range(low / 2, high / 2) + " CAD";
    const c = careSelect.options[careSelect.selectedIndex] || careSelect.options[0], mo = c.dataset.careKey === "standard" ? Number(siteConfig.careStandard) : c.dataset.careKey === "pro" ? Number(siteConfig.carePro) : 0;
    if (mo > 0) { care = `$${mo} a month`; out.carePlan = `${c.value} ($${mo}/mo)`; }
    out.estimateRange = price;
  } else items.push("Not sure yet. We'll help you pick.");

  estBuildEl.textContent = price;
  estDepositEl.textContent = deposit;
  estCareEl.textContent = care;
  const dealEl = document.getElementById("est-deal");
  dealEl.textContent = deal;
  dealEl.hidden = !deal;
  estItemsEl.innerHTML = "";
  items.forEach((txt) => { const li = document.createElement("li"); li.textContent = txt; estItemsEl.appendChild(li); });
  return out;
}
document.addEventListener("hexdeals", computeQuote);

function saveDraft() {
  const draft = {
    name: form.elements.name.value,
    business: form.elements.business.value,
    email: form.elements.email.value,
    phone: form.elements.phone.value,
    startingPoint: baseSelect.value,
    carePlan: careSelect.value,
    notes: form.elements.notes.value,
    platforms: picked("platform").map((el) => el.value),
    addons: picked("addon").map((el) => el.value),
    device: (picked("device")[0] || {}).value,
    readyCare: picked("readyCare").length > 0
  };
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch (e) {}
}

function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (d.name) form.elements.name.value = d.name;
    if (d.business) form.elements.business.value = d.business;
    if (d.email) form.elements.email.value = d.email;
    if (d.phone) form.elements.phone.value = d.phone;
    const has = (sel, v) => Array.from(sel.options).some((o) => o.value === v); // an old draft can name something we no longer list
    if (has(baseSelect, d.startingPoint)) baseSelect.value = d.startingPoint;
    if (has(careSelect, d.carePlan)) careSelect.value = d.carePlan;
    form.querySelectorAll('input[name="device"]').forEach((el) => { if (el.value === d.device) el.checked = true; });
    if (d.readyCare) form.querySelector('input[name="readyCare"]').checked = true;
    if (d.notes) form.elements.notes.value = d.notes;
    if (Array.isArray(d.platforms) && d.platforms.length) {
      form.querySelectorAll('input[name="platform"]').forEach((el) => {
        el.checked = d.platforms.includes(el.value);
      });
    }
    if (Array.isArray(d.addons)) {
      form.querySelectorAll('input[name="addon"]').forEach((el) => {
        el.checked = d.addons.includes(el.value);
      });
    }
  } catch (e) {}
}

form.addEventListener("input", () => { computeQuote(); saveDraft(); });
form.addEventListener("change", () => { computeQuote(); saveDraft(); });

document.getElementById("quote-print-btn").addEventListener("click", () => { window.print(); });
document.getElementById("quote-clear-btn").addEventListener("click", () => {
  form.reset();
  try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
  statusEl.textContent = "Cleared.";
  statusEl.className = "help-text";
  computeQuote();
});

function buildMailto(payload) {
  const subject = encodeURIComponent(`Quote request: ${payload.business}`);
  const body = encodeURIComponent(
    `Name: ${payload.name}\nBusiness: ${payload.business}\nEmail: ${payload.email}\nPhone: ${payload.phone || "N/A"}\n\n` +
    `Looking for: ${payload.startingPoint}\nRuns on: ${payload.platforms}\nAdd-ons: ${payload.addons}\n` +
    `Care Plan: ${payload.carePlan}\nEstimate: ${payload.estimateRange}\n\nAbout the business:\n${payload.notes}`
  );
  return `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
}

function openMailto(url) {
  window.location.href = url;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (siteConfig.paused) {
    statusEl.textContent = siteConfig.pauseMessage || "We're not taking new quotes right now.";
    statusEl.className = "help-text err";
    return;
  }
  if (!form.reportValidity()) return;

  const summary = computeQuote();
  const payload = {
    action: "submitQuote",
    name: form.elements.name.value.trim(),
    business: form.elements.business.value.trim(),
    email: form.elements.email.value.trim(),
    phone: form.elements.phone.value.trim(),
    startingPoint: baseSelect.value,
    platforms: summary.platforms.join(", ") || "None selected",
    addons: summary.addons.join(", ") || "None",
    carePlan: summary.carePlan,
    estimateRange: summary.estimateRange,
    notes: form.elements.notes.value.trim(),
    submittedAt: new Date().toISOString()
  };

  if (WEBHOOK_URL) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending...";
    statusEl.textContent = "";
    let result = null; // null = server unreachable or response unreadable
    try {
      const res = await fetch(WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      });
      const json = res.ok ? await res.json().catch(() => null) : null;
      if (json && typeof json.ok === "boolean") result = json;
    } catch (err) {
      result = null;
    }

    if (result && result.ok) {
      statusEl.textContent = "Sent! We'll get back to you within one business day.";
      statusEl.className = "help-text ok";
      try { localStorage.removeItem(DRAFT_KEY); } catch (err) {}
    } else if (result) {
      // The server answered and said no (paused, invalid input, throttled, internal error).
      let msg = result.error || "Your request could not be sent.";
      if (/^Request failed/.test(msg)) msg += " If it keeps failing, email " + CONTACT_EMAIL + ".";
      statusEl.textContent = msg;
      statusEl.className = "help-text err";
    } else {
      // Network failure, HTTP error, or an unreadable response: hand the quote to the visitor's email app.
      openMailto(buildMailto(payload));
      statusEl.textContent = "We couldn't reach our server, so we're opening your email app with everything filled in instead.";
      statusEl.className = "help-text";
    }
    submitBtn.disabled = !!siteConfig.paused;
    submitBtn.textContent = siteConfig.paused ? "Paused" : "Send";
  } else {
    openMailto(buildMailto(payload));
    statusEl.textContent = "Opening your email app with everything filled in.";
    statusEl.className = "help-text ok";
  }
});

// ============================================================
// 4. Hidden Admin Panel (5x tap footer brand OR #hex-admin)
// ============================================================
const adminModal = document.getElementById("admin-modal");
const adminForm = document.getElementById("admin-form");
const adminStatus = document.getElementById("admin-status");
const adminSaveBtn = document.getElementById("admin-save-btn");

function clearAdminSecrets() {
  const pinEl = document.getElementById("adm-pin");
  if (pinEl) pinEl.value = "";
}

function openAdminPanel() {
  clearAdminSecrets();
  document.getElementById("adm-paused").checked = !!siteConfig.paused;
  document.getElementById("adm-pause-msg").value = siteConfig.pauseMessage || "";
  document.getElementById("adm-starter-min").value = siteConfig.starterMin;
  document.getElementById("adm-starter-max").value = siteConfig.starterMax;
  document.getElementById("adm-scratch-min").value = siteConfig.scratchMin;
  document.getElementById("adm-scratch-max").value = siteConfig.scratchMax;
  document.getElementById("adm-win").value = siteConfig.addonWin;
  document.getElementById("adm-cloud").value = siteConfig.addonCloud;
  document.getElementById("adm-labels").value = siteConfig.addonLabels;
  document.getElementById("adm-shopify").value = siteConfig.addonShopify;
  document.getElementById("adm-qb").value = siteConfig.addonQuickbooks;
  document.getElementById("adm-care-std").value = siteConfig.careStandard;
  document.getElementById("adm-care-pro").value = siteConfig.carePro;
  document.getElementById("adm-booking-url").value = siteConfig.bookingUrl || "";
  adminStatus.textContent = WEBHOOK_URL
    ? "Connected to live cloud config."
    : "Local preview mode (paste WEBHOOK_URL in app.js to sync changes to all visitors).";
  adminStatus.className = "help-text";
  adminModal.hidden = false;
}

function closeAdminPanel() {
  clearAdminSecrets();
  adminModal.hidden = true;
  if (location.hash === "#hex-admin") {
    history.replaceState(null, "", location.pathname + location.search);
  }
}

document.getElementById("admin-close-btn").addEventListener("click", closeAdminPanel);
adminModal.addEventListener("click", (e) => { if (e.target === adminModal) closeAdminPanel(); });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !adminModal.hidden) closeAdminPanel();
});

// Secret 5-tap trigger on footer brand text
let tapCount = 0;
let tapTimer = null;
const secretTrigger = document.getElementById("admin-secret-trigger");
if (secretTrigger) {
  secretTrigger.addEventListener("click", () => {
    tapCount++;
    clearTimeout(tapTimer);
    if (tapCount >= 5) {
      tapCount = 0;
      openAdminPanel();
    } else {
      tapTimer = setTimeout(() => { tapCount = 0; }, 2200);
    }
  });
}

// URL hash trigger (#hex-admin)
function checkAdminHash() {
  if (location.hash === "#hex-admin") openAdminPanel();
}
window.addEventListener("hashchange", checkAdminHash);

document.getElementById("admin-reset-defaults").addEventListener("click", () => {
  applySiteConfig(DEFAULT_CONFIG);
  openAdminPanel();
  adminStatus.textContent = "Loaded default pricing into form. Click Save Changes Live to publish.";
});

adminForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const pin = document.getElementById("adm-pin").value.trim();
  clearAdminSecrets(); // PIN now lives only in this local variable
  const nextConfig = {
    paused: document.getElementById("adm-paused").checked,
    pauseMessage: document.getElementById("adm-pause-msg").value.trim() || DEFAULT_CONFIG.pauseMessage,
    starterMin: Number(document.getElementById("adm-starter-min").value) || 350,
    starterMax: Number(document.getElementById("adm-starter-max").value) || 500,
    scratchMin: Number(document.getElementById("adm-scratch-min").value) || 450,
    scratchMax: Number(document.getElementById("adm-scratch-max").value) || 750,
    addonWin: Number(document.getElementById("adm-win").value) || 0,
    addonCloud: Number(document.getElementById("adm-cloud").value) || 0,
    addonLabels: Number(document.getElementById("adm-labels").value) || 0,
    addonShopify: Number(document.getElementById("adm-shopify").value) || 0,
    addonQuickbooks: Number(document.getElementById("adm-qb").value) || 0,
    careStandard: Number(document.getElementById("adm-care-std").value) || 0,
    carePro: Number(document.getElementById("adm-care-pro").value) || 0,
    bookingUrl: document.getElementById("adm-booking-url").value.trim()
  };

  if (nextConfig.bookingUrl && !safeHttpUrl(nextConfig.bookingUrl)) {
    adminStatus.textContent = "Booking URL must start with https:// or http://";
    adminStatus.className = "help-text err";
    return;
  }

  if (!WEBHOOK_URL) {
    applySiteConfig(nextConfig);
    try { localStorage.setItem(LOCAL_CFG_KEY, JSON.stringify(nextConfig)); } catch (err) {}
    adminStatus.textContent = "Saved locally on this device. Connect WEBHOOK_URL to sync globally.";
    adminStatus.className = "help-text ok";
    return;
  }

  adminSaveBtn.disabled = true;
  adminSaveBtn.textContent = "Saving...";
  adminStatus.textContent = "";
  try {
    const res = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "updateConfig", pin: pin, config: nextConfig })
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || "Invalid PIN or save failed");
    applySiteConfig(nextConfig);
    try { localStorage.setItem(LOCAL_CFG_KEY, JSON.stringify(nextConfig)); } catch (err) {}
    adminStatus.textContent = "Saved live! All visitors will see these changes immediately.";
    adminStatus.className = "help-text ok";
  } catch (err) {
    adminStatus.textContent = err.message || "Could not save live config.";
    adminStatus.className = "help-text err";
  } finally {
    adminSaveBtn.disabled = false;
    adminSaveBtn.textContent = "Save Changes Live";
  }
});

// Arriving from a demo page (/?ask=wrenchflow#quote, /?ask=pawflow-solo#quote and so on): show a short
// note, pick that app in the form and start the notes box with a few questions.
const ASK_PRODUCTS = {
  wrenchflow: {
    name: "WrenchFlow",
    pick: "WrenchFlow Shop Suite",
    link: "/wrenchflow/#packages",
    notes: "I'd like a quote for WrenchFlow (garage shop management).\nNumber of bays: \nNumber of mechanics: \nAnything else: "
  },
  pawflow: {
    name: "PawFlow",
    pick: "PawFlow Salon Suite",
    link: "/pawflow/#packages",
    notes: "I'd like a quote for PawFlow (grooming salon / daycare management).\nNumber of grooming tables or daycare runs: \nNumber of staff: \nAnything else: "
  },
  "wrenchflow-solo": {
    name: "WrenchFlow SOLO",
    pick: "WrenchFlow SOLO",
    link: "/wrenchflow-solo/#packages",
    notes: "I'd like a quote for WrenchFlow SOLO (one mechanic).\nDo you drive to customers, or do they come to you: \nWhat phone do you have: \nAnything else: "
  },
  "pawflow-solo": {
    name: "PawFlow SOLO",
    pick: "PawFlow SOLO",
    link: "/pawflow-solo/#packages",
    notes: "I'd like a quote for PawFlow SOLO (one groomer).\nDo you drive to customers, or do they come to you: \nWhat phone do you have: \nAnything else: "
  },
  salonhub: {
    name: "SalonHub",
    pick: "SalonHub Salon Suite",
    link: "/salonhub/#packages",
    notes: "I'd like a quote for SalonHub (hair salon checkout and client formulas).\nNumber of chairs: \nNumber of stylists: \nWindows counter PC, Android tablet, or both: \nAnything else: "
  }
};
function applyAskParam() {
  let ask = "";
  try { ask = new URLSearchParams(location.search).get("ask") || ""; } catch (e) {}
  const info = Object.prototype.hasOwnProperty.call(ASK_PRODUCTS, ask) ? ASK_PRODUCTS[ask] : null;
  if (!info) return;
  baseSelect.value = info.pick;
  const note = document.getElementById("ask-note");
  if (note) {
    document.getElementById("ask-name").textContent = info.name;
    document.getElementById("ask-link").href = info.link;
    note.hidden = false;
  }
  // Start the notes box with a few questions, but never replace something the visitor typed
  const notes = document.getElementById("q-notes"), typed = notes.value.trim();
  if (!typed || Object.values(ASK_PRODUCTS).some((p) => p.notes.trim() === typed)) notes.value = info.notes;
  computeQuote();
  saveDraft();
  try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
}

// Boot
loadDraft();
applyAskParam();
applySiteConfig(siteConfig);
loadSiteConfig();
checkAdminHash();

// Footer "Email Us" link (uses CONTACT_EMAIL defined at the top of this file).
(function showContact() {
  const el = document.getElementById("footer-contact");
  if (el && CONTACT_EMAIL) { el.href = "mailto:" + CONTACT_EMAIL; el.hidden = false; }
})();
