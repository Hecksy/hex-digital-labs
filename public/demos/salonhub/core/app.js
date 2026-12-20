// SalonHub — Main Boot, Persistent Theme Engine, Escaper, Undo Toast & Router
window.SHApp = (function () {
  var state = null;
  var currentView = "pos";
  var toastTimer = null;
  var undoHandler = null;

  function esc(str) {
    return String(str === null || str === undefined ? "" : str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function applyTheme(themeKey) {
    var key = (themeKey && window.BRAND_CONFIG.themes[themeKey]) ? themeKey : window.SHStorage.loadSavedTheme();
    var t = window.BRAND_CONFIG.themes[key] || window.BRAND_CONFIG.themes.champagne;
    var r = document.documentElement.style;
    r.setProperty("--bg", t.bg);
    r.setProperty("--surface", t.surface);
    r.setProperty("--surface-alt", t.surfaceAlt);
    r.setProperty("--text", t.text);
    r.setProperty("--muted", t.muted);
    r.setProperty("--primary", t.primary);
    r.setProperty("--accent", t.accent);
    r.setProperty("--accent-text", t.accentText);
    r.setProperty("--border", t.border);
    r.setProperty("--danger", t.danger);
    r.setProperty("--success", t.success);
    r.setProperty("--warning", t.warning);
    document.documentElement.setAttribute("data-theme", key);
  }

  function switchView(view) {
    if (currentView === "staff" && view !== "staff" && window.SHStaff) {
      window.SHStaff.lockPayouts(true);
    }
    currentView = view;
    document.querySelectorAll(".view-pane").forEach(function (el) { el.classList.remove("active"); });
    document.getElementById("view-" + view).classList.add("active");
    document.querySelectorAll(".nav-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-view") === view);
    });
    renderAll();
  }

  function handleQuickSearch(val) {
    var dd = document.getElementById("top-search-dropdown");
    var q = (val || "").trim().toLowerCase();
    if (!q) { dd.classList.remove("open"); return; }
    var matches = state.clients.filter(function (c) {
      return c.name.toLowerCase().indexOf(q) !== -1 || (c.phone || "").toLowerCase().indexOf(q) !== -1;
    });
    if (matches.length === 0) {
      dd.innerHTML = '<div class="search-item" style="color:var(--muted);">No matching clients</div>';
    } else {
      dd.innerHTML = matches.map(function (c) {
        return '<div class="search-item" onclick="SHApp.pickSearchClient(\'' + esc(c.id) + '\')">' +
          '<div><strong>' + esc(c.name) + '</strong><br><small style="color:var(--muted);">' + esc(c.phone) + '</small></div>' +
          '<span class="badge badge-accent">Open</span></div>';
      }).join("");
    }
    dd.classList.add("open");
  }

  function pickSearchClient(clientId) {
    document.getElementById("top-search-dropdown").classList.remove("open");
    document.getElementById("top-client-search").value = "";
    window.SHClients.select(clientId);
    switchView("clients");
  }

  function toast(msg, onUndo) {
    var el = document.getElementById("app-toast");
    undoHandler = typeof onUndo === "function" ? onUndo : null;
    if (undoHandler) {
      el.innerHTML = '<span>' + esc(msg) + '</span><button class="toast-undo-btn" onclick="SHApp.triggerUndo()">Undo</button>';
    } else {
      el.textContent = msg;
    }
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); undoHandler = null; }, undoHandler ? 5000 : 2600);
  }

  function triggerUndo() {
    if (typeof undoHandler === "function") {
      var fn = undoHandler; undoHandler = null;
      document.getElementById("app-toast").classList.remove("show");
      fn();
    }
  }

  function renderTopBar() {
    var cfg = window.BRAND_CONFIG;
    document.getElementById("brand-salon-name").textContent = state.settings.salonName || (cfg.appName || "SalonHub");
    if (window.SHLogo) window.SHLogo.renderBrand();
    document.getElementById("brand-build-tag").textContent = cfg.version + (cfg.APP_IS_TEST_BUILD ? " " + cfg.buildStage : "");
    var clockedInCount = state.staff.filter(function (m) { return m.clockedIn; }).length;
    document.getElementById("top-staff-count").textContent = clockedInCount + " In";
    var lowCount = state.stock.filter(function (s) { return s.qty <= s.minQty; }).length;
    var lowPill = document.getElementById("top-low-stock-pill");
    document.getElementById("top-low-stock-count").textContent = lowCount;
    lowPill.classList.toggle("btn-danger", lowCount > 0);
  }

  function renderAll() {
    applyTheme(state.settings.theme);
    renderTopBar();
    window.SHPos.render();
    window.SHQueue.render();
    window.SHClients.render();
    window.SHStaff.render();
    window.SHStock.render();
    window.SHSettings.render();
  }

  // Swap in a whole new state (backup restore, erase all) so the app's own
  // copy and the public SHApp.state always point at the same object.
  function setState(next) {
    state = next;
    window.SHApp.state = next;
  }

  function saveAndRender() {
    window.SHStorage.save(state);
    renderAll();
  }

  function boot() {
    // Apply persisted theme immediately on boot
    applyTheme(window.SHStorage.loadSavedTheme());
    state = window.SHStorage.load();
    window.SHApp.state = state;
    renderAll();
    if (!state.setupComplete) {
      window.SHAuth.openSetupWizard();
    }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && window.SHStaff) window.SHStaff.lockPayouts(true);
    });
    ["click", "touchstart", "keydown"].forEach(function (evt) {
      document.addEventListener(evt, function () {
        if (window.SHStaff && window.SHStaff.bumpInactivity) window.SHStaff.bumpInactivity();
      }, { passive: true });
    });
  }

  window.addEventListener("DOMContentLoaded", boot);

  return {
    state: state, setState: setState, esc: esc, applyTheme: applyTheme, switchView: switchView,
    saveAndRender: saveAndRender, handleQuickSearch: handleQuickSearch,
    pickSearchClient: pickSearchClient, toast: toast, triggerUndo: triggerUndo
  };
})();
