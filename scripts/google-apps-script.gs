// ============================================================
// HEX DIGITAL LABS — FREE GOOGLE SHEETS BACKEND (Code.gs)
// Quote inbox + email alerts + live admin config
//
// SECRETS LIVE IN SCRIPT PROPERTIES, NOT IN THIS FILE:
//   Project Settings > Script Properties > ADMIN_PIN  (required)
// ============================================================
var CONTACT_EMAIL = "hello@hexdigitallabs.com"; // public address shown to visitors in error messages

// Where quote alerts go. Defaults to the Google account that owns this script
// (so it lands in that inbox and no address is stored in the repo).
// Optional override: Script Properties > ALERT_EMAIL.
function alertTo_() {
  var p = PropertiesService.getScriptProperties().getProperty("ALERT_EMAIL");
  if (p && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p)) return p;
  return Session.getEffectiveUser().getEmail() || "";
}
var MAX_PIN_FAILS = 5;        // wrong PINs before lockout
var PIN_LOCK_SECS = 900;      // lockout length (15 min)
var QUOTE_MAX_PER_WINDOW = 20;  // public quote submissions allowed...
var QUOTE_WINDOW_SECS = 600;    // ...per this many seconds (global)

var NUM_KEYS = ["starterMin", "starterMax", "scratchMin", "scratchMax",
  "addonWin", "addonCloud", "addonLabels", "addonShopify", "addonQuickbooks",
  "careStandard", "carePro"];

// Run once from the editor after setting ADMIN_PIN: creates the tabs.
function setup() {
  if (!PropertiesService.getScriptProperties().getProperty("ADMIN_PIN")) {
    throw new Error("Add ADMIN_PIN in Project Settings > Script Properties first.");
  }
  getOrCreateSheet("Quotes", [
    "Submitted At", "Name", "Business", "Email", "Phone",
    "Starting Point", "Platforms", "Add-Ons", "Care Plan", "Estimate", "Notes"
  ]);
  getOrCreateSheet("SiteConfig", ["Key", "Value"]);
}

function getOrCreateSheet(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length) sheet.appendRow(headers);
  }
  return sheet;
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
function fail_(msg) { return { ok: false, error: msg }; }

// ---------- helpers ----------
function isSafeUrl_(u) {
  return u.length <= 500 && /^https?:\/\/[^\s<>"']+$/i.test(u);
}
function clip_(v, max) { return String(v == null ? "" : v).trim().slice(0, max); }
// Neutralise spreadsheet formula injection (=, +, -, @ at start of a cell)
function cell_(v) { return /^[=+\-@\t\r]/.test(v) ? "'" + v : v; }
function oneLine_(v) { return String(v).replace(/[\r\n]+/g, " "); }
function safeEq_(a, b) {
  if (a.length !== b.length) return false;
  var d = 0;
  for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// ---------- config ----------
function readConfigObj() {
  var sheet = getOrCreateSheet("SiteConfig", ["Key", "Value"]);
  var rows = sheet.getDataRange().getValues();
  if (rows.length < 2) return {};
  var cfg = {};
  for (var i = 1; i < rows.length; i++) {
    var k = String(rows[i][0] || "").trim();
    var v = rows[i][1];
    if (!k) continue;
    if (k === "paused") cfg[k] = (v === true || String(v).toLowerCase() === "true");
    else if (k === "pauseMessage") cfg[k] = String(v || "");
    else if (k === "bookingUrl") cfg[k] = isSafeUrl_(String(v || "")) ? String(v) : "";
    else if (NUM_KEYS.indexOf(k) !== -1) cfg[k] = Number(v);
  }
  return cfg;
}

function writeConfigObj(cfg) {
  var sheet = getOrCreateSheet("SiteConfig", ["Key", "Value"]);
  sheet.clearContents();
  sheet.appendRow(["Key", "Value"]);
  var keys = Object.keys(cfg);
  for (var i = 0; i < keys.length; i++) sheet.appendRow([keys[i], cfg[keys[i]]]);
}

// Whitelist + validate everything the admin panel may send.
function cleanConfig_(raw) {
  raw = raw || {};
  var c = {
    paused: raw.paused === true || String(raw.paused).toLowerCase() === "true",
    pauseMessage: clip_(raw.pauseMessage, 300)
  };
  for (var i = 0; i < NUM_KEYS.length; i++) {
    var n = Number(raw[NUM_KEYS[i]]);
    if (!isFinite(n) || n < 0 || n > 100000) return { error: "Invalid value for " + NUM_KEYS[i] + "." };
    c[NUM_KEYS[i]] = n;
  }
  var url = clip_(raw.bookingUrl, 600);
  if (url && !isSafeUrl_(url)) return { error: "Booking URL must start with https:// or http://" };
  c.bookingUrl = url;
  return { cfg: c };
}

// ---------- PIN check: server-side, constant-time, lockout ----------
function checkPin_(pin) {
  var cache = CacheService.getScriptCache();
  var lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    var fails = Number(cache.get("pin_fails") || 0);
    if (fails >= MAX_PIN_FAILS) return "locked";
    var real = PropertiesService.getScriptProperties().getProperty("ADMIN_PIN") || "";
    if (real && safeEq_(String(pin || "").trim(), real)) {
      cache.remove("pin_fails");
      return "ok";
    }
    cache.put("pin_fails", String(fails + 1), PIN_LOCK_SECS);
    Utilities.sleep(500); // slow down guessing
    return "bad";
  } finally {
    lock.releaseLock();
  }
}

// ---------- handlers ----------
function handleUpdateConfig_(body) {
  var auth = checkPin_(body.pin);
  if (auth === "locked") return fail_("Too many wrong PINs. Try again in 15 minutes.");
  if (auth !== "ok") return fail_("Incorrect Admin PIN.");
  var res = cleanConfig_(body.config);
  if (res.error) return fail_(res.error);
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { writeConfigObj(res.cfg); } finally { lock.releaseLock(); }
  return { ok: true };
}

function handleQuote_(body) {
  var cfg = readConfigObj();
  if (cfg.paused === true) return fail_(cfg.pauseMessage || "Quote intake is currently paused.");

  var f = {
    name: clip_(body.name, 120),
    business: clip_(body.business, 160),
    email: clip_(body.email, 200),
    phone: clip_(body.phone, 40),
    startingPoint: clip_(body.startingPoint, 120),
    platforms: clip_(body.platforms, 300),
    addons: clip_(body.addons, 500),
    carePlan: clip_(body.carePlan, 120),
    estimateRange: clip_(body.estimateRange, 120),
    notes: clip_(body.notes, 3000)
  };
  if (!f.name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) {
    return fail_("Please include a valid name and email.");
  }

  var cache = CacheService.getScriptCache();
  var count = Number(cache.get("quote_count") || 0);
  if (count >= QUOTE_MAX_PER_WINDOW) {
    return fail_("Too many requests right now. Please email " + CONTACT_EMAIL + ".");
  }
  cache.put("quote_count", String(count + 1), QUOTE_WINDOW_SECS);

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    getOrCreateSheet("Quotes", [
      "Submitted At", "Name", "Business", "Email", "Phone",
      "Starting Point", "Platforms", "Add-Ons", "Care Plan", "Estimate", "Notes"
    ]).appendRow([
      new Date().toISOString(), cell_(f.name), cell_(f.business), cell_(f.email),
      cell_(f.phone), cell_(f.startingPoint), cell_(f.platforms), cell_(f.addons),
      cell_(f.carePlan), cell_(f.estimateRange), cell_(f.notes)
    ]);
  } finally { lock.releaseLock(); }

  // The quote is already saved. Nothing in the alert step may turn that into an error
  // for the visitor, so the recipient lookup and the send both live inside the try.
  try {
    var alertTo = alertTo_();
    if (alertTo) {
      MailApp.sendEmail({
        to: alertTo,
        replyTo: f.email,
        subject: "New HEX Quote Request: " + oneLine_(f.business || f.name),
        body: "Name: " + f.name + "\n" +
              "Business: " + f.business + "\n" +
              "Email: " + f.email + "\n" +
              "Phone: " + (f.phone || "N/A") + "\n\n" +
              "Starting Point: " + f.startingPoint + "\n" +
              "Platforms: " + f.platforms + "\n" +
              "Add-Ons: " + f.addons + "\n" +
              "Care Plan: " + f.carePlan + "\n" +
              "Estimate: " + f.estimateRange + "\n\n" +
              "Notes:\n" + f.notes
      });
    }
  } catch (mailErr) {
    console.error("Quote saved, but the alert email failed: " + mailErr); // visible in Apps Script > Executions
  }
  return { ok: true };
}

// ---------- web app entry points ----------
function doGet(e) { return jsonOut(readConfigObj()); }

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (body.action === "updateConfig") return jsonOut(handleUpdateConfig_(body));
    return jsonOut(handleQuote_(body));
  } catch (err) {
    return jsonOut(fail_("Request failed. Please try again."));
  }
}
