// ============================================================
// HEX DIGITAL LABS — FREE GOOGLE SHEETS BACKEND (Code.gs)
// Handles: 1) Quote Inbox + Email Alerts  2) Live Admin Config
// ============================================================
var ADMIN_PIN = "4829"; // <-- CHANGE THIS TO YOUR OWN SECRET PIN
var ALERT_EMAIL = "hello@hexdigitallabs.com"; // <-- Your notification email

function getOrCreateSheet(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length) sheet.appendRow(headers);
  }
  return sheet;
}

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
    else if (k === "pauseMessage" || k === "bookingUrl") cfg[k] = String(v || "");
    else cfg[k] = Number(v);
  }
  return cfg;
}

function writeConfigObj(cfg) {
  var sheet = getOrCreateSheet("SiteConfig", ["Key", "Value"]);
  sheet.clearContents();
  sheet.appendRow(["Key", "Value"]);
  var keys = Object.keys(cfg);
  for (var i = 0; i < keys.length; i++) {
    sheet.appendRow([keys[i], cfg[keys[i]]]);
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  return jsonOut(readConfigObj());
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents || "{}");

    // 1. Hidden Admin Panel: Update Live Config
    if (body.action === "updateConfig") {
      if (String(body.pin || "") !== String(ADMIN_PIN)) {
        return jsonOut({ ok: false, error: "Incorrect Admin PIN." });
      }
      writeConfigObj(body.config || {});
      return jsonOut({ ok: true });
    }

    // 2. Public Visitor: Submit Quote Request
    var currentCfg = readConfigObj();
    if (currentCfg.paused === true) {
      return jsonOut({ ok: false, error: currentCfg.pauseMessage || "Quote intake is currently paused." });
    }

    var sheet = getOrCreateSheet("Quotes", [
      "Submitted At", "Name", "Business", "Email", "Phone",
      "Starting Point", "Platforms", "Add-Ons", "Care Plan", "Estimate", "Notes"
    ]);
    sheet.appendRow([
      body.submittedAt || new Date().toISOString(),
      body.name || "",
      body.business || "",
      body.email || "",
      body.phone || "",
      body.startingPoint || "",
      body.platforms || "",
      body.addons || "",
      body.carePlan || "",
      body.estimateRange || "",
      body.notes || ""
    ]);

    if (ALERT_EMAIL) {
      MailApp.sendEmail({
        to: ALERT_EMAIL,
        subject: "New HEX Quote Request: " + (body.business || body.name || "Lead"),
        body: "Name: " + (body.name || "") + "\n" +
              "Business: " + (body.business || "") + "\n" +
              "Email: " + (body.email || "") + "\n" +
              "Phone: " + (body.phone || "N/A") + "\n\n" +
              "Starting Point: " + (body.startingPoint || "") + "\n" +
              "Platforms: " + (body.platforms || "") + "\n" +
              "Add-Ons: " + (body.addons || "") + "\n" +
              "Care Plan: " + (body.carePlan || "") + "\n" +
              "Estimate: " + (body.estimateRange || "") + "\n\n" +
              "Notes:\n" + (body.notes || "")
      });
    }

    return jsonOut({ ok: true });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}
