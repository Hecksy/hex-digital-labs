// Own or rent: what a subscription costs over three years, next to buying the app once.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, app = $("calc-app"), seats = $("calc-seats"), fee = $("calc-fee");
  var money = function (n) { return "$" + n.toLocaleString("en-CA"); };
  function draw() {
    var opt = app.options[app.selectedIndex], solo = !!opt.dataset.solo;
    if (solo) seats.value = 1;
    seats.disabled = solo;
    var rent = seats.value * fee.value * 36, once = Number(opt.value), saved = rent - once;
    $("calc-seats-val").textContent = seats.value;
    $("calc-fee-val").textContent = money(Number(fee.value));
    $("calc-saas-total").textContent = money(rent);
    $("calc-hex-total").textContent = money(once);
    $("calc-savings").textContent = saved > 0 ? money(saved) : "Nothing yet";
  }
  [app, seats, fee].forEach(function (el) { el.addEventListener("input", draw); });
  draw();
})();
