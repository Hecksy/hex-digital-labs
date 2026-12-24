// WrenchFlow demo page: view tabs, launch gate, demo reset, mobile nav.
(function () {
  "use strict";

  // Storage keys used by the two demo apps (see /demos/wrenchflow/*.html).
  var DEMO_KEYS = ["wrenchflow_office_demo_v220", "wrenchflow_tech_app_demo_v220"];
  var DEMO_MAIL = ["hexdemo:wrenchflow:office", "hexdemo:wrenchflow:field"];

  var stage = document.getElementById("wf-stage");
  var hint = document.getElementById("wf-hint");
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".wf-tab"));
  var launchBtn = document.getElementById("wf-launch-btn");
  var resetBtn = document.getElementById("wf-reset");
  var frames = [document.getElementById("wf-frame-hub"), document.getElementById("wf-frame-tech")];

  var HINTS = {
    hub: "<strong>Office Hub.</strong> Sign in with PIN <strong>0000</strong> (Owner) to see money, pay and settings, or <strong>3333</strong> (Service Advisor) to see it with the money hidden. Then try <strong>See it as</strong> at the top to watch it change for a mobile mechanic.",
    tech: "<strong>Tech App.</strong> Sign in with PIN <strong>1111</strong> to clock in as the Lead Mechanic, then open a job, tap <strong>Check</strong> and try the tire and brake gauge.",
    both: "<strong>Side by side.</strong> Add a job in the Office Hub, put Austin on it, and it shows up in the Tech App. Ask for a part in the Tech App and say yes in the Office Hub."
  };

  function setView(view) {
    if (!HINTS[view]) view = "hub";
    stage.setAttribute("data-view", view);
    tabs.forEach(function (t) {
      t.setAttribute("aria-selected", t.getAttribute("data-view") === view ? "true" : "false");
    });
    hint.innerHTML = HINTS[view];
  }

  function loadFrames() {
    frames.forEach(function (f) {
      if (f && !f.getAttribute("src")) f.setAttribute("src", f.getAttribute("data-src"));
    });
  }

  function launch() {
    stage.setAttribute("data-launched", "true");
    loadFrames(); // both load, so they keep syncing while you switch tabs
    var active = frames[stage.getAttribute("data-view") === "tech" ? 1 : 0];
    if (active) { try { active.focus(); } catch (e) {} }
  }

  tabs.forEach(function (t) {
    t.addEventListener("click", function () { setView(t.getAttribute("data-view")); });
  });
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
      DEMO_MAIL.forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
      DEMO_KEYS.forEach(function (k) {
        [k, k + ":here"].forEach(function (x) { try { localStorage.removeItem(x); } catch (e) {} });
        try { indexedDB.deleteDatabase("hex_" + k); } catch (e) {}
      });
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

  // Deep link: /wrenchflow/#demo-both opens side by side, etc.
  var m = /^#demo-(hub|tech|both)$/.exec(location.hash);
  setView(m ? m[1] : "hub");
  if (m) {
    var el = document.getElementById("demo");
    if (el) el.scrollIntoView();
  }
})();
