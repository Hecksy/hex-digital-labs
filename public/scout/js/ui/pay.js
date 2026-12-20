import { esc, money, niceDate, todayISO } from "../util.js";
import { state } from "../store.js";
import { cleanStatement, estimateSale, DEFAULT_TERMS } from "../logic.js";
import { act } from "./dom.js";

let estNet = "", estNth = 1;

function rules(T) {
  return '<section class="card"><h3>How you get paid</h3><ul class="plain">' +
    "<li><b>" + T.baseRatePct + "%</b> of the net sale on your first " + (T.accelAfter) + " closed sales each calendar month.</li>" +
    "<li><b>" + T.accelRatePct + "%</b> from the " + (T.accelAfter + 1) + "th closed sale in the month on.</li>" +
    "<li><b>" + money(T.stipend, 0) + "</b> stipend for every closed sale.</li>" +
    "<li><b>" + money(T.weeklyBonus, 0) + "</b> bonus for " + T.weeklyBonusMin + " or more closed sales in a Monday to Sunday week.</li>" +
    "<li>A sale counts when the client has <b>signed and their payment has cleared</b>. HEX marks it Won, you cannot.</li>" +
    "<li>If a client refunds inside " + T.clawbackDays + " days, the commission on that sale comes back out.</li></ul>" +
    '<p class="hint">This page is a summary. Your signed contractor agreement is what decides.</p></section>';
}
function estimator(T) {
  const e = estimateSale(estNet, estNth, T);
  return '<section class="card"><h3>Estimate a sale</h3><p class="hint">A guide only. HEX works out the real number from the final invoice.</p><div class="two">' +
    '<label>Sale amount (before tax)<input id="pe-net" inputmode="decimal" value="' + esc(estNet) + '" placeholder="1800"></label>' +
    '<label>Which sale this month<select id="pe-nth">' + [1, 2, 3, 4, 5, 6, 7, 8].map((n) => "<option value=\"" + n + "\"" + (estNth === n ? " selected" : "") + ">" + n + (n > T.accelAfter ? " (" + T.accelRatePct + "%)" : "") + "</option>").join("") + "</select></label></div>" +
    '<div class="est"><div><span>Commission</span><b>' + money(e.commission) + " <small>" + e.rate + "%</small></b></div><div><span>Stipend</span><b>" + money(e.stipend) + "</b></div><div class=\"tot\"><span>You earn</span><b>" + money(e.total) + "</b></div></div></section>";
}

export function renderPay(el) {
  const st = cleanStatement(state.db.statement);
  const T = st ? st.terms : DEFAULT_TERMS, today = todayISO();
  let html = '<div class="page"><header class="ph"><h1>Pay</h1><p>' + (st ? "Updated " + esc(niceDate(st.asOf, today) || "recently") : "Your statement appears here after your first sale") + "</p></header>";
  if (st) {
    const t = st.totals;
    html += '<div class="grid2"><div><section class="card"><h3>HEX owes you</h3><div class="big-n">' + money(st.owed) + "</div>" +
      (st.nextPayout ? '<p class="hint">Next payout ' + esc(niceDate(st.nextPayout, today)) + "</p>" : "") +
      '<div class="breakdown"><div><span>Commission</span><b>' + money(t.commission) + "</b></div><div><span>Stipends</span><b>" + money(t.stipend) + "</b></div><div><span>Weekly bonuses</span><b>" + money(t.bonus) + "</b></div>" +
      (t.clawback ? '<div class="neg"><span>Clawbacks</span><b>-' + money(Math.abs(t.clawback)) + "</b></div>" : "") + (t.adjustments ? "<div><span>Adjustments</span><b>" + money(t.adjustments) + "</b></div>" : "") +
      '<div><span>Already paid</span><b>' + (t.paid ? "-" : "") + money(Math.abs(t.paid)) + '</b></div><div class="tot"><span>Balance</span><b>' + money(t.balance || st.owed) + "</b></div></div></section>" +
      '<section class="card"><h3>This month and week</h3><p>' + st.month.count + " closed " + (st.month.count === 1 ? "sale" : "sales") + " this month. Your next one pays <b>" + (st.month.nextRate || (st.month.count >= T.accelAfter ? T.accelRatePct : T.baseRatePct)) + "%</b>.</p>" +
      '<div class="meter"><div style="width:' + Math.min(100, Math.round(st.week.count / st.week.need * 100)) + '%"></div></div><p class="hint">' + st.week.count + " of " + st.week.need + " this week for the " + money(T.weeklyBonus, 0) + " bonus" + (st.week.earned ? " (earned!)" : "") + ".</p></section>" +
      (st.pending.length ? '<section class="card"><h3>Waiting on payment</h3><p class="hint">Signed, but the client has not paid yet, so it does not count.</p><ul class="plain">' + st.pending.map((p) => "<li><b>" + esc(p.client) + "</b>" + (p.net ? " · " + money(p.net) : "") + "</li>").join("") + "</ul></section>" : "") +
      "</div><div>" +
      '<section class="card"><h3>Closed sales</h3>' + (st.sales.length ? '<div class="table"><div class="trow th"><span>Client</span><span>Sale</span><span>Rate</span><span>You earned</span></div>' + st.sales.map((s) =>
        '<div class="trow' + (s.clawed ? " clawed" : "") + '"><span><b>' + esc(s.client) + "</b><small>" + esc(niceDate(s.closedDate, today)) + (s.note ? " · " + esc(s.note) : "") + "</small></span><span>" + money(s.net) + "</span><span>" + s.rate + "%</span><span>" + (s.clawed ? "<s>" + money(s.commission + s.stipend) + "</s> <em>-" + money(Math.abs(s.clawback)) + "</em>" : money(s.commission + s.stipend)) + "</span></div>").join("") + "</div>" : '<p class="muted">No closed sales yet.</p>') + "</section></div></div>";
    html += '<div class="grid2"><div>' + rules(T) + "</div><div>" + estimator(T) + "</div></div>";
  } else {
    html += '<div class="grid2"><div>' + rules(T) + "</div><div>" + estimator(T) + '<section class="card"><h3>When do I get paid?</h3><p class="muted">Austin marks a lead Won in the Command Center after the client signs and pays. Your statement updates the next time the app syncs.</p></section></div></div>';
  }
  el.innerHTML = html + "</div>";
  wire(el, T);
}
function wire(el, T) {
  const net = el.querySelector("#pe-net"), nth = el.querySelector("#pe-nth");
  const redo = () => { estNet = net.value; estNth = Number(nth.value); const keep = document.activeElement === net; el.querySelector(".est").closest("section").outerHTML = estimator(T); wire(el, T); if (keep) { const n2 = el.querySelector("#pe-net"); n2.focus(); n2.setSelectionRange(n2.value.length, n2.value.length); } };
  net.addEventListener("input", redo); nth.addEventListener("change", redo);
}
