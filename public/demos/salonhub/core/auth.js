// SalonHub — 4-Step Setup Wizard, Owner PIN Gate, Staff PIN Clock & Pay Privacy Gate
window.SHAuth = (function () {
  var pinBuffer = "";
  var pinMode = "owner"; // "owner", "staff", or "pay"
  var onPinSuccess = null;
  var wizStep = 1;

  // Demo PIN hints show only while the built-in sample PINs are in use, so a real
  // salon's own PINs are never displayed on screen.
  function demoHint(kind) {
    var st = window.SHApp.state;
    var cfg = window.BRAND_CONFIG || {};
    if (st.settings.ownerPin !== cfg.defaultOwnerPin) return "";
    return kind === "owner" ? " (Demo: " + cfg.defaultOwnerPin + ")" : " (Demo: 1111, 2222, 3333)";
  }

  function pinTaken(pin, exceptId) {
    var st = window.SHApp.state;
    if (pin === st.settings.ownerPin) return true;
    return st.staff.some(function (m) { return m.pin === pin && m.id !== exceptId; });
  }

  function openSetupWizard() {
    wizStep = 1;
    var s = window.SHApp.state.settings;
    document.getElementById("wiz-salon-name").value = s.salonName || "SalonHub";
    document.getElementById("wiz-tax-rate").value = s.taxRate;
    document.getElementById("wiz-currency").value = s.currency || "$";
    document.getElementById("wiz-theme").value = s.theme || window.SHStorage.loadSavedTheme();
    document.getElementById("wiz-owner-pin").value = s.ownerPin || "1234";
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

    document.getElementById("wiz-retail-list").innerHTML = st.stock.filter(function (x) { return x.type === "retail"; }).map(function (x) {
      return '<div class="wiz-item"><span><strong>' + esc(x.name) + '</strong> — ' + esc(cur) + Number(x.price).toFixed(2) + ' (Qty: ' + x.qty + ')</span>' +
        '<button class="btn-ghost" style="min-height:30px;padding:2px 8px;font-size:11px;" onclick="SHAuth.wizRemoveStock(\'' + esc(x.id) + '\')">✕</button></div>';
    }).join("");

    document.getElementById("wiz-staff-list").innerHTML = st.staff.map(function (m) {
      return '<div class="wiz-item"><span><strong>' + esc(m.name) + '</strong> (' + esc(m.role) + ', PIN: ' + esc(m.pin) + ')</span>' +
        '<button class="btn-ghost" style="min-height:30px;padding:2px 8px;font-size:11px;" onclick="SHAuth.wizRemoveStaff(\'' + esc(m.id) + '\')">✕</button></div>';
    }).join("");

    document.getElementById("wiz-chairs-list").innerHTML = st.chairs.map(function (ch) {
      return '<div class="wiz-item"><span><strong>' + esc(ch.name) + '</strong>' + (ch.isRented ? ' <span class="badge">Rented</span>' : '') + '</span>' +
        '<button class="btn-ghost" style="min-height:30px;padding:2px 8px;font-size:11px;" onclick="SHAuth.wizRemoveChair(\'' + esc(ch.id) + '\')">✕</button></div>';
    }).join("");
  }

  function saveWizardStep1() {
    var st = window.SHApp.state;
    st.settings.salonName = document.getElementById("wiz-salon-name").value.trim() || "SalonHub";
    var tax = parseFloat(document.getElementById("wiz-tax-rate").value);
    st.settings.taxRate = isNaN(tax) || tax < 0 ? 0 : tax;
    st.settings.currency = document.getElementById("wiz-currency").value.trim() || "$";
    st.settings.theme = document.getElementById("wiz-theme").value || "champagne";
    var ownerPin = document.getElementById("wiz-owner-pin").value.trim() || "1234";
    if (!/^\d{4}$/.test(ownerPin)) { window.SHApp.toast("Owner PIN must be exactly 4 digits."); return false; }
    if (st.staff.some(function (m) { return m.pin === ownerPin; })) { window.SHApp.toast("Owner PIN can't match a staff PIN."); return false; }
    st.settings.ownerPin = ownerPin;
    window.SHStorage.saveTheme(st.settings.theme);
    window.SHApp.applyTheme(st.settings.theme);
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
    if (!name) return;
    if (!pin) { do { pin = String(Math.floor(1000 + Math.random() * 9000)); } while (pinTaken(pin)); }
    if (!/^\d{4}$/.test(pin)) { window.SHApp.toast("Staff PIN must be exactly 4 digits."); return; }
    if (pinTaken(pin)) { window.SHApp.toast("That PIN is already in use."); return; }
    window.SHApp.state.staff.push({
      id: "st-" + Date.now(), name: name, role: role, pin: pin, payModel: model,
      servicePct: model === "commission" ? 50 : (model === "chair_rent" ? 100 : 0),
      retailPct: model === "chair_rent" ? 100 : 10,
      hourlyRate: model === "hourly" ? 22 : 0,
      chairRent: model === "chair_rent" ? 250 : 0,
      clockedIn: false, clockInTime: null, hoursWorked: 0
    });
    document.getElementById("wiz-st-name").value = "";
    document.getElementById("wiz-st-pin").value = "";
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
    document.getElementById("pin-modal-sub").textContent = "Enter 4-digit Owner PIN" + demoHint("owner");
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
    document.getElementById("pin-modal-sub").textContent = "Enter your 4-digit staff PIN" + demoHint("staff");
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

  function verifyPin() {
    var st = window.SHApp.state;
    if (pinMode === "owner") {
      if (pinBuffer === st.settings.ownerPin) {
        document.getElementById("modal-pin").classList.remove("open");
        if (typeof onPinSuccess === "function") onPinSuccess();
      } else {
        window.SHApp.toast("Incorrect Owner PIN");
        pinBuffer = ""; document.getElementById("pin-display").textContent = "----";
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
      window.SHApp.toast("PIN not recognized");
      pinBuffer = ""; document.getElementById("pin-display").textContent = "----";
      return;
    }
    var member = st.staff.find(function (m) { return m.pin === pinBuffer; });
    if (!member) {
      window.SHApp.toast("Staff PIN not found");
      pinBuffer = ""; document.getElementById("pin-display").textContent = "----";
      return;
    }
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

  return {
    openSetupWizard: openSetupWizard, openSetupWizardGated: openSetupWizardGated, previewWizardTheme: previewWizardTheme,
    wizNext: wizNext, wizPrev: wizPrev,
    wizAddService: wizAddService, wizRemoveService: wizRemoveService,
    wizAddRetail: wizAddRetail, wizRemoveStock: wizRemoveStock,
    wizAddStaff: wizAddStaff, wizRemoveStaff: wizRemoveStaff,
    wizAddChair: wizAddChair, wizRemoveChair: wizRemoveChair,
    submitSetupWizard: submitSetupWizard,
    requireOwnerPin: requireOwnerPin, requireStaffOrOwnerPin: requireStaffOrOwnerPin,
    openStaffClock: openStaffClock, pressPin: pressPin
  };
})();
