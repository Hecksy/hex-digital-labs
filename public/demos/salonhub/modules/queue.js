// SalonHub — Live Chair & Station Board (Waiting -> Live Chairs -> Ready to Pay)
window.SHQueue = (function () {
  function seatInChair(queueId, chairId) {
    var st = window.SHApp.state;
    var q = st.queue.find(function (item) { return item.id === queueId; });
    if (!q) return;
    if (!chairId) {
      // Pick first open chair
      var occupiedIds = st.queue.filter(function (x) { return x.status === "in_chair" && x.chairId; }).map(function (x) { return x.chairId; });
      var openChair = st.chairs.find(function (c) { return occupiedIds.indexOf(c.id) === -1; });
      if (!openChair) {
        window.SHApp.toast("All chairs are currently occupied! Add a chair or free one first.");
        return;
      }
      chairId = openChair.id;
    }
    q.status = "in_chair";
    q.chairId = chairId;
    window.SHApp.saveAndRender();
    var ch = st.chairs.find(function (c) { return c.id === chairId; });
    window.SHApp.toast("Seated " + q.clientName + " at " + (ch ? ch.name : "Chair"));
  }

  function releaseChairToPay(queueId) {
    var q = window.SHApp.state.queue.find(function (item) { return item.id === queueId; });
    if (!q) return;
    q.status = "ready";
    q.chairId = null;
    window.SHApp.saveAndRender();
    window.SHApp.toast(q.clientName + " moved to Ready to Pay — Chair is now Open!");
  }

  function handoffToCheckout(id) {
    var q = window.SHApp.state.queue.find(function (item) { return item.id === id; });
    if (!q) return;
    window.SHPos.attachClient(q.clientId, q.stylistId, q.serviceId, q.clientName, q.id);
    window.SHApp.switchView("pos");
    window.SHApp.toast("Loaded " + q.clientName + " into Checkout!");
  }

  function addChair() {
    var name = prompt("New Chair / Station Name (e.g., Chair 4, Wash Station):", "Chair " + (window.SHApp.state.chairs.length + 1));
    if (!name || !name.trim()) return;
    var isRented = confirm("Is this a Rented Chair? (OK = Rented, Cancel = Salon Chair)");
    window.SHApp.state.chairs.push({
      id: "ch-" + Date.now(),
      name: name.trim(),
      defaultStylistId: "",
      isRented: isRented
    });
    window.SHApp.saveAndRender();
    window.SHApp.toast("Added " + name.trim());
  }

  function addWalkIn() {
    var name = prompt("Walk-In Client Name:", "Walk-In Guest");
    if (!name || !name.trim()) return;
    var st = window.SHApp.state;
    st.queue.push({
      id: "q-" + Date.now(), clientId: null, clientName: name.trim(),
      stylistId: st.staff[0] ? st.staff[0].id : "", serviceId: st.services[0] ? st.services[0].id : "",
      chairId: null, status: "waiting",
      arrivedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    });
    window.SHApp.saveAndRender();
    window.SHApp.toast("Added " + name.trim() + " to Waiting queue");
  }

  function removeQueue(id) {
    var st = window.SHApp.state;
    var idx = st.queue.findIndex(function (q) { return q.id === id; });
    if (idx === -1) return;
    var removed = st.queue.splice(idx, 1)[0];
    window.SHApp.saveAndRender();
    window.SHApp.toast("Removed " + removed.clientName + " from queue", function () {
      st.queue.splice(idx, 0, removed);
      window.SHApp.saveAndRender();
    });
  }

  function render() {
    var st = window.SHApp.state;
    var esc = window.SHApp.esc;

    // 1. Waiting Column
    var waitingList = st.queue.filter(function (q) { return q.status === "waiting"; });
    var occupiedIds = st.queue.filter(function (q) { return q.status === "in_chair" && q.chairId; }).map(function (q) { return q.chairId; });
    var openChairs = st.chairs.filter(function (c) { return occupiedIds.indexOf(c.id) === -1; });

    var waitEl = document.getElementById("queue-col-waiting");
    if (waitingList.length === 0) {
      waitEl.innerHTML = '<div style="font-size:12px;color:var(--muted);padding:12px 4px;">No walk-ins waiting.</div>';
    } else {
      waitEl.innerHTML = waitingList.map(function (q) {
        var stylist = st.staff.find(function (m) { return m.id === q.stylistId; });
        var svc = st.services.find(function (s) { return s.id === q.serviceId; });
        var chairSelect = openChairs.length > 0
          ? '<select id="seat-sel-' + esc(q.id) + '" style="flex:1;min-height:38px;padding:4px 8px;font-size:12px;">' +
            openChairs.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>'; }).join("") + '</select>' +
            '<button class="btn-dark" style="padding:8px 10px;font-size:12px;" onclick="SHQueue.seatInChair(\'' + esc(q.id) + '\', document.getElementById(\'seat-sel-' + esc(q.id) + '\').value)">Seat →</button>'
          : '<span class="badge badge-warning">All Chairs Full</span>';
        return '<div class="queue-card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;"><strong>' + esc(q.clientName) + '</strong><span class="badge">' + esc(q.arrivedAt) + '</span></div>' +
          '<div style="font-size:12px;color:var(--muted);">' + esc(svc ? svc.name : "Service") + ' • ' + esc(stylist ? stylist.name : "Any Stylist") + '</div>' +
          '<div style="display:flex;gap:6px;align-items:center;">' + chairSelect +
          '<button class="btn-ghost" style="padding:8px 10px;font-size:12px;" onclick="SHQueue.removeQueue(\'' + esc(q.id) + '\')">✕</button></div></div>';
      }).join("");
    }

    // 2. Live Chair & Station Board
    var chairEl = document.getElementById("queue-col-chair");
    chairEl.innerHTML = st.chairs.map(function (ch) {
      var occupant = st.queue.find(function (q) { return q.status === "in_chair" && q.chairId === ch.id; });
      if (occupant) {
        var stylist = st.staff.find(function (m) { return m.id === occupant.stylistId; });
        var svc = st.services.find(function (s) { return s.id === occupant.serviceId; });
        return '<div class="chair-card occupied">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;"><strong>💈 ' + esc(ch.name) + (ch.isRented ? ' <span class="badge">Rented</span>' : '') + '</strong><span class="badge badge-accent">Occupied</span></div>' +
          '<div><strong>' + esc(occupant.clientName) + '</strong><div style="font-size:12px;color:var(--muted);">' + esc(svc ? svc.name : "Service") + ' • ' + esc(stylist ? stylist.name : "Stylist") + ' (' + esc(occupant.arrivedAt) + ')</div></div>' +
          '<button class="btn-primary" style="padding:8px 10px;font-size:12px;" onclick="SHQueue.releaseChairToPay(\'' + esc(occupant.id) + '\')">Ready to Pay (Free Chair) →</button></div>';
      }
      return '<div class="chair-card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;"><strong>💈 ' + esc(ch.name) + (ch.isRented ? ' <span class="badge">Rented</span>' : '') + '</strong><span class="badge badge-success">Open</span></div>' +
        '<div style="font-size:12px;color:var(--muted);">Ready for next client</div></div>';
    }).join("");

    // 3. Ready to Pay Column
    var readyList = st.queue.filter(function (q) { return q.status === "ready"; });
    var readyEl = document.getElementById("queue-col-ready");
    if (readyList.length === 0) {
      readyEl.innerHTML = '<div style="font-size:12px;color:var(--muted);padding:12px 4px;">No tickets waiting at register.</div>';
    } else {
      readyEl.innerHTML = readyList.map(function (q) {
        var stylist = st.staff.find(function (m) { return m.id === q.stylistId; });
        var svc = st.services.find(function (s) { return s.id === q.serviceId; });
        return '<div class="queue-card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;"><strong>' + esc(q.clientName) + '</strong><span class="badge">' + esc(q.arrivedAt) + '</span></div>' +
          '<div style="font-size:12px;color:var(--muted);">' + esc(svc ? svc.name : "Service") + ' • ' + esc(stylist ? stylist.name : "Stylist") + '</div>' +
          '<div style="display:flex;gap:6px;"><button class="btn-primary" style="padding:8px 10px;font-size:12px;flex:1;" onclick="SHQueue.handoffToCheckout(\'' + esc(q.id) + '\')">Open in Checkout →</button>' +
          '<button class="btn-ghost" style="padding:8px 10px;font-size:12px;" onclick="SHQueue.removeQueue(\'' + esc(q.id) + '\')">✕</button></div></div>';
      }).join("");
    }
  }

  return { render: render, seatInChair: seatInChair, releaseChairToPay: releaseChairToPay, handoffToCheckout: handoffToCheckout, addChair: addChair, addWalkIn: addWalkIn, removeQueue: removeQueue };
})();
