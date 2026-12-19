// ============================================================
// HEX DIGITAL LABS — FREE GOOGLE SHEETS BACKEND (Code.gs)
// Quote inbox + email alerts + live admin config
//
// SECRETS LIVE IN SCRIPT PROPERTIES, NOT IN THIS FILE:
//   Project Settings > Script Properties > ADMIN_PIN  (required)
//   Project Settings > Script Properties > SCC_QUOTES_KEY  (optional, lets the
//     Studio Command Center app read the quote list and mark quotes handled.
//     It can do nothing else: it cannot change site config or pricing.)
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


// ---------- Studio Command Center: quote inbox access (v1.7) ----------
// Only works when SCC_QUOTES_KEY is set in Script Properties. A separate key from ADMIN_PIN
// on purpose: it can list quotes and mark them handled, nothing else.
var QUOTE_COLS = 11;              // the 11 columns the website writes
var STATUS_HEADERS = ["Status", "Handled At", "Handled Note"]; // added by the app, columns 12-14
var STATUS_VALUES = ["New", "Accepted", "Declined", "Need info"];
var SCC_MAX_FAILS = 8;
var SCC_LOCK_SECS = 900;
var SCC_LIST_MAX = 200;

function checkSccKey_(key) {
  var cache = CacheService.getScriptCache();
  var lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    var fails = Number(cache.get("scc_fails") || 0);
    if (fails >= SCC_MAX_FAILS) return "locked";
    var real = PropertiesService.getScriptProperties().getProperty("SCC_QUOTES_KEY") || "";
    if (real.length >= 12 && safeEq_(String(key || "").trim(), real)) { cache.remove("scc_fails"); return "ok"; }
    cache.put("scc_fails", String(fails + 1), SCC_LOCK_SECS);
    Utilities.sleep(500);
    return real.length >= 12 ? "bad" : "off";
  } finally { lock.releaseLock(); }
}

function sccAuthError_(auth) {
  if (auth === "locked") return fail_("Too many wrong keys. Try again in 15 minutes.");
  if (auth === "off") return fail_("The Quotes key is not set up on the server yet.");
  return fail_("That Quotes key is not right.");
}

function quotesSheet_() {
  var sheet = getOrCreateSheet("Quotes", [
    "Submitted At", "Name", "Business", "Email", "Phone",
    "Starting Point", "Platforms", "Add-Ons", "Care Plan", "Estimate", "Notes"
  ]);
  var width = QUOTE_COLS + STATUS_HEADERS.length;
  if (sheet.getLastColumn() < width) {
    sheet.getRange(1, QUOTE_COLS + 1, 1, STATUS_HEADERS.length).setValues([STATUS_HEADERS]);
  }
  return sheet;
}

function str_(v) { return v instanceof Date ? v.toISOString() : String(v == null ? "" : v); }

function handleListQuotes_(body) {
  var auth = checkSccKey_(body.key);
  if (auth !== "ok") return sccAuthError_(auth);
  var sheet = quotesSheet_();
  var last = sheet.getLastRow();
  var quotes = [];
  if (last >= 2) {
    var first = Math.max(2, last - SCC_LIST_MAX + 1);
    var rows = sheet.getRange(first, 1, last - first + 1, QUOTE_COLS + STATUS_HEADERS.length).getValues();
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!str_(r[1]) && !str_(r[3])) continue; // blank row
      var status = str_(r[11]);
      quotes.push({
        row: first + i,
        submittedAt: str_(r[0]), name: str_(r[1]), business: str_(r[2]), email: str_(r[3]),
        phone: str_(r[4]), startingPoint: str_(r[5]), platforms: str_(r[6]), addons: str_(r[7]),
        carePlan: str_(r[8]), estimate: str_(r[9]), notes: str_(r[10]),
        status: STATUS_VALUES.indexOf(status) !== -1 ? status : "New",
        handledAt: str_(r[12]), handledNote: str_(r[13])
      });
    }
  }
  return { ok: true, quotes: quotes, truncated: last - 1 > SCC_LIST_MAX };
}

// Changes one quote's status. Compare-and-set: it only changes a row whose current status is
// body.from, and only if the row still belongs to the quote the app showed (same time and email),
// so two devices can never both "accept" the same quote and a shifted row is never edited.
function handleSetQuoteStatus_(body) {
  var auth = checkSccKey_(body.key);
  if (auth !== "ok") return sccAuthError_(auth);
  var row = Math.floor(Number(body.row));
  var to = String(body.to || "");
  var from = String(body.from || "");
  if (!isFinite(row) || row < 2) return fail_("Unknown quote row.");
  if (STATUS_VALUES.indexOf(to) === -1 || STATUS_VALUES.indexOf(from) === -1 || to === "New") return fail_("Unknown status.");
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = quotesSheet_();
    if (row > sheet.getLastRow()) return fail_("That quote is no longer in the Sheet. Refresh the inbox.");
    var r = sheet.getRange(row, 1, 1, QUOTE_COLS + STATUS_HEADERS.length).getValues()[0];
    if (str_(r[0]) !== String(body.submittedAt || "") || str_(r[3]).toLowerCase() !== String(body.email || "").toLowerCase()) {
      return fail_("The Sheet changed since you loaded it. Refresh the inbox.");
    }
    var current = STATUS_VALUES.indexOf(str_(r[11])) !== -1 ? str_(r[11]) : "New";
    if (current !== from) return { ok: false, error: "This quote was already marked " + current + " on another device.", current: current };
    var note = cell_(clip_(body.note, 500));
    sheet.getRange(row, QUOTE_COLS + 1, 1, STATUS_HEADERS.length).setValues([[to, new Date().toISOString(), note]]);
    return { ok: true, status: to };
  } finally { lock.releaseLock(); }
}

// ---------- web app entry points ----------
function doGet(e) { return jsonOut(readConfigObj()); }

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (body.action === "updateConfig") return jsonOut(handleUpdateConfig_(body));
    if (body.action === "listQuotes") return jsonOut(handleListQuotes_(body));
    if (body.action === "setQuoteStatus") return jsonOut(handleSetQuoteStatus_(body));
    return jsonOut(handleQuote_(body));
  } catch (err) {
    return jsonOut(fail_("Request failed. Please try again."));
  }
}
