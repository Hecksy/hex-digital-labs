// SalonHub — 4-Step Setup Wizard, Owner PIN Gate, Staff PIN Clock & Pay Privacy Gate, PIN lockout
window.SHAuth = (function () {
  var pinBuffer = "";
  var pinMode = "owner"; // "owner", "staff", or "pay"
  var onPinSuccess = null;
  var wizStep = 1;

  var WEAK_PINS = ["0000","1111","2222","3333","4444","5555","6666","7777","8888","9999","1234","4321","1212","2580"];
  var pinFails = 0, pinLockUntil = 0;
  function randomPin() {
    var p;
    do { p = String(Math.floor(1000 + Math.random() * 9000)); } while (WEAK_PINS.indexOf(p) !== -1 || pinTaken(p));
    return p;
  }

  function pinTaken(pin, exceptId) {
    var st = window.SHApp.state;
    if (pin === st.settings.ownerPin) return true;
    return st.staff.some(function (m) { return m.pin === pin && m.id !== exceptId; });
  }

  function payLabel(m, cur) {
    if (m.payModel === "hourly") return cur + m.hourlyRate + "/hr, retail " + m.retailPct + "%";
    if (m.payModel === "commission") return m.servicePct + "% services, " + m.retailPct + "% retail";
    return cur + m.chairRent + "/wk chair rent";
  }

  function wizModelChanged() {
    var model = document.getElementById("wiz-st-model").value;
    document.getElementById("wiz-st-rate").placeholder = model === "commission" ? "Service %" : (model === "hourly" ? "$ per hour" : "$ rent per week");
    document.getElementById("wiz-st-retail").style.display = model === "chair_rent" ? "none" : "";
  }

  function openSetupWizard() {
    wizStep = 1;
    var s = window.SHApp.state.settings;
    if (window.SHLogo) window.SHLogo.resetWizard();
    var licensed = "";
    try { var rec = JSON.parse(localStorage.getItem("hex_license_v1_SH") || "null"); if (rec && rec.biz) licensed = String(rec.biz); } catch (e) {}
    document.getElementById("wiz-salon-name").value = window.SHApp.state.setupComplete ? (s.salonName || "") : licensed;
    document.getElementById("wiz-tax-rate").value = s.taxRate;
    document.getElementById("wiz-currency").value = s.currency || "$";
    document.getElementById("wiz-theme").value = s.theme || window.SHStorage.loadSavedTheme();
    document.getElementById("wiz-owner-pin").value = s.ownerPin || "";
    document.getElementById("wiz-mod-name").value = ""; document.getElementById("wiz-mod-price").value = "";
    renderWizardStep();
    document.getElementById("modal-setup").classList.add("open");
  }

  // Re-running the wizard from Settings needs the Owner PIN once setup is complete.
  function openSetupWizardGated() {
    if (!window.SHApp.state.setupComplete) { openSetupWizard(); return; }
    requireOwnerPin(openSetupWizard);
  }

  function previewWizardTheme(themeKey) {
    window.SHApp.state.settings.theme = themeKey;
    window.SHStorage.saveTheme(themeKey);
    window.SHApp.applyTheme(themeKey);
  }

  function renderWizardStep() {
    var st = window.SHApp.state;
    var esc = window.SHApp.esc;
    var cur = st.settings.currency || "$";

    for (var i = 1; i <= 4; i++) {
      document.getElementById("wiz-step-" + i).style.display = (wizStep === i) ? "flex" : "none";
      document.getElementById("wiz-pill-" + i).classList.toggle("active", wizStep === i);
    }

    document.getElementById("wiz-services-list").innerHTML = st.services.map(function (s) {
      return '<div class="wiz-item"><span><strong>' + esc(s.name) + '</strong> (' + esc(s.category) + ') — ' + esc(cur) + Number(s.price).toFixed(2) + '</span>' +
        '<button class="btn-ghost" style="min-height:30px;padding:2px 8px;font-size:11px;" onclick="SHAuth.wizRemoveService(\'' + esc(s.id) + '\')">✕</button></div>';
    }).join("");

    document.getElementById("wiz-mods-list").innerHTML = st.modifiers.map(function (m) {
      return '<div class="wiz-item"><span><strong>' + esc(m.name) + '</strong> — ' + esc(cur) + Number(m.price).toFixed(2) + '</span>' +
        '<button class="btn-ghost" style="min-height:30px;padding:2px 8px;font-size:11px;" onclick="SHAuth.wizRemoveModifier(\'' + esc(m.id) + '\')">✕</button></div>';
    }).join("");

    document.getElementById("wiz-retail-list").innerHTML = st.stock.filter(function (x) { return x.type === "retail"; }).map(function (x) {
      return '<div class="wiz-item"><span><strong>' + esc(x.name) + '</strong> — ' + esc(cur) + Number(x.price).toFixed(2) + ' (Qty: ' + x.qty + ')</span>' +
        '<button class="btn-ghost" style="min-height:30px;padding:2px 8px;font-size:11px;" onclick="SHAuth.wizRemoveStock(\'' + esc(x.id) + '\')">✕</button></div>';
    }).join("");

    document.getElementById("wiz-staff-list").innerHTML = st.staff.map(function (m) {
      return '<div class="wiz-item"><span><strong>' + esc(m.name) + '</strong> (' + esc(m.role) + ', PIN: ' + esc(m.pin) + ') — ' + esc(payLabel(m, cur)) + '</span>' +
        '<button class="btn-ghost" style="min-height:30px;padding:2px 8px;font-size:11px;" onclick="SHAuth.wizRemoveStaff(\'' + esc(m.id) + '\')">✕</button></div>';
    }).join("");

    document.getElementById("wiz-chairs-list").innerHTML = st.chairs.map(function (ch) {
      return '<div class="wiz-item"><span><strong>' + esc(ch.name) + '</strong>' + (ch.isRented ? ' <span class="badge">Rented</span>' : '') + '</span>' +
        '<button class="btn-ghost" style="min-height:30px;padding:2px 8px;font-size:11px;" onclick="SHAuth.wizRemoveChair(\'' + esc(ch.id) + '\')">✕</button></div>';
    }).join("");
  }

  function saveWizardStep1() {
    var st = window.SHApp.state;
    var salonName = document.getElementById("wiz-salon-name").value.trim();
    if (!salonName) { window.SHApp.toast("Enter your salon name."); return false; }
    st.settings.salonName = salonName;
    var tax = parseFloat(document.getElementById("wiz-tax-rate").value);
    st.settings.taxRate = isNaN(tax) || tax < 0 ? 0 : tax;
    st.settings.currency = document.getElementById("wiz-currency").value.trim() || "$";
    st.settings.theme = document.getElementById("wiz-theme").value || "champagne";
    var ownerPin = document.getElementById("wiz-owner-pin").value.trim();
    if (!/^\d{4}$/.test(ownerPin)) { window.SHApp.toast("Choose a 4-digit Owner PIN."); return false; }
    if (ownerPin !== st.settings.ownerPin && WEAK_PINS.indexOf(ownerPin) !== -1) { window.SHApp.toast("Pick an Owner PIN that is harder to guess (not 1234, 4321, 1212, 2580 or repeated digits)."); return false; }
    if (st.staff.some(function (m) { return m.pin === ownerPin; })) { window.SHApp.toast("Owner PIN can't match a staff PIN."); return false; }
    st.settings.ownerPin = ownerPin;
    window.SHStorage.saveTheme(st.settings.theme);
    window.SHApp.applyTheme(st.settings.theme);
    if (window.SHLogo) window.SHLogo.commitWizard();
    return true;
  }

  function wizNext() {
    if (wizStep === 1 && !saveWizardStep1()) return;
    if (wizStep < 4) { wizStep += 1; renderWizardStep(); }
  }

  function wizPrev() {
    if (wizStep > 1) { wizStep -= 1; renderWizardStep(); }
  }

  function wizAddService() {
    var name = document.getElementById("wiz-svc-name").value.trim();
    var cat = document.getElementById("wiz-svc-cat").value;
    var price = parseFloat(document.getElementById("wiz-svc-price").value);
    if (!name || isNaN(price) || price < 0) return;
    window.SHApp.state.services.push({ id: "svc-" + Date.now(), name: name, category: cat, price: price, duration: 45, taxable: true });
    document.getElementById("wiz-svc-name").value = "";
    document.getElementById("wiz-svc-price").value = "";
    renderWizardStep();
  }

  function wizRemoveService(id) {
    window.SHApp.state.services = window.SHApp.state.services.filter(function (s) { return s.id !== id; });
    renderWizardStep();
  }

  function wizAddModifier() {
    var name = document.getElementById("wiz-mod-name").value.trim();
    var price = parseFloat(document.getElementById("wiz-mod-price").value);
    if (!name || isNaN(price) || price < 0) { window.SHApp.toast("Enter an extra's name and price."); return; }
    window.SHApp.state.modifiers.push({ id: "mod-" + Date.now(), name: name, price: price });
    document.getElementById("wiz-mod-name").value = "";
    document.getElementById("wiz-mod-price").value = "";
    renderWizardStep();
  }

  function wizRemoveModifier(id) {
    window.SHApp.state.modifiers = window.SHApp.state.modifiers.filter(function (m) { return m.id !== id; });
    renderWizardStep();
  }

  function wizAddRetail() {
    var name = document.getElementById("wiz-ret-name").value.trim();
    var price = parseFloat(document.getElementById("wiz-ret-price").value);
    var qty = parseInt(document.getElementById("wiz-ret-qty").value, 10) || 5;
    if (!name || isNaN(price) || price < 0) return;
    window.SHApp.state.stock.push({ id: "stk-" + Date.now(), name: name, type: "retail", price: price, qty: qty, minQty: 2 });
    document.getElementById("wiz-ret-name").value = "";
    document.getElementById("wiz-ret-price").value = "";
    renderWizardStep();
  }

  function wizRemoveStock(id) {
    window.SHApp.state.stock = window.SHApp.state.stock.filter(function (s) { return s.id !== id; });
    renderWizardStep();
  }

  function wizAddStaff() {
    var name = document.getElementById("wiz-st-name").value.trim();
    var role = document.getElementById("wiz-st-role").value.trim() || "Stylist";
    var pin = document.getElementById("wiz-st-pin").value.trim();
    var model = document.getElementById("wiz-st-model").value;
    var rate = parseFloat(document.getElementById("wiz-st-rate").value);
    var retail = parseFloat(document.getElementById("wiz-st-retail").value);
    if (!name) { window.SHApp.toast("Enter the staff member's name."); return; }
    if (isNaN(rate) || rate < 0 || (model === "commission" && rate > 100)) { window.SHApp.toast(model === "commission" ? "Enter a service commission between 0 and 100." : "Enter their pay rate."); return; }
    if (model === "chair_rent") retail = 100;
    else if (isNaN(retail) || retail < 0 || retail > 100) retail = 0;
    if (!pin) pin = randomPin();
    if (!/^\d{4}$/.test(pin)) { window.SHApp.toast("Staff PIN must be exactly 4 digits."); return; }
    if (WEAK_PINS.indexOf(pin) !== -1) { window.SHApp.toast("Pick a PIN that is harder to guess (not 1234, 4321, 1212, 2580 or repeated digits)."); return; }
    if (pinTaken(pin)) { window.SHApp.toast("That PIN is already in use."); return; }
    window.SHApp.state.staff.push({
      id: "st-" + Date.now(), name: name, role: role, pin: pin, payModel: model,
      servicePct: model === "commission" ? rate : (model === "chair_rent" ? 100 : 0),
      retailPct: retail,
      hourlyRate: model === "hourly" ? rate : 0,
      chairRent: model === "chair_rent" ? rate : 0,
      clockedIn: false, clockInTime: null, hoursWorked: 0
    });
    ["wiz-st-name", "wiz-st-pin", "wiz-st-rate", "wiz-st-retail"].forEach(function (i) { document.getElementById(i).value = ""; });
    renderWizardStep();
  }

  function wizRemoveStaff(id) {
    window.SHApp.state.staff = window.SHApp.state.staff.filter(function (m) { return m.id !== id; });
    renderWizardStep();
  }

  function wizAddChair() {
    var name = document.getElementById("wiz-ch-name").value.trim();
    var rented = document.getElementById("wiz-ch-rented").checked;
    if (!name) return;
    window.SHApp.state.chairs.push({ id: "ch-" + Date.now(), name: name, defaultStylistId: "", isRented: rented });
    document.getElementById("wiz-ch-name").value = "";
    document.getElementById("wiz-ch-rented").checked = false;
    renderWizardStep();
  }

  function wizRemoveChair(id) {
    window.SHApp.state.chairs = window.SHApp.state.chairs.filter(function (c) { return c.id !== id; });
    renderWizardStep();
  }

  function submitSetupWizard() {
    if (!saveWizardStep1()) return;
    window.SHApp.state.setupComplete = true;
    window.SHApp.saveAndRender();
    document.getElementById("modal-setup").classList.remove("open");
    window.SHApp.toast("Welcome to " + window.SHApp.state.settings.salonName + "!");
  }

  function requireOwnerPin(callback) {
    pinMode = "owner"; pinBuffer = ""; onPinSuccess = callback;
    document.getElementById("pin-modal-title").textContent = "Owner PIN Required";
    document.getElementById("pin-modal-sub").textContent = "Enter 4-digit Owner PIN";
    document.getElementById("pin-display").textContent = "----";
    document.getElementById("modal-pin").classList.add("open");
  }

  function requireStaffOrOwnerPin(callback) {
    pinMode = "pay"; pinBuffer = ""; onPinSuccess = callback;
    document.getElementById("pin-modal-title").textContent = "View Private Pay Details";
    document.getElementById("pin-modal-sub").textContent = "Enter your Staff PIN (own pay only) or Owner PIN (full payroll)";
    document.getElementById("pin-display").textContent = "----";
    document.getElementById("modal-pin").classList.add("open");
  }

  function openStaffClock() {
    pinMode = "staff"; pinBuffer = ""; onPinSuccess = null;
    document.getElementById("pin-modal-title").textContent = "Staff PIN Clock-In / Out";
    document.getElementById("pin-modal-sub").textContent = "Enter your 4-digit staff PIN";
    document.getElementById("pin-display").textContent = "----";
    document.getElementById("modal-pin").classList.add("open");
  }

  function pressPin(digit) {
    if (digit === "C") pinBuffer = "";
    else if (digit === "B") pinBuffer = pinBuffer.slice(0, -1);
    else if (pinBuffer.length < 4) pinBuffer += digit;
    document.getElementById("pin-display").textContent = pinBuffer.padEnd(4, "-").replace(/[0-9]/g, "•");
    if (pinBuffer.length === 4) verifyPin();
  }

  function pinFailed(msg) {
    pinFails += 1;
    if (pinFails >= 5) { pinFails = 0; pinLockUntil = Date.now() + 30000; msg = "Too many wrong PINs. Wait 30 seconds."; }
    window.SHApp.toast(msg);
    pinBuffer = ""; document.getElementById("pin-display").textContent = "----";
  }

  function verifyPin() {
    var st = window.SHApp.state;
    if (Date.now() < pinLockUntil) {
      window.SHApp.toast("Too many wrong PINs. Wait " + Math.ceil((pinLockUntil - Date.now()) / 1000) + " seconds.");
      pinBuffer = ""; document.getElementById("pin-display").textContent = "----";
      return;
    }
    if (pinMode === "owner") {
      if (pinBuffer === st.settings.ownerPin) {
        document.getElementById("modal-pin").classList.remove("open");
        if (typeof onPinSuccess === "function") onPinSuccess();
        pinFails = 0;
      } else {
        pinFailed("Incorrect Owner PIN");
      }
      return;
    }
    if (pinMode === "pay") {
      if (pinBuffer === st.settings.ownerPin) {
        document.getElementById("modal-pin").classList.remove("open");
        if (typeof onPinSuccess === "function") onPinSuccess({ role: "owner", staffId: null });
        return;
      }
      var staffMatch = st.staff.find(function (m) { return m.pin === pinBuffer; });
      if (staffMatch) {
        document.getElementById("modal-pin").classList.remove("open");
        if (typeof onPinSuccess === "function") onPinSuccess({ role: "staff", staffId: staffMatch.id, member: staffMatch });
        return;
      }
      pinFailed("PIN not recognized");
      return;
    }
    var member = st.staff.find(function (m) { return m.pin === pinBuffer; });
    if (!member) {
      pinFailed("Staff PIN not found");
      return;
    }
    pinFails = 0;
    if (member.clockedIn) {
      var hrs = member.clockInTime ? Math.max(0.1, (Date.now() - member.clockInTime) / 3600000) : 0;
      member.hoursWorked = Number((member.hoursWorked + hrs).toFixed(2));
      member.clockedIn = false; member.clockInTime = null;
      window.SHApp.toast(member.name + " clocked OUT (+" + hrs.toFixed(1) + "h)");
    } else {
      member.clockedIn = true; member.clockInTime = Date.now();
      window.SHApp.toast(member.name + " clocked IN");
    }
    document.getElementById("modal-pin").classList.remove("open");
    window.SHApp.saveAndRender();
  }

  // The licence is entered after the setup wizard is already on screen: copy the business name in when it arrives.
  document.addEventListener("hex-licensed", function (e) {
    var el = document.getElementById("wiz-salon-name");
    if (el && !el.value && window.SHApp && window.SHApp.state && !window.SHApp.state.setupComplete && e.detail && e.detail.biz) el.value = e.detail.biz;
  });

  return {
    openSetupWizard: openSetupWizard, openSetupWizardGated: openSetupWizardGated, previewWizardTheme: previewWizardTheme,
    wizNext: wizNext, wizPrev: wizPrev,
    wizAddService: wizAddService, wizRemoveService: wizRemoveService,
    wizAddRetail: wizAddRetail, wizRemoveStock: wizRemoveStock,
    wizAddStaff: wizAddStaff, wizModelChanged: wizModelChanged, wizAddModifier: wizAddModifier, wizRemoveModifier: wizRemoveModifier, wizRemoveStaff: wizRemoveStaff,
    wizAddChair: wizAddChair, wizRemoveChair: wizRemoveChair,
    submitSetupWizard: submitSetupWizard,
    requireOwnerPin: requireOwnerPin, requireStaffOrOwnerPin: requireStaffOrOwnerPin,
    openStaffClock: openStaffClock, pressPin: pressPin
  };
})();
