import { esc } from "../util.js";
import { SCRIPT, OBJECTIONS, EMAILS, QUALIFYING, RED_FLAGS, INTAKE, TIERS, INDUSTRIES, MISSION, DEMO_URLS, SITE_URL } from "../playbook-data.js";
import { state } from "../store.js";
import { act, icon, copy } from "./dom.js";

const SECTIONS = [["script", "Script"], ["objections", "Objections"], ["emails", "Emails"], ["questions", "Questions"], ["flags", "Red flags"], ["intake", "Intake"], ["industries", "Industries"]];
let openTier = 1;

function fillMe(text) {   // fill in the scout's own name; leave the prospect's blanks for the live conversation
  const u = state.session.user;
  return String(text).replace(/\[Scout Name\]/g, u.name || "[your name]").replace(/\[Scout Phone Number\]/g, u.phone || "[your phone]");
}
const say = (t) => '<blockquote class="say">' + esc(fillMe(t)).replace(/\n/g, "<br>") + "</blockquote>";

function script() {
  return '<p class="lead-p">' + esc(SCRIPT.intro) + "</p>" + SCRIPT.steps.map((s, i) => '<div class="card"><h3><span class="n">' + (i + 1) + "</span> " + esc(s.title) + "</h3>" +
    (s.say ? say(s.say) : "") + (s.ifNot ? '<p class="hint"><b>' + esc(s.ifNot.label) + "</b></p>" + say(s.ifNot.say) : "") +
    (s.variants ? s.variants.map((v) => '<p class="hint"><b>' + esc(v.label) + "</b></p>" + say(v.say)).join("") : "") + "</div>").join("") + '<div class="banner dim">' + esc(MISSION) + " You do not quote prices. HEX does that after the walkthrough.</div>";
}
function objections() {
  return OBJECTIONS.map((o) => '<div class="card"><h3>&ldquo;' + esc(o.q) + "&rdquo;</h3>" + say(o.a) + "</div>").join("") + '<div class="banner dim">Never quote a price. If they push, the answer is a flat quote after a 10-minute chat with the HEX team.</div>';
}
function emails() {
  return '<p class="lead-p">Open any lead to send these pre-filled. Here they are with your name and phone in place.</p>' + EMAILS.map((e) => '<div class="card"><h3>' + esc(e.title) + "</h3><p class=\"hint\"><b>Subject options</b></p><ul class=\"plain\">" + e.subjects.map((s) => "<li>" + esc(s) + "</li>").join("") + "</ul>" +
    '<pre class="mail">' + esc(fillMe(e.body)) + '</pre><button class="btn sm" data-act="pb.copy" data-k="' + e.key + '">' + icon("copy", "sm") + " Copy</button></div>").join("");
}
function questions() {
  return '<p class="lead-p">Five questions to qualify a shop in a couple of minutes. Listen for the green light.</p>' + QUALIFYING.map((q, i) => '<div class="card"><h3><span class="n">' + (i + 1) + "</span> " + esc(q.ask) + '</h3><p class="green"><b>Green light:</b> ' + esc(q.green) + "</p></div>").join("");
}
function flags() {
  return '<p class="lead-p">Politely move on, leave a link, and save your time for better shops.</p>' + RED_FLAGS.map((f) => '<div class="card flag"><h3>' + icon("flag", "sm") + " " + esc(f.title) + "</h3><p>" + esc(f.text) + "</p></div>").join("");
}
function intake() {
  return '<p class="lead-p">What to capture on every lead. The Add lead form follows this list.</p><div class="card"><ol class="plain num">' + INTAKE.map((i) => "<li><b>" + esc(i.field) + ".</b> " + esc(i.detail) + "</li>").join("") + '</ol></div><a class="btn primary" href="#/lead/new">' + icon("plus", "sm") + " Add a lead</a>";
}
function industries() {
  return '<p class="lead-p">Tier 1 is ready to demo today. Everything else is a custom build: pitch it as one and never promise a live demo.</p>' + TIERS.map((t) => {
    const rows = INDUSTRIES.filter((i) => i.tier === t.id);
    return '<div class="card tier"><button class="tier-h" data-act="pb.tier" data-t="' + t.id + '" aria-expanded="' + (openTier === t.id) + '"><span>' + esc(t.title) + "<small>" + rows.length + " industries</small></span><b>" + (openTier === t.id ? "−" : "+") + "</b></button>" +
      (openTier === t.id ? (t.note ? '<p class="hint">' + esc(t.note) + "</p>" : "") + rows.map((i) => '<div class="ind"><b>' + esc(i.name) + '</b><p><span class="k">Look for:</span> ' + esc(i.pain) + '</p><p><span class="k">HEX match:</span> ' + esc(i.match) +
        (i.demo ? ' · <a href="' + esc(DEMO_URLS[i.demo]) + '" data-ext>Open the demo</a>' : "") + "</p></div>").join("") : "") + "</div>";
  }).join("") + '<p class="hint">Demos: <a href="' + SITE_URL + '" data-ext>hexdigitallabs.com</a></p>';
}
const BODY = { script, objections, emails, questions, flags, intake, industries };

export function renderPlaybook(el, sec) {
  const s = BODY[sec] ? sec : "script";
  el.innerHTML = '<div class="page"><header class="ph"><h1>Playbook</h1><p>The HEX Lead Scout field kit. Works offline.</p></header>' +
    '<nav class="subnav" role="tablist">' + SECTIONS.map(([k, lab]) => '<a role="tab" class="' + (k === s ? "on" : "") + '" href="#/playbook/' + k + '">' + lab + "</a>").join("") + "</nav>" +
    '<div class="pb">' + BODY[s]() + "</div></div>";
}
act("pb.tier", (b) => { const t = Number(b.dataset.t); openTier = openTier === t ? 0 : t; renderPlaybook(document.getElementById("main"), "industries"); });
act("pb.copy", (b) => { const e = EMAILS.find((x) => x.key === b.dataset.k); if (e) copy("Subject: " + fillMe(e.subjects[0]) + "\n\n" + fillMe(e.body), "Email copied"); });
