// SalonHub demo page: launch gate, demo reset, mobile nav (single app, no view tabs).
(function () {
  "use strict";

  // Storage keys used by the demo app (see /demos/salonhub/index.html).
  var DEMO_KEYS = ["salonhub_demo_v2", "salonhub_state_v1", "salonhub_theme_v1"];

  var stage = document.getElementById("wf-stage");
  var hint = document.getElementById("wf-hint");
  var launchBtn = document.getElementById("wf-launch-btn");
  var resetBtn = document.getElementById("wf-reset");
  var frames = [document.getElementById("wf-frame-hub")];

  var HINT = "<strong>SalonHub.</strong> On first launch tap <em>Quick Demo Launch</em>. Owner PIN <strong>1234</strong> unlocks everything; stylist PINs are <strong>1111</strong>, <strong>2222</strong> and <strong>3333</strong>.";
  if (hint) hint.innerHTML = HINT;

  function loadFrames() {
    frames.forEach(function (f) {
      if (f && !f.getAttribute("src")) f.setAttribute("src", f.getAttribute("data-src"));
    });
  }

  function launch() {
    stage.setAttribute("data-launched", "true");
    loadFrames();
    var active = frames[0];
    if (active) { try { active.focus(); } catch (e) {} }
  }

  if (launchBtn) launchBtn.addEventListener("click", launch);

  // Reset: blank both frames first (so nothing re-saves old data while unloading),
  // clear the demo storage, then bring the apps back fresh.
  var resetArmed = false;
  var resetTimer = null;
  function disarm() {
    resetArmed = false;
    if (resetBtn) resetBtn.textContent = "Reset demo data";
  }
  function doReset() {
    var wasLaunched = stage.getAttribute("data-launched") === "true";
    frames.forEach(function (f) { if (f) f.setAttribute("src", "about:blank"); });
    setTimeout(function () {
      DEMO_KEYS.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
      if (wasLaunched) {
        frames.forEach(function (f) { if (f) f.setAttribute("src", f.getAttribute("data-src")); });
      } else {
        frames.forEach(function (f) { if (f) f.removeAttribute("src"); });
      }
      if (resetBtn) {
        resetBtn.textContent = "Demo data reset";
        setTimeout(disarm, 2200);
      }
    }, 120);
  }
  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      if (!resetArmed) {
        resetArmed = true;
        resetBtn.textContent = "Click again to confirm";
        clearTimeout(resetTimer);
        resetTimer = setTimeout(disarm, 4000);
        return;
      }
      clearTimeout(resetTimer);
      resetArmed = false;
      doReset();
    });
  }

  // Mobile nav
  var toggle = document.getElementById("nav-toggle");
  var nav = document.getElementById("primary-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target && e.target.tagName === "A") {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Deep link: /salonhub/#demo scrolls to the demo.
})();
