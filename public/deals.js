// Founding deals: which ones are on. When a deal's spots are gone, set it to false under "deals" in /site-config.json
// and every banner, card and price note for it disappears from the whole site.
//   data-deal="solo"      shown while that deal is on    ("any" = while at least one is on)
//   data-deal-off="solo"  shown once it's over
(function () {
  "use strict";
  var on = { solo: true, wrenchflow: true, pawflow: true, salonhub: true };
  function apply() {
    window.HEX_DEALS = on;
    var any = Object.keys(on).some(function (k) { return on[k]; });
    function live(k) { return k === "any" ? any : on[k] !== false; }
    document.querySelectorAll("[data-deal]").forEach(function (el) { el.hidden = !live(el.getAttribute("data-deal")); });
    document.querySelectorAll("[data-deal-off]").forEach(function (el) { el.hidden = live(el.getAttribute("data-deal-off")); });
    document.dispatchEvent(new Event("hexdeals"));
  }
  apply();
  fetch("/site-config.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (cfg) {
    if (!cfg || !cfg.deals) return;
    Object.keys(on).forEach(function (k) { if (k in cfg.deals) on[k] = cfg.deals[k] !== false; });
    apply();
  }).catch(function () {});
})();
