import { esc, todayISO, addDays, niceDate, niceDateTime, ago, telHref, smsHref, mailHref, mapHref, clip } from "../util.js";
import * as L from "../logic.js";
import { INDUSTRIES, OTHER_INDUSTRY, DEVICE_OPTIONS, EMAILS, DEMO_URLS } from "../playbook-data.js";
import { state, addLead, saveLead, removeLead, logActivity, removeActivity } from "../store.js";
import { checkClaim, queueSync } from "../sync.js";
import { act, icon, toast, sheet, confirmDialog, copy } from "./dom.js";
import { openUrl } from "../platform.js";

let filter = "open", query = "";
let current = { id: "", mode: "" };   // mode: "" (view), "new", "edit"

export const go = (hash) => { if (location.hash === hash) window.dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = hash; };

// ---------------- list ----------------
function leadRow(l, byLead, now, today) {
  const left = L.claimDaysLeft(l, byLead[l.id], now);
  const due = L.isDue(l, today);
  const chips = [];
  if (l._blocked === "claimed") chips.push('<span class="chip bad">Already claimed</span>');
  else if (l._blocked) chips.push('<span class="chip bad">Needs fixing</span>');
  else if (l._dirty) chips.push('<span class="chip dim">Not synced</span>');
  chips.push('<span class="chip st-' + l.status + '">' + esc(L.statusLabel(l.status)) + "</span>");
  if (l.status !== "won" && l.status !== "lost") chips.push('<span class="chip t-' + l.temp + '">' + esc(L.tempLabel(l.temp)) + "</span>");
  if (due) chips.push('<span class="chip warn">' + icon("clock", "xs") + " " + esc(niceDate(l.nextDate, today)) + "</span>");
  else if (l.nextDate && L.isOpen(l)) chips.push('<span class="chip dim">' + esc(niceDate(l.nextDate, today)) + "</span>");
  if (left !== null && left <= 14 && !l._blocked) chips.push('<span class="chip warn">' + (left <= 0 ? "Claim ending" : left + " d left") + "</span>");
  return '<a class="lead-row' + (current.id === l.id ? " sel" : "") + '" href="#/lead/' + esc(l.id) + '" data-id="' + esc(l.id) + '">' +
    '<div class="lr-top"><b>' + esc(l.business) + '</b><span class="lr-city">' + esc(l.city) + "</span></div>" +
    '<div class="lr-sub">' + esc([l.contactName, l.industry].filter(Boolean).join(" · ") || "No contact yet") + "</div>" +
    '<div class="chips">' + chips.join("") + "</div></a>";
}

function listHtml() {
  const now = Date.now(), today = todayISO();
  const byLead = L.actsByLead(state.db.acts);
  const leads = L.filterLeads(state.db, filter, query, now);
  if (!leads.length) {
    const any = L.liveLeads(state.db).length;
    return '<div class="empty">' + (any ? "No leads match. Try another filter." : "No leads yet. Tap <b>Add lead</b> when you find a shop with a workflow headache.") + "</div>";
  }
  return leads.map((l) => leadRow(l, byLead, now, today)).join("");
}

function listPane() {
  const counts = {};
  const live = L.liveLeads(state.db);
  const today = todayISO();
  for (const f of L.FILTERS) {
    counts[f.id] = f.id === "all" ? live.length : f.id === "open" ? live.filter(L.isOpen).length : f.id === "due" ? live.filter((l) => L.isDue(l, today)).length
      : f.id === "hot" ? live.filter((l) => L.isOpen(l) && l.temp === "hot").length : live.filter((l) => l.status === f.id).length;
  }
  return '<div class="list-head"><div class="search">' + icon("search", "sm") + '<input id="lq" type="search" placeholder="Search leads" value="' + esc(query) + '" autocomplete="off" aria-label="Search leads"></div>' +
    '<button class="btn primary" data-act="lead.new">' + icon("plus", "sm") + " Add lead</button></div>" +
    '<div class="filters" role="tablist">' + L.FILTERS.map((f) => '<button role="tab" class="fchip' + (filter === f.id ? " on" : "") + '" data-act="lead.filter" data-f="' + f.id + '">' + esc(f.label) + (counts[f.id] ? " <i>" + counts[f.id] + "</i>" : "") + "</button>").join("") + "</div>" +
    '<div id="leadlist" class="lead-list">' + listHtml() + "</div>";
}

// ---------------- detail ----------------
function field(label, value, extra) { return value ? '<div class="kv"><span>' + esc(label) + "</span><div>" + (extra || esc(value)) + "</div></div>" : ""; }

function detailHtml(l) {
  const today = todayISO(), now = Date.now();
  const acts = (L.actsByLead(state.db.acts)[l.id]) || [];
  const won = l.status === "won";
  const pitch = L.pitchFor(l);
  const left = L.claimDaysLeft(l, acts, now);
  const call = telHref(l.phone), sms = smsHref(l.phone), mail = mailHref(l.email), map = l.city ? mapHref(l) : "";
  const contact = '<div class="actions-row">' +
    (call ? '<a class="btn" href="' + esc(call) + '" data-ext>' + icon("phone", "sm") + " Call</a>" : '<span class="btn off">' + icon("phone", "sm") + " Call</span>") +
    (sms ? '<a class="btn" href="' + esc(sms) + '" data-ext>' + icon("sms", "sm") + " Text</a>" : "") +
    (mail ? '<a class="btn" href="' + esc(mail) + '" data-ext>' + icon("mail", "sm") + " Email</a>" : "") +
    (map ? '<a class="btn" href="' + esc(map) + '" data-ext>' + icon("map", "sm") + " Map</a>" : "") + "</div>";
  const banners = [];
  if (l._blocked === "claimed") banners.push('<div class="banner bad"><b>Another scout logged this business first.</b> It is not on your list at HEX. Change the name or town if it is a different place, or delete it.</div>');
  else if (l._blocked) banners.push('<div class="banner bad"><b>HEX could not save this lead.</b> ' + esc(l._blockedDetail || "Check the business name and town, then save again.") + "</div>");
  if (won) banners.push('<div class="banner good"><b>Won.</b> HEX marked this one as a sale. Your pay for it shows on the Pay tab once it is added to your statement.</div>');
  if (l.status === "lost") banners.push('<div class="banner dim">Marked not a fit. You can reopen it by changing the status.</div>');

  const statusOpts = L.STATUSES.filter((s) => s.scoutCanSet).map((s) => '<option value="' + s.id + '"' + (l.status === s.id ? " selected" : "") + ">" + esc(s.label) + "</option>").join("");
  const quick = [["Tomorrow", 1], ["In 3 days", 3], ["Next week", 7], ["In 2 weeks", 14]].map(([lab, n]) => '<button class="btn sm" data-act="lead.when" data-n="' + n + '">' + lab + "</button>").join("");

  return '<div class="detail-in">' +
    '<div class="dh"><a class="back" href="#/leads" aria-label="Back to leads">' + icon("back") + '</a><div class="dh-t"><h2>' + esc(l.business) + '</h2><p>' + esc([l.city, l.industry].filter(Boolean).join(" · ")) + "</p></div>" +
    '<button class="icon-btn" data-act="lead.edit" aria-label="Edit lead">' + icon("edit") + "</button></div>" +
    banners.join("") + contact +
    '<div class="card"><div class="two">' +
    '<label>Status' + (won ? '<input value="Won" disabled>' : '<select id="d-status">' + statusOpts + "</select>") + "</label>" +
    '<label>How warm<div class="temps" role="radiogroup">' + L.TEMPS.map((t) => '<button type="button" role="radio" aria-checked="' + (l.temp === t.id) + '" class="tp t-' + t.id + (l.temp === t.id ? " on" : "") + '" data-act="lead.temp" data-t="' + t.id + '" title="' + esc(t.hint) + '">' + esc(t.label) + "</button>").join("") + "</div></label></div></div>" +

    (pitch ? '<div class="card pitch ' + pitch.kind + '"><h3>' + (pitch.kind === "demo" ? "Show them " + esc(pitch.match) : "Custom build: " + esc(pitch.match)) + "</h3><p>" + esc(pitch.text) + '</p><p class="hint"><b>Look for:</b> ' + esc(pitch.pain) + "</p>" +
      (pitch.kind === "demo" ? '<div class="actions-row"><a class="btn sm" href="' + esc(pitch.url) + '" data-ext>' + icon("link", "sm") + " Open demo</a><button class=\"btn sm\" data-act=\"lead.copydemo\" data-url=\"" + esc(pitch.url) + "\">" + icon("copy", "sm") + " Copy link</button></div>" : "") + "</div>" : "") +

    '<div class="card"><h3>Next step</h3>' +
    '<label>What happens next<input id="d-next" value="' + esc(l.nextStep) + '" placeholder="e.g. Call back about the walkthrough" maxlength="200"></label>' +
    '<label>Date<input id="d-date" type="date" value="' + esc(l.nextDate) + '"></label>' +
    '<div class="actions-row">' + quick + '<button class="btn sm" data-act="lead.when" data-n="0">Clear</button></div>' +
    '<button class="btn primary" data-act="lead.savenext">Save next step</button></div>' +

    '<div class="card"><h3>Log what happened</h3><div class="actions-row">' +
    [["call", "Call"], ["visit", "Visit"], ["email", "Email"], ["text", "Text"], ["note", "Note"]].map(([k, lab]) => '<button class="btn" data-act="lead.log" data-k="' + k + '">' + lab + "</button>").join("") + "</div></div>" +

    '<div class="card"><h3>Send an email</h3><p class="hint">Filled in from this lead and your profile.</p><div class="actions-row">' +
    EMAILS.map((e) => '<button class="btn" data-act="lead.email" data-k="' + e.key + '">' + icon("mail", "sm") + " " + esc(e.title.replace(/ \(.*\)/, "")) + "</button>").join("") + "</div></div>" +

    '<div class="card"><h3>Details</h3>' +
    field("Decision-maker", [l.contactName, l.contactRole].filter(Boolean).join(", ")) + field("Phone", l.phone) + field("Email", l.email) +
    field("Best times", l.bestTime) + field("Address", l.address) + field("Current setup", l.setup) + field("Pain point", l.pain, esc(l.pain).replace(/\n/g, "<br>")) +
    field("Devices", l.devices) + field("Notes", l.notes, esc(l.notes).replace(/\n/g, "<br>")) +
    (left !== null && !l._blocked ? field("Your claim", left > 0 ? "Yours for about " + left + " more days. Any activity renews it." : "Ending. Log activity to keep it.") : "") +
    field("Logged", niceDateTime(l.createdAt)) + "</div>" +

    '<div class="card"><h3>Timeline</h3>' + (acts.length ? '<ul class="tl">' + acts.map((a) =>
      '<li class="k-' + a.kind + '"><div class="tl-h"><b>' + esc(({ call: "Call", visit: "Visit", email: "Email", text: "Text", note: "Note", status: "HEX" })[a.kind] || a.kind) + "</b><span>" + esc(niceDateTime(a.at)) + "</span>" +
      (a.kind !== "status" ? '<button class="icon-btn sm" data-act="lead.rmact" data-id="' + esc(a.id) + '" aria-label="Delete entry">' + icon("x", "xs") + "</button>" : "") + "</div><p>" + esc(a.text).replace(/\n/g, "<br>") + "</p></li>").join("") + "</ul>" : '<p class="hint">Nothing logged yet.</p>') + "</div>" +
    (won ? "" : '<div class="danger-zone"><button class="btn danger sm" data-act="lead.delete">Delete this lead</button></div>') + "</div>";
}

// ---------------- form ----------------
function formHtml(l, isNew) {
  const devs = String(l.devices || "").split(/\s*,\s*/).filter(Boolean);
  const ind = INDUSTRIES.map((i) => '<option value="' + esc(i.name) + '"></option>').join("") + '<option value="' + OTHER_INDUSTRY + '"></option>';
  const open = isNew ? "" : " open";
  return '<div class="detail-in"><div class="dh"><a class="back" href="' + (isNew ? "#/leads" : "#/lead/" + esc(l.id)) + '" aria-label="Cancel">' + icon("back") + '</a><div class="dh-t"><h2>' + (isNew ? "Add a lead" : "Edit lead") + "</h2><p>" + (isNew ? "Log it before you leave the parking lot." : esc(l.business)) + "</p></div></div>" +
    '<form id="lf" class="card" novalidate><div class="err" id="ferr" role="alert"></div>' +
    '<label>Business name *<input name="business" value="' + esc(l.business) + '" maxlength="120" autocomplete="off" required></label>' +
    '<label>Town or city *<input name="city" value="' + esc(l.city) + '" maxlength="80" autocomplete="off" required></label>' +
    '<label>Industry<input name="industry" list="inds" value="' + esc(l.industry) + '" maxlength="80" placeholder="Start typing, e.g. auto repair" autocomplete="off"></label><datalist id="inds">' + ind + "</datalist>" +
    '<div class="two"><label>Owner or manager<input name="contactName" value="' + esc(l.contactName) + '" maxlength="100" autocomplete="off"></label>' +
    '<label>Their role<input name="contactRole" value="' + esc(l.contactRole) + '" maxlength="60" placeholder="Owner, manager..." autocomplete="off"></label></div>' +
    '<div class="two"><label>Direct cell or phone<input name="phone" type="tel" value="' + esc(l.phone) + '" maxlength="40" autocomplete="off"></label>' +
    '<label>Direct email<input name="email" type="email" value="' + esc(l.email) + '" maxlength="160" autocapitalize="off" autocomplete="off"></label></div>' +
    '<label>How warm<div class="temps" role="radiogroup">' + L.TEMPS.map((t) => '<label class="tp t-' + t.id + '"><input type="radio" name="temp" value="' + t.id + '"' + (l.temp === t.id ? " checked" : "") + "><span>" + t.label + "<small>" + esc(t.hint) + "</small></span></label>").join("") + "</div></label>" +
    '<details' + open + '><summary>More details</summary>' +
    '<label>Best days and times to reach them<input name="bestTime" value="' + esc(l.bestTime) + '" maxlength="120" autocomplete="off"></label>' +
    '<label>Street address<input name="address" value="' + esc(l.address) + '" maxlength="160" autocomplete="off"></label>' +
    '<label>What they use today<input name="setup" value="' + esc(l.setup) + '" maxlength="200" placeholder="Paper, spreadsheets, a specific app" autocomplete="off"></label>' +
    '<label>Their biggest daily frustration<textarea name="pain" rows="3" maxlength="500">' + esc(l.pain) + "</textarea></label>" +
    '<fieldset><legend>Devices they use</legend><div class="checks">' + DEVICE_OPTIONS.map((d) => '<label class="ck"><input type="checkbox" name="dev" value="' + esc(d) + '"' + (devs.includes(d) ? " checked" : "") + "> " + esc(d) + "</label>").join("") + "</div></fieldset>" +
    '<label>Next step<input name="nextStep" value="' + esc(l.nextStep) + '" maxlength="200" placeholder="Walkthrough booked, or send follow-up email" autocomplete="off"></label>' +
    '<label>Next step date<input name="nextDate" type="date" value="' + esc(l.nextDate) + '"></label>' +
    '<label>Notes<textarea name="notes" rows="4" maxlength="3000">' + esc(l.notes) + "</textarea></label></details>" +
    '<div class="row end sticky-actions"><a class="btn" href="' + (isNew ? "#/leads" : "#/lead/" + esc(l.id)) + '">Cancel</a><button class="btn primary" id="fsave" type="submit">' + (isNew ? "Save lead" : "Save changes") + "</button></div></form></div>";
}

function readForm(form, base) {
  const f = new FormData(form), v = (k) => clip(f.get(k), 3000);
  return Object.assign({}, base, {
    business: clip(f.get("business"), 120), city: clip(f.get("city"), 80), industry: clip(f.get("industry"), 80), contactName: clip(f.get("contactName"), 100),
    contactRole: clip(f.get("contactRole"), 60), phone: clip(f.get("phone"), 40), email: clip(f.get("email"), 160), temp: f.get("temp") || "cold",
    bestTime: clip(f.get("bestTime"), 120), address: clip(f.get("address"), 160), setup: clip(f.get("setup"), 200), pain: String(f.get("pain") || "").trim().slice(0, 500),
    devices: f.getAll("dev").join(", "), nextStep: clip(f.get("nextStep"), 200), nextDate: /^\d{4}-\d{2}-\d{2}$/.test(String(f.get("nextDate") || "")) ? String(f.get("nextDate")) : "",
    notes: String(f.get("notes") || "").trim().slice(0, 3000)
  });
}

function mountForm(el, base, isNew) {
  const form = el.querySelector("#lf");
  const err = (m) => { el.querySelector("#ferr").textContent = m || ""; if (m) el.querySelector("#ferr").scrollIntoView({ block: "nearest" }); };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const lead = readForm(form, base);
    const problem = L.leadProblem(lead);
    if (problem) return err(problem);
    const dup = L.findOwnDuplicate(state.db, lead.business, lead.city, lead.id);
    if (dup) { err("You already have " + dup.business + " in " + dup.city + "."); toast("Already on your list", "bad"); return go("#/lead/" + dup.id); }
    const btn = el.querySelector("#fsave"); btn.disabled = true; btn.textContent = "Checking...";
    const changedName = isNew || lead.business !== base.business || lead.city !== base.city;
    if (changedName) {
      const claimed = await checkClaim(lead.business, lead.city, isNew ? "" : lead.id);
      if (claimed) { btn.disabled = false; btn.textContent = isNew ? "Save lead" : "Save changes"; return err("Another HEX scout already logged " + lead.business + " in " + lead.city + ". It is theirs for now, so pick a different business."); }
    }
    let saved;
    if (isNew) saved = addLead(lead); else saved = saveLead(lead);
    toast(isNew ? "Lead saved" : "Changes saved");
    queueSync(400);
    go("#/lead/" + saved.id);
  });
}

// ---------------- the screen ----------------
export function renderLeads(el, route) {
  current = { id: route.id || "", mode: route.mode || "" };
  const lead = current.id && current.id !== "new" ? state.db.leads[current.id] : null;
  const showDetail = current.mode === "new" || (lead && !lead.deleted);
  el.innerHTML = '<div class="split' + (showDetail ? " detail-open" : "") + '"><section class="pane list">' + listPane() + '</section><section class="pane detail" id="detail">' +
    (current.mode === "new" ? "" : lead && !lead.deleted ? "" : '<div class="empty big">' + (current.id ? "That lead is gone." : "Pick a lead on the left, or add a new one.") + "</div>") + "</section></div>";
  const det = el.querySelector("#detail");
  if (current.mode === "new") {
    const base = L.newLead({ temp: "cold" });
    det.innerHTML = formHtml(base, true); mountForm(det, base, true);
    const f = det.querySelector("input[name=business]"); if (f) f.focus();
  } else if (lead && !lead.deleted) {
    if (current.mode === "edit") { det.innerHTML = formHtml(lead, false); mountForm(det, lead, false); }
    else det.innerHTML = detailHtml(lead);
  }
  const q = el.querySelector("#lq");
  q.addEventListener("input", () => { query = q.value; const lst = el.querySelector("#leadlist"); if (lst) lst.innerHTML = listHtml(); });
  const sel = el.querySelector("#d-status");
  if (sel) sel.addEventListener("change", () => saveLead(Object.assign({}, state.db.leads[current.id], { status: sel.value })));
}

// Called when data changes (a sync, an edit). Keeps what the scout is typing.
export function refreshLeads(el) {
  if (!el.querySelector(".split")) return;
  const lst = el.querySelector("#leadlist"); if (lst) lst.innerHTML = listHtml();
  const filters = el.querySelector(".filters"); if (filters) { const t = listPane(); const tmp = document.createElement("div"); tmp.innerHTML = t; const nf = tmp.querySelector(".filters"); if (nf) filters.innerHTML = nf.innerHTML; }
  if (current.mode) return;                        // never redraw a form
  const lead = state.db.leads[current.id];
  const det = el.querySelector("#detail");
  if (!det || !lead || lead.deleted) return;
  const typing = det.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if (typing) return;
  const top = det.scrollTop; det.innerHTML = detailHtml(lead); det.scrollTop = top;
  const sel = det.querySelector("#d-status");
  if (sel) sel.addEventListener("change", () => saveLead(Object.assign({}, state.db.leads[current.id], { status: sel.value })));
}

const cur = () => state.db.leads[current.id];
act("lead.new", () => go("#/lead/new"));
act("lead.edit", () => go("#/lead/" + current.id + "/edit"));
act("lead.filter", (b) => { filter = b.dataset.f; const el = document.getElementById("main"); const lst = el.querySelector("#leadlist"); lst.innerHTML = listHtml(); el.querySelectorAll(".fchip").forEach((c) => c.classList.toggle("on", c.dataset.f === filter)); });
act("lead.temp", (b) => { const l = cur(); if (l) saveLead(Object.assign({}, l, { temp: b.dataset.t })); });
act("lead.when", (b) => {
  const n = Number(b.dataset.n); const dateEl = document.getElementById("d-date");
  if (n === 0) { dateEl.value = ""; document.getElementById("d-next").value = ""; } else dateEl.value = addDays(todayISO(), n);
});
act("lead.savenext", () => {
  const l = cur(); if (!l) return;
  const nd = document.getElementById("d-date").value;
  saveLead(Object.assign({}, l, { nextStep: clip(document.getElementById("d-next").value, 200), nextDate: /^\d{4}-\d{2}-\d{2}$/.test(nd) ? nd : "" }));
  toast("Next step saved");
});
act("lead.copydemo", (b) => copy(b.dataset.url, "Demo link copied"));
act("lead.rmact", async (b) => { if (await confirmDialog("Delete this entry?", "It will be removed from the timeline.", "Delete", true)) removeActivity(b.dataset.id); });
act("lead.delete", async () => {
  const l = cur(); if (!l) return;
  if (await confirmDialog("Delete " + l.business + "?", "This frees the business for any scout to log. It cannot be undone.", "Delete lead", true)) { removeLead(l.id); toast("Lead deleted"); queueSync(400); go("#/leads"); }
});
act("lead.log", (b) => {
  const l = cur(); if (!l) return;
  const kind = b.dataset.k, title = ({ call: "Log a call", visit: "Log a visit", email: "Log an email", text: "Log a text", note: "Add a note" })[kind];
  const hint = ({ call: "What did they say?", visit: "Who did you talk to? What did they say?", email: "What did you send?", text: "What did you send?", note: "What do you want to remember?" })[kind];
  sheet(title, '<label>' + esc(hint) + '<textarea id="lg-t" rows="4" maxlength="2000" placeholder="Short is fine"></textarea></label>' +
    '<label>Follow up on<input id="lg-d" type="date" value="' + esc(l.nextDate) + '"></label><div class="actions-row">' +
    [["Tomorrow", 1], ["In 3 days", 3], ["Next week", 7]].map(([lab, n]) => '<button type="button" class="btn sm" data-q="' + n + '">' + lab + "</button>").join("") + '</div><div class="err" id="lg-e"></div><div class="row end"><button class="btn" data-sheet-close>Cancel</button><button class="btn primary" id="lg-ok">Save</button></div>', (el, close) => {
      el.querySelectorAll("[data-q]").forEach((q) => q.addEventListener("click", () => { el.querySelector("#lg-d").value = addDays(todayISO(), Number(q.dataset.q)); }));
      el.querySelector("#lg-ok").addEventListener("click", () => {
        const text = el.querySelector("#lg-t").value.trim();
        if (!text) { el.querySelector("#lg-e").textContent = "Write a line about it first."; return; }
        logActivity(l.id, kind, text);
        const d = el.querySelector("#lg-d").value;
        const fresh = state.db.leads[l.id];
        if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d !== fresh.nextDate) saveLead(Object.assign({}, fresh, { nextDate: d, nextStep: fresh.nextStep || "Follow up" }));
        close(); toast("Logged"); queueSync(400);
      });
    });
});
act("lead.email", (b) => {
  const l = cur(); if (!l) return;
  const t = EMAILS.find((e) => e.key === b.dataset.k); if (!t) return;
  const u = state.session.user;
  const subs = t.subjects.map((s) => L.fillTemplate(s, l, u));
  const body = L.fillTemplate(t.body, l, u);
  const missing = [!u.name && "your name", !u.phone && "your phone number"].filter(Boolean);
  sheet(t.title, (missing.length ? '<div class="banner dim">Add ' + esc(missing.join(" and ")) + " on the Me tab so it fills in here.</div>" : "") +
    '<label>Subject<select id="em-s">' + subs.map((s) => "<option>" + esc(s) + "</option>").join("") + "</select></label>" +
    '<label>Message<textarea id="em-b" rows="12">' + esc(body) + "</textarea></label>" +
    '<div class="row end wrap"><button class="btn" id="em-c">' + icon("copy", "sm") + ' Copy message</button><button class="btn primary" id="em-o">' + icon("mail", "sm") + " Open in my email</button></div>", (el, close) => {
      const subj = () => el.querySelector("#em-s").value, txt = () => el.querySelector("#em-b").value;
      el.querySelector("#em-c").addEventListener("click", () => copy("Subject: " + subj() + "\n\n" + txt(), "Email copied"));
      el.querySelector("#em-o").addEventListener("click", () => {
        const href = mailHref(l.email || "to@example.com", subj(), txt());
        openUrl(l.email ? href : href.replace("to@example.com", ""));
        logActivity(l.id, "email", (b.dataset.k === "cold" ? "Opened the intro email: " : "Opened the follow-up email: ") + subj());
        close(); queueSync(400);
      });
    });
});
