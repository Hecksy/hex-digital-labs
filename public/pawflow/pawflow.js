// PawFlow demo page: view tabs, launch gate, demo reset, mobile nav.
(function () {
  "use strict";

  // Storage keys used by the two demo apps (see /demos/pawflow/*.html).
  var DEMO_KEYS = ["pawflow_office_hub_v110", "pawflow_staff_app_v110"];

  var stage = document.getElementById("wf-stage");
  var hint = document.getElementById("wf-hint");
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".wf-tab"));
  var launchBtn = document.getElementById("wf-launch-btn");
  var resetBtn = document.getElementById("wf-reset");
  var frames = [document.getElementById("wf-frame-hub"), document.getElementById("wf-frame-tech")];

  var HINTS = {
    hub: "<strong>Office Hub.</strong> Sign in with PIN <strong>0000</strong> (Owner) for revenue, margin and payroll, or <strong>3333</strong> (Front Desk) to see the view with no financials. On first launch the setup wizard opens; use <em>Jump Straight Into Demo</em> to skip it.",
    tech: "<strong>Staff App.</strong> Sign in with PIN <strong>1111</strong> to clock in as the Lead Groomer, then open a pet and tap through the 8-point checklist.",
    both: "<strong>Side by side.</strong> Check a pet in at the Office Hub and it shows up on the Staff App. Request an add-on in the Staff App and approve it in the Office Hub."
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

  // Deep link: /pawflow/#demo-both opens side by side, etc.
  var m = /^#demo-(hub|tech|both)$/.exec(location.hash);
  setView(m ? m[1] : "hub");
  if (m) {
    var el = document.getElementById("demo");
    if (el) el.scrollIntoView();
  }
})();
