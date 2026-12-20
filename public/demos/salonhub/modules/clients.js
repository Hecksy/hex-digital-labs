// SalonHub — Client Profiles, Pinned Color Formula Book & Alert Banners
window.SHClients = (function () {
  var selectedId = "";
  function esc(v) { return window.SHApp.esc(v); }

  function select(id) {
    selectedId = id;
    render();
  }

  function addClient() {
    var name = prompt("Client Full Name:");
    if (!name || !name.trim()) return;
    var phone = prompt("Phone Number (optional):", "");
    var alerts = prompt("Allergy / Scalp / Chair Preference Alert (optional):", "");
    var st = window.SHApp.state;
    var cl = {
      id: "cl-" + Date.now(),
      name: name.trim(),
      phone: (phone || "").trim(),
      preferredStylistId: st.staff[0] ? st.staff[0].id : "",
      alerts: (alerts || "").trim(),
      formulas: [],
      visits: []
    };
    st.clients.unshift(cl);
    selectedId = cl.id;
    window.SHApp.saveAndRender();
    window.SHApp.toast("Added client: " + cl.name);
  }

  function addFormula(clientId) {
    var mix = prompt("Enter Color Formula (e.g., Root: 6N + 20vol 30m | Gloss: 9V):");
    if (!mix || !mix.trim()) return;
    var st = window.SHApp.state;
    var cl = st.clients.find(function (c) { return c.id === clientId; });
    if (!cl) return;
    var stylist = st.staff.find(function (m) { return m.id === cl.preferredStylistId; });
    cl.formulas.unshift({
      date: new Date().toISOString().slice(0, 10),
      mix: mix.trim(),
      stylist: stylist ? stylist.name : "Stylist"
    });
    window.SHApp.saveAndRender();
    window.SHApp.toast("Saved color formula!");
  }

  function editAlert(clientId) {
    var cl = window.SHApp.state.clients.find(function (c) { return c.id === clientId; });
    if (!cl) return;
    var next = prompt("Update Allergy / Preference Alert:", cl.alerts || "");
    if (next === null) return;
    cl.alerts = next.trim();
    window.SHApp.saveAndRender();
  }

  function openFormulaPeek(clientId) {
    var cl = window.SHApp.state.clients.find(function (c) { return c.id === clientId; });
    if (!cl) return;
    var html = '<h3 style="margin-bottom:6px;">' + esc(cl.name) + '</h3>';
    if (cl.alerts) html += '<div class="alert-banner" style="margin-bottom:10px;">⚠ ' + esc(cl.alerts) + '</div>';
    if (cl.formulas.length === 0) {
      html += '<p style="font-size:13px;color:var(--muted);">No color formulas recorded yet.</p>';
    } else {
      html += cl.formulas.map(function (f) {
        return '<div class="formula-card"><div style="font-size:11px;color:var(--muted);font-weight:700;">' + esc(f.date) + ' • ' + esc(f.stylist) + '</div><div style="margin-top:4px;font-weight:700;">' + esc(f.mix) + '</div></div>';
      }).join("");
    }
    document.getElementById("formula-peek-body").innerHTML = html;
    document.getElementById("modal-formula").classList.add("open");
  }

  function render() {
    var st = window.SHApp.state;
    var listEl = document.getElementById("clients-list");
    listEl.parentNode.classList.toggle('is-empty', st.clients.length === 0);
    listEl.innerHTML = st.clients.length === 0 ? '' : st.clients.map(function (c) {
      return '<div class="client-row ' + (selectedId === c.id ? "active" : "") + '" onclick="SHClients.select(\'' + c.id + '\')">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;"><strong>' + esc(c.name) + '</strong>' +
        (c.formulas.length ? '<span class="badge badge-accent">' + c.formulas.length + ' Formula</span>' : '') + '</div>' +
        '<div style="font-size:12px;color:var(--muted);margin-top:3px;">' + esc(c.phone || "No phone") + '</div>' +
        '</div>';
    }).join("");

    var cl = st.clients.find(function (c) { return c.id === selectedId; }) || st.clients[0];
    var detailEl = document.getElementById("client-detail");
    if (!cl) {
      detailEl.innerHTML = '<div class="empty-state"><strong>No clients yet</strong><span>Add a client to keep their phone number, alerts and colour formulas in one place.</span><button class="btn-primary" style="padding:10px 18px;" onclick="SHClients.addClient()">+ New Client</button></div>';
      return;
    }
    var cur = st.settings.currency || "$";
    var totalSpend = cl.visits.reduce(function (acc, v) { return acc + Number(v.total || 0); }, 0);

    var html = '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:12px;">' +
      '<div><h2 style="font-size:20px;">' + esc(cl.name) + '</h2><div style="font-size:13px;color:var(--muted);">' + esc(cl.phone) + ' • Lifetime Spend: <strong>' + cur + totalSpend.toFixed(2) + '</strong></div></div>' +
      '<div style="display:flex;gap:8px;">' +
      '<button class="btn-ghost" style="padding:8px 12px;font-size:12px;" onclick="SHClients.editAlert(\'' + cl.id + '\')">Edit Alert</button>' +
      '<button class="btn-primary" style="padding:8px 12px;font-size:12px;" onclick="SHPos.attachClient(\'' + cl.id + '\'); SHApp.switchView(\'pos\');">Start Ticket</button>' +
      '</div></div>';

    if (cl.alerts) {
      html += '<div class="alert-banner" style="margin-bottom:14px;">⚠ ALERT: ' + esc(cl.alerts) + '</div>';
    }

    html += '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
      '<h3>Color Formula Book</h3>' +
      '<button class="btn-dark" style="padding:7px 12px;font-size:12px;" onclick="SHClients.addFormula(\'' + cl.id + '\')">+ Add Formula</button></div>';

    if (cl.formulas.length === 0) {
      html += '<div style="font-size:13px;color:var(--muted);margin-bottom:16px;">No formulas saved yet.</div>';
    } else {
      html += '<div style="margin-bottom:16px;">' + cl.formulas.map(function (f) {
        return '<div class="formula-card"><div style="font-size:11px;color:var(--muted);font-weight:700;">' + esc(f.date) + ' • ' + esc(f.stylist) + '</div><div style="margin-top:4px;font-weight:700;">' + esc(f.mix) + '</div></div>';
      }).join("") + '</div>';
    }

    html += '<h3 style="margin-bottom:8px;">Visit History</h3>';
    if (cl.visits.length === 0) {
      html += '<div style="font-size:13px;color:var(--muted);">No past visits logged yet.</div>';
    } else {
      html += '<table class="data-table"><thead><tr><th>Date</th><th>Services</th><th>Stylist</th><th>Total</th></tr></thead><tbody>' +
        cl.visits.map(function (v) {
          return '<tr><td>' + esc(v.date) + '</td><td>' + esc(v.summary) + '</td><td>' + esc(v.stylist) + '</td><td><strong>' + cur + Number(v.total).toFixed(2) + '</strong></td></tr>';
        }).join("") + '</tbody></table>';
    }

    detailEl.innerHTML = html;
  }

  return { render: render, select: select, addClient: addClient, addFormula: addFormula, editAlert: editAlert, openFormulaPeek: openFormulaPeek };
})();
