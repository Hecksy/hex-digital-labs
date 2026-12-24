// SOLO demo pages: phone or laptop view, launch gate, demo reset, mobile nav. One app, one frame.
(function () {
  "use strict";
  var stage = document.getElementById("wf-stage"), frame = document.getElementById("wf-frame");
  var launchBtn = document.getElementById("wf-launch-btn"), resetBtn = document.getElementById("wf-reset"), full = document.getElementById("solo-full");
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".solo-tabs .wf-tab"));
  var KEY = stage.getAttribute("data-key"); // where this demo keeps its sample data (see /demos/*/solo.html)

  function setView(v) {
    stage.setAttribute("data-view", v);
    tabs.forEach(function (t) { var on = t.getAttribute("data-view") === v; t.setAttribute("aria-pressed", on ? "true" : "false"); t.setAttribute("aria-selected", on ? "true" : "false"); });
  }
  tabs.forEach(function (t) { t.addEventListener("click", function () { setView(t.getAttribute("data-view")); }); });
  setView("phone");

  launchBtn.addEventListener("click", function () {
    stage.setAttribute("data-launched", "true");
    frame.setAttribute("src", frame.getAttribute("data-src"));
    try { frame.focus(); } catch (e) {}
  });

  // Full screen carries on with the same sample data, so close the small copy first.
  if (full) full.addEventListener("click", function () { frame.setAttribute("src", "about:blank"); stage.setAttribute("data-launched", "false"); });

  // Reset: click twice. Close the app first so it can't save the old data again, then clear it.
  var armed = false, timer = null;
  function disarm() { armed = false; resetBtn.textContent = "Reset demo data"; }
  resetBtn.addEventListener("click", function () {
    clearTimeout(timer);
    if (!armed) { armed = true; resetBtn.textContent = "Click again to confirm"; timer = setTimeout(disarm, 4000); return; }
    armed = false; frame.setAttribute("src", "about:blank");
    setTimeout(function () {
      [KEY, KEY + ":here"].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
      try { indexedDB.deleteDatabase("hex_" + KEY); } catch (e) {}
      if (stage.getAttribute("data-launched") === "true") frame.setAttribute("src", frame.getAttribute("data-src"));
      resetBtn.textContent = "Demo data reset"; timer = setTimeout(disarm, 2200);
    }, 150);
  });

  // Mobile nav
  var toggle = document.getElementById("nav-toggle"), nav = document.getElementById("primary-nav");
  toggle.addEventListener("click", function () { toggle.setAttribute("aria-expanded", nav.classList.toggle("open") ? "true" : "false"); });
  nav.addEventListener("click", function (e) { if (e.target && e.target.tagName === "A") { nav.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); } });
})();
