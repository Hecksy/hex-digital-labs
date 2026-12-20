// SalonHub — Owner-Gated Settings, Persistent Themes, Menu Editor & Backup
window.SHSettings = (function () {
  function changeTheme(themeKey) {
    window.SHApp.state.settings.theme = themeKey;
    window.SHStorage.saveTheme(themeKey);
    window.SHApp.saveAndRender();
    window.SHApp.toast("Theme saved & persisted!");
  }

  function editServicePrice(svcId) {
    window.SHAuth.requireOwnerPin(function () {
      var svc = window.SHApp.state.services.find(function (s) { return s.id === svcId; });
      if (!svc) return;
      var next = parseFloat(prompt("New price for " + svc.name + ":", svc.price));
      if (isNaN(next) || next < 0) return;
      svc.price = next;
      window.SHApp.saveAndRender();
      window.SHApp.toast("Updated " + svc.name + " price!");
    });
  }

  function eraseAllData() {
    window.SHAuth.requireOwnerPin(function () {
      if (!confirm("Erase ALL salon data on this device (clients, staff, sales, stock, settings)? Export a backup first if you may need it. This cannot be undone.")) return;
      var theme = window.SHApp.state.settings.theme;
      window.SHApp.setState(window.SHStorage.buildStartState(null));
      window.SHApp.state.settings.theme = theme;
      window.SHApp.saveAndRender();
      window.SHAuth.openSetupWizard();
    });
  }

  // ---- Passphrase prompt (masked input, optional confirm field) ----
  var passCallback = null;
  var passNeedsConfirm = false;

  function askPassphrase(title, sub, needConfirm, cb) {
    passCallback = cb; passNeedsConfirm = needConfirm;
    document.getElementById("pass-title").textContent = title;
    document.getElementById("pass-sub").textContent = sub;
    document.getElementById("pass-input").value = "";
    document.getElementById("pass-confirm").value = "";
    document.getElementById("pass-confirm-wrap").style.display = needConfirm ? "block" : "none";
    document.getElementById("modal-pass").classList.add("open");
    setTimeout(function () { document.getElementById("pass-input").focus(); }, 50);
  }

  function submitPassphrase() {
    var v = document.getElementById("pass-input").value;
    if (passNeedsConfirm) {
      if (v.length < 8) { window.SHApp.toast("Use at least 8 characters."); return; }
      if (v !== document.getElementById("pass-confirm").value) { window.SHApp.toast("Passphrases do not match."); return; }
    } else if (!v) { return; }
    var cb = passCallback; passCallback = null;
    document.getElementById("modal-pass").classList.remove("open");
    document.getElementById("pass-input").value = "";
    document.getElementById("pass-confirm").value = "";
    if (typeof cb === "function") cb(v);
  }

  function cancelPassphrase() {
    passCallback = null;
    document.getElementById("modal-pass").classList.remove("open");
    document.getElementById("pass-input").value = "";
    document.getElementById("pass-confirm").value = "";
  }

  function exportBackup() {
    window.SHAuth.requireOwnerPin(function () {
      if (!window.SHStorage.canEncrypt()) {
        window.SHApp.toast("Encrypted backup needs a secure (https) page or the installed app.");
        return;
      }
      askPassphrase("Encrypt Backup", "Choose a backup passphrase (8+ characters). Write it down: without it the file cannot be opened.", true, function (pass) {
        window.SHStorage.encryptState(window.SHApp.state, pass).then(function (pkg) {
          window.SHStorage.downloadText("salonhub-backup-" + new Date().toISOString().slice(0, 10) + ".enc.json", JSON.stringify(pkg));
          window.SHApp.toast("Encrypted backup saved. Keep it on a USB drive or your own cloud folder.");
        }).catch(function () { window.SHApp.toast("Backup failed. Please try again."); });
      });
    });
  }

  function applyRestoredState(parsed, note) {
    if (!parsed || !parsed.settings || !parsed.services || !parsed.staff || !parsed.stock) throw new Error("Invalid");
    if (!parsed.chairs) parsed.chairs = window.SHStorage.buildStartState(null).chairs;
    ["modifiers", "clients", "queue", "transactions"].forEach(function (k) { if (!Array.isArray(parsed[k])) parsed[k] = []; });
    if (parsed.settings.ownerPin) parsed.setupComplete = true;
    window.SHApp.setState(parsed);
    if (parsed.settings.theme) window.SHStorage.saveTheme(parsed.settings.theme);
    window.SHApp.saveAndRender();
    window.SHApp.toast(note);
  }

  function importBackup(fileInput) {
    var file = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    if (!file) return;
    window.SHAuth.requireOwnerPin(function () {
      var reader = new FileReader();
      reader.onload = function (e) {
        var parsed;
        try { parsed = JSON.parse(e.target.result); } catch (err) { window.SHApp.toast("That is not a SalonHub backup file."); return; }
        if (parsed && parsed.format === "salonhub-encrypted-v1") {
          if (!window.SHStorage.canEncrypt()) { window.SHApp.toast("Opening an encrypted backup needs a secure (https) page or the installed app."); return; }
          askPassphrase("Open Encrypted Backup", "Enter the backup passphrase.", false, function (pass) {
            window.SHStorage.decryptState(parsed, pass).then(function (state) {
              applyRestoredState(state, "Encrypted backup restored.");
            }).catch(function () { window.SHApp.toast("Wrong passphrase or damaged file."); });
          });
          return;
        }
        try { applyRestoredState(parsed, "Backup restored (this older file was not encrypted)."); }
        catch (err) { window.SHApp.toast("Invalid backup file."); }
      };
      reader.readAsText(file);
    });
  }

  function render() {
    var st = window.SHApp.state;
    var cfg = window.BRAND_CONFIG;
    var esc = window.SHApp.esc;
    var cur = st.settings.currency || "$";

    var themeBtns = Object.keys(cfg.themes).map(function (k) {
      var t = cfg.themes[k];
      var active = st.settings.theme === k;
      return '<button class="' + (active ? "btn-primary" : "btn-ghost") + '" style="padding:10px 14px;" onclick="SHSettings.changeTheme(\'' + k + '\')">' + esc(t.name) + (active ? ' ✓' : '') + '</button>';
    }).join("");
    document.getElementById("settings-themes").innerHTML = themeBtns;

    document.getElementById("settings-services-body").innerHTML = st.services.map(function (s) {
      return '<tr><td><strong>' + esc(s.name) + '</strong></td><td>' + esc(s.category) + '</td><td>' + esc(cur) + Number(s.price).toFixed(2) + '</td>' +
        '<td><button class="btn-ghost" style="padding:6px 10px;font-size:12px;" onclick="SHSettings.editServicePrice(\'' + esc(s.id) + '\')">Edit Price (PIN)</button></td></tr>';
    }).join("");

    var wn = cfg.whatsNew.map(function (entry) {
      return '<div style="margin-bottom:10px;"><strong>' + esc(entry.version) + '</strong> (' + esc(entry.date) + ')<ul style="margin:6px 0 0 18px;font-size:13px;color:var(--muted);">' +
        entry.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join("") + '</ul></div>';
    }).join("");
    document.getElementById("settings-whats-new").innerHTML = wn;
  }

  return {
    render: render, changeTheme: changeTheme, editServicePrice: editServicePrice, eraseAllData: eraseAllData,
    importBackup: importBackup, exportBackup: exportBackup, submitPassphrase: submitPassphrase, cancelPassphrase: cancelPassphrase
  };
})();
