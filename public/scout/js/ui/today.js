import { esc, niceDate, money, firstName } from "../util.js";
import * as L from "../logic.js";
import { state } from "../store.js";
import { cleanStatement } from "../logic.js";
import { icon } from "./dom.js";

function row(l, today, extra) {
  return '<a class="lead-row" href="#/lead/' + esc(l.id) + '"><div class="lr-top"><b>' + esc(l.business) + '</b><span class="lr-city">' + esc(l.city) + "</span></div>" +
    '<div class="lr-sub">' + esc(l.nextStep || l.contactName || l.industry || "") + '</div><div class="chips">' + (extra || "") +
    '<span class="chip st-' + l.status + '">' + esc(L.statusLabel(l.status)) + "</span></div></a>";
}
function section(title, hint, rows, emptyText) {
  return '<section class="card"><h3>' + esc(title) + (rows.length ? " <i>" + rows.length + "</i>" : "") + "</h3>" + (hint ? '<p class="hint">' + esc(hint) + "</p>" : "") +
    (rows.length ? '<div class="lead-list flat">' + rows.join("") + "</div>" : '<p class="muted">' + esc(emptyText) + "</p>") + "</section>";
}

export function renderToday(el) {
  const v = L.todayView(state.db, Date.now());
  const user = state.session.user;
  const st = cleanStatement(state.db.statement);
  const hour = new Date().getHours();
  const hi = (hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening") + (user.name ? ", " + esc(firstName(user.name)) : "");
  const byLead = L.actsByLead(state.db.acts);
  el.innerHTML = '<div class="page"><header class="ph"><h1>' + hi + "</h1><p>" + esc(niceDate(v.today, v.today)) + " · " + v.open + " open " + (v.open === 1 ? "lead" : "leads") + "</p></header>" +
    '<div class="stats">' +
    '<div class="stat"><b>' + v.thisWeek.logged + "</b><span>leads logged this week</span></div>" +
    '<div class="stat"><b>' + v.thisWeek.contacts + "</b><span>contacts this week</span></div>" +
    '<div class="stat"><b>' + v.thisWeek.demos + "</b><span>demos booked</span></div>" +
    '<div class="stat good"><b>' + v.won + "</b><span>won</span></div></div>" +
    '<div class="grid2"><div>' +
    section("Follow up today", "Overdue first.", v.due.map((l) => row(l, v.today, '<span class="chip warn">' + icon("clock", "xs") + " " + esc(niceDate(l.nextDate, v.today)) + "</span>")), "Nothing due. Nice. Go find new leads.") +
    section("Hot leads", "They wanted a demo. Don't let these cool off.", v.hot.map((l) => row(l, v.today, '<span class="chip t-hot">Hot</span>')), "No hot leads right now.") +
    (v.expiring.length ? section("Claims about to end", "Log any activity to keep them. After 60 quiet days another scout can take the business.", v.expiring.map((l) => row(l, v.today, '<span class="chip warn">' + Math.max(0, L.claimDaysLeft(l, byLead[l.id], Date.now())) + " d left</span>")), "") : "") +
    "</div><div>" +
    '<section class="card"><h3>Your pay</h3>' + (st ?
      '<div class="big-n">' + money(st.owed) + '</div><p class="hint">HEX owes you · as of ' + esc(niceDate(st.asOf, v.today) || "last update") + "</p>" +
      '<div class="meter"><div style="width:' + Math.min(100, Math.round(st.week.count / st.week.need * 100)) + '%"></div></div><p class="hint">' + st.week.count + " of " + st.week.need + " closed sales this week for the " + money(st.terms.weeklyBonus, 0) + " weekly bonus.</p>" +
      '<a class="btn sm" href="#/pay">See the breakdown</a>' :
      '<p class="muted">No statement yet. When HEX closes a sale from one of your leads it shows up here.</p><a class="btn sm" href="#/pay">How pay works</a>') + "</section>" +
    '<section class="card"><h3>Out in the field</h3><p class="hint">Your script, the answers to objections, and the questions to ask.</p><div class="actions-row"><a class="btn" href="#/playbook/script">The script</a><a class="btn" href="#/playbook/questions">Questions</a><a class="btn" href="#/playbook/industries">Who to target</a></div></section>' +
    "</div></div></div>";
}
