// SalonHub — Salon logo: built into the client's copy (BRAND_CONFIG.logoData) or chosen by the owner (settings.logo).
window.SHLogo = (function () {
  var MAX_BYTES = 2 * 1024 * 1024;   // largest file we accept
  var MAX_SIDE = 512;                // pictures are shrunk to this many pixels on the long side
  var pending = null;                // logo picked in the setup wizard, saved when the wizard finishes

  function current() {
    var st = window.SHApp && window.SHApp.state;
    var own = st && st.settings && st.settings.logo;
    return own || (window.BRAND_CONFIG && window.BRAND_CONFIG.logoData) || "";
  }

  function img(src, alt) {
    var i = document.createElement("img"); i.src = src; i.alt = alt || ""; i.draggable = false; return i;
  }

  function renderBrand() {
    var src = current();
    var mark = document.getElementById("brand-mark"), cluster = document.getElementById("brand-cluster");
    if (!mark) return;
    mark.textContent = "";
    if (src) {
      mark.classList.add("has-logo");
      var li = img(src, ""); mark.appendChild(li);
      // A wide wordmark already says the name: hide the duplicate text beside it.
      li.onload = function () { if (cluster) cluster.classList.toggle("logo-only", li.naturalWidth / Math.max(1, li.naturalHeight) > 2.2); };
    }
    else { mark.classList.remove("has-logo"); mark.textContent = "SH"; }
    if (cluster && !src) cluster.classList.remove("logo-only");
    renderWizardHead(); renderPreview("wiz", pending || (window.BRAND_CONFIG && window.BRAND_CONFIG.logoData) || ""); renderPreview("set", window.SHApp && window.SHApp.state && window.SHApp.state.settings.logo ? window.SHApp.state.settings.logo : (window.BRAND_CONFIG && window.BRAND_CONFIG.logoData) || "");
  }

  function renderWizardHead() {
    var slot = document.getElementById("wiz-logo-slot"); if (!slot) return;
    var src = pending || current();
    slot.textContent = "";
    if (src) { var w = document.createElement("div"); w.className = "wiz-head"; w.appendChild(img(src, "")); slot.appendChild(w); }
    else { var f = document.createElement("div"); f.className = "wiz-logo-fallback"; f.textContent = "SH"; slot.appendChild(f); }
    var t = document.getElementById("wiz-title");
    var name = document.getElementById("wiz-salon-name");
    if (t) t.textContent = "Welcome! Let's set up your salon";
  }

  function renderPreview(which, src) {
    var box = document.getElementById(which + "-logo-preview"), rm = document.getElementById(which + "-logo-remove");
    if (!box) return;
    box.textContent = "";
    if (src) { box.appendChild(img(src, "Logo preview")); } else { box.textContent = "No logo"; }
    if (rm) rm.style.display = (which === "wiz" ? !!pending : !!(window.SHApp.state.settings.logo)) ? "" : "none";
  }

  // Read the chosen picture, shrink it, and hand back a data URL.
  function load(file, done) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) { window.SHApp.toast("Pick a PNG or JPG picture."); return; }
    if (file.size > MAX_BYTES) { window.SHApp.toast("That picture is " + (file.size / 1048576).toFixed(1) + " MB. The limit is 2 MB."); return; }
    var reader = new FileReader();
    reader.onerror = function () { window.SHApp.toast("Could not read that picture."); };
    reader.onload = function () {
      var raw = String(reader.result);
      if (file.type === "image/svg+xml") { if (file.size > 300 * 1024) { window.SHApp.toast("SVG logos must be under 300 KB."); return; } done(raw); return; }
      var im = new Image();
      im.onerror = function () { window.SHApp.toast("That file is not a picture this app can open."); };
      im.onload = function () {
        if (Math.max(im.width, im.height) < 300) { window.SHApp.toast("That picture is very small (" + im.width + "x" + im.height + "). Use one at least 500 px wide."); return; }
        var k = Math.min(1, MAX_SIDE / Math.max(im.width, im.height));
        var c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        done(c.toDataURL("image/png"));
      };
      im.src = raw;
    };
    reader.readAsDataURL(file);
  }

  function pick(input, which) {
    var file = input.files && input.files[0]; input.value = "";
    load(file, function (data) {
      if (which === "wiz") { pending = data; renderPreview("wiz", data); renderWizardHead(); }
      else { window.SHApp.state.settings.logo = data; window.SHApp.saveAndRender(); window.SHApp.toast("Logo saved."); }
    });
  }

  function clear(which) {
    if (which === "wiz") { pending = null; renderPreview("wiz", ""); renderWizardHead(); }
    else { delete window.SHApp.state.settings.logo; window.SHApp.saveAndRender(); window.SHApp.toast("Logo removed."); }
  }

  // Called when the setup wizard finishes: keep the logo picked there.
  function commitWizard() {
    if (pending) { window.SHApp.state.settings.logo = pending; pending = null; }
  }
  function resetWizard() { pending = null; renderPreview("wiz", ""); renderWizardHead(); }

  return { renderBrand: renderBrand, pick: pick, clear: clear, commitWizard: commitWizard, resetWizard: resetWizard, current: current };
})();
