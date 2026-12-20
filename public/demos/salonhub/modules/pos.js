// SalonHub — 1-Tap POS, Live Ticket Drawer & Dual-Format Receipt Printer
window.SHPos = (function () {
  var activeCat = "All";
  var ticket = {
    clientId: null,
    clientName: "Walk-In Client",
    stylistId: "st-1",
    items: [],
    tipMode: "18",
    customTip: 0,
    paymentMethod: "Card"
  };
  var lastReceipt = null;
  var queueRef = null; // queue entry handed off to checkout

  function esc(v) { return window.SHApp.esc(v); }

  function fmt(n) {
    return (window.SHApp.state.settings.currency || "$") + Number(n || 0).toFixed(2);
  }

  function setCategory(cat) {
    activeCat = cat;
    render();
  }

  function addService(svcId) {
    var st = window.SHApp.state;
    var svc = st.services.find(function (s) { return s.id === svcId; });
    if (!svc) return;
    ticket.items.push({
      uid: "it-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      refId: svc.id,
      name: svc.name,
      price: svc.price,
      taxable: svc.taxable !== false,
      stylistId: ticket.stylistId,
      type: "service"
    });
    renderTicket();
  }

  function addRetail(stkId) {
    var st = window.SHApp.state;
    var item = st.stock.find(function (s) { return s.id === stkId; });
    if (!item) return;
    if (item.qty <= 0) {
      window.SHApp.toast(item.name + " is out of stock!");
      return;
    }
    ticket.items.push({
      uid: "it-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      refId: item.id,
      name: item.name,
      price: item.price,
      taxable: true,
      stylistId: ticket.stylistId,
      type: "retail"
    });
    renderTicket();
  }

  function addModifier(modId) {
    var st = window.SHApp.state;
    var mod = st.modifiers.find(function (m) { return m.id === modId; });
    if (!mod) return;
    ticket.items.push({
      uid: "it-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      refId: mod.id,
      name: mod.name,
      price: mod.price,
      taxable: true,
      stylistId: ticket.stylistId,
      type: "service"
    });
    renderTicket();
  }

  function removeItem(uid) {
    ticket.items = ticket.items.filter(function (i) { return i.uid !== uid; });
    renderTicket();
  }

  function setItemStylist(uid, stylistId) {
    var it = ticket.items.find(function (i) { return i.uid === uid; });
    if (it) it.stylistId = stylistId;
  }

  function attachClient(clientId, stylistId, preServiceId, walkInName, fromQueueId) {
    var st = window.SHApp.state;
    queueRef = fromQueueId || null;
    if (!clientId) {
      ticket.clientId = null;
      ticket.clientName = walkInName || "Walk-In Client";
    } else {
      var cl = st.clients.find(function (c) { return c.id === clientId; });
      if (cl) {
        ticket.clientId = cl.id;
        ticket.clientName = cl.name;
        if (cl.preferredStylistId) ticket.stylistId = cl.preferredStylistId;
      }
    }
    if (stylistId) ticket.stylistId = stylistId;
    if (preServiceId) addService(preServiceId);
    renderTicket();
  }

  function setStylist(stylistId) {
    ticket.stylistId = stylistId;
    renderTicket();
  }

  function setTip(mode) {
    ticket.tipMode = mode;
    if (mode === "custom") {
      var val = prompt("Enter custom tip amount (" + (window.SHApp.state.settings.currency || "$") + "):", ticket.customTip || "10");
      ticket.customTip = Math.max(0, parseFloat(val) || 0);
    }
    renderTicket();
  }

  function setPaymentMethod(method) {
    ticket.paymentMethod = method;
    renderTicket();
  }

  function computeTotals() {
    var taxRate = Number(window.SHApp.state.settings.taxRate || 0) / 100;
    var subtotal = 0;
    var taxable = 0;
    ticket.items.forEach(function (i) {
      subtotal += Number(i.price);
      if (i.taxable) taxable += Number(i.price);
    });
    var tax = taxable * taxRate;
    var tip = 0;
    if (ticket.tipMode === "15") tip = subtotal * 0.15;
    else if (ticket.tipMode === "18") tip = subtotal * 0.18;
    else if (ticket.tipMode === "20") tip = subtotal * 0.20;
    else if (ticket.tipMode === "custom") tip = ticket.customTip;
    return { subtotal: subtotal, tax: tax, tip: tip, total: subtotal + tax + tip };
  }

  function completeSale(openPrint) {
    if (ticket.items.length === 0) {
      window.SHApp.toast("Add at least one service or product first.");
      return;
    }
    var st = window.SHApp.state;
    var totals = computeTotals();

    // Deduct retail inventory automatically
    ticket.items.forEach(function (it) {
      if (it.type === "retail") {
        var stk = st.stock.find(function (s) { return s.id === it.refId; });
        if (stk && stk.qty > 0) stk.qty -= 1;
      }
    });

    var tx = {
      id: "TX-" + Math.floor(1000 + Math.random() * 9000),
      date: new Date().toISOString(),
      clientId: ticket.clientId,
      clientName: ticket.clientName,
      items: ticket.items.slice(),
      subtotal: totals.subtotal,
      tax: totals.tax,
      tip: totals.tip,
      total: totals.total,
      paymentMethod: ticket.paymentMethod
    };
    st.transactions.unshift(tx);

    // Log visit to Client Profile
    if (ticket.clientId) {
      var cl = st.clients.find(function (c) { return c.id === ticket.clientId; });
      if (cl) {
        var primaryStylist = st.staff.find(function (m) { return m.id === ticket.stylistId; });
        cl.visits.unshift({
          date: tx.date.slice(0, 10),
          summary: ticket.items.map(function (i) { return i.name; }).join(", "),
          total: totals.total,
          stylist: primaryStylist ? primaryStylist.name : "Front Desk"
        });
      }
    }
    // Clear the handed-off entry from the Ready-to-Pay column (walk-ins included)
    if (queueRef) {
      st.queue = st.queue.filter(function (q) { return q.id !== queueRef; });
    } else if (ticket.clientId) {
      st.queue = st.queue.filter(function (q) { return !(q.clientId === ticket.clientId && q.status === "ready"); });
    }
    queueRef = null;

    lastReceipt = tx;
    ticket.items = [];
    ticket.customTip = 0;
    ticket.clientId = null;
    ticket.clientName = "Walk-In Client";
    window.SHApp.saveAndRender();
    window.SHApp.toast("Payment logged (" + tx.paymentMethod + ") — " + fmt(tx.total));

    if (openPrint) openReceiptModal(tx);
  }

  function openReceiptModal(tx) {
    lastReceipt = tx || lastReceipt;
    if (!lastReceipt) return;
    var st = window.SHApp.state;
    var html = buildReceiptHtml(lastReceipt, st);
    document.getElementById("receipt-preview-body").innerHTML = html;
    document.getElementById("modal-receipt").classList.add("open");
  }

  function buildReceiptHtml(tx, st) {
    var rows = tx.items.map(function (it) {
      var stylist = st.staff.find(function (m) { return m.id === it.stylistId; });
      return '<div style="display:flex;justify-content:space-between;margin:4px 0;">' +
        '<div><strong>' + esc(it.name) + '</strong><br><small>' + esc(stylist ? stylist.name : "Staff") + '</small></div>' +
        '<div>' + fmt(it.price) + '</div></div>';
    }).join("");
    return '<div style="text-align:center;border-bottom:1px dashed #999;padding-bottom:8px;margin-bottom:8px;">' +
      '<div style="font-size:16px;font-weight:800;">' + esc(st.settings.salonName) + '</div>' +
      '<div style="font-size:11px;">Receipt #' + esc(tx.id) + ' • ' + new Date(tx.date).toLocaleString() + '</div>' +
      '<div style="font-size:12px;margin-top:4px;">Client: <strong>' + esc(tx.clientName) + '</strong></div>' +
      '</div>' +
      rows +
      '<div style="border-top:1px dashed #999;margin-top:8px;padding-top:8px;font-size:13px;">' +
      '<div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span>' + fmt(tx.subtotal) + '</span></div>' +
      '<div style="display:flex;justify-content:space-between;"><span>Tax (' + esc(st.settings.taxRate) + '%)</span><span>' + fmt(tx.tax) + '</span></div>' +
      '<div style="display:flex;justify-content:space-between;"><span>Tip</span><span>' + fmt(tx.tip) + '</span></div>' +
      '<div style="display:flex;justify-content:space-between;font-weight:800;font-size:15px;margin-top:4px;"><span>TOTAL (' + esc(tx.paymentMethod) + ')</span><span>' + fmt(tx.total) + '</span></div>' +
      '</div>' +
      '<div style="text-align:center;margin-top:12px;font-size:11px;color:#555;">' + esc(st.settings.receiptFooter || "") + '</div>';
  }

  function printReceipt(formatClass) {
    if (!lastReceipt) return;
    var root = document.getElementById("print-root");
    root.className = formatClass; // "thermal-80" or "letter-pdf"
    root.innerHTML = buildReceiptHtml(lastReceipt, window.SHApp.state);
    window.print();
  }

  function peekFormula() {
    if (!ticket.clientId) {
      window.SHApp.toast("Attach a saved client to peek their color formula.");
      return;
    }
    window.SHClients.openFormulaPeek(ticket.clientId);
  }

  function render() {
    var st = window.SHApp.state;
    var cats = ["All", "Cuts", "Color", "Treatments", "Add-Ons", "Retail"];
    document.getElementById("pos-cat-tabs").innerHTML = cats.map(function (c) {
      return '<button class="cat-tab ' + (activeCat === c ? "active" : "") + '" onclick="SHPos.setCategory(\'' + c + '\')">' + c + '</button>';
    }).join("");

    var tiles = "";
    if (activeCat === "All" || activeCat !== "Retail") {
      st.services.filter(function (s) { return activeCat === "All" || s.category === activeCat; }).forEach(function (s) {
        tiles += '<button class="service-tile" data-cat="' + esc(s.category) + '" onclick="SHPos.addService(\'' + s.id + '\')">' +
          '<div class="tile-name">' + esc(s.name) + '</div>' +
          '<div class="tile-meta"><span>' + s.duration + ' min</span><span class="tile-price">' + fmt(s.price) + '</span></div>' +
          '</button>';
      });
    }
    if (activeCat === "All" || activeCat === "Retail") {
      st.stock.filter(function (item) { return item.type === "retail"; }).forEach(function (item) {
        tiles += '<button class="service-tile" data-cat="Retail" onclick="SHPos.addRetail(\'' + item.id + '\')">' +
          '<div class="tile-name">' + esc(item.name) + '</div>' +
          '<div class="tile-meta"><span>Stock: ' + item.qty + '</span><span class="tile-price">' + fmt(item.price) + '</span></div>' +
          '</button>';
      });
    }
    document.getElementById("pos-service-grid").innerHTML = tiles;

    document.getElementById("pos-modifier-strip").innerHTML = (st.modifiers.length ? '<span style="font-size:12px;font-weight:700;color:var(--muted);">Quick Add:</span>' : "") +
      st.modifiers.map(function (m) {
        return '<button class="mod-btn" onclick="SHPos.addModifier(\'' + m.id + '\')">' + esc(m.name) + ' ' + fmt(m.price) + '</button>';
      }).join("");

    renderTicket();
  }

  function renderTicket() {
    var st = window.SHApp.state;
    var clientOpts = '<option value="">Walk-In Client</option>' + st.clients.map(function (c) {
      return '<option value="' + c.id + '" ' + (ticket.clientId === c.id ? "selected" : "") + '>' + esc(c.name) + '</option>';
    }).join("");
    document.getElementById("pos-client-select").innerHTML = clientOpts;

    var stylistOpts = st.staff.map(function (m) {
      return '<option value="' + m.id + '" ' + (ticket.stylistId === m.id ? "selected" : "") + '>' + esc(m.name) + '</option>';
    }).join("");
    document.getElementById("pos-stylist-select").innerHTML = stylistOpts;

    var itemsEl = document.getElementById("pos-ticket-items");
    if (ticket.items.length === 0) {
      itemsEl.innerHTML = '<div style="text-align:center;color:var(--muted);padding:34px 12px;font-size:13px;">Tap any service or retail tile on the left to start a ticket.</div>';
    } else {
      itemsEl.innerHTML = ticket.items.map(function (it) {
        var opts = st.staff.map(function (m) {
          return '<option value="' + m.id + '" ' + (it.stylistId === m.id ? "selected" : "") + '>' + esc(m.name) + '</option>';
        }).join("");
        return '<div class="ticket-item">' +
          '<div class="ticket-item-top"><strong>' + esc(it.name) + '</strong><strong>' + fmt(it.price) + '</strong></div>' +
          '<div class="ticket-item-bottom">' +
          '<select style="padding:4px 8px;font-size:12px;" onchange="SHPos.setItemStylist(\'' + it.uid + '\', this.value)">' + opts + '</select>' +
          '<button style="padding:4px 8px;font-size:11px;color:var(--danger);" onclick="SHPos.removeItem(\'' + it.uid + '\')">Remove</button>' +
          '</div></div>';
      }).join("");
    }

    var t = computeTotals();
    document.getElementById("pos-subtotal").textContent = fmt(t.subtotal);
    document.getElementById("pos-tax-label").textContent = "Tax (" + st.settings.taxRate + "%)";
    document.getElementById("pos-tax").textContent = fmt(t.tax);
    document.getElementById("pos-tip").textContent = fmt(t.tip);
    document.getElementById("pos-total").textContent = fmt(t.total);

    document.querySelectorAll(".tip-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-tip") === ticket.tipMode);
    });
    document.querySelectorAll(".pay-method-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-pay") === ticket.paymentMethod);
    });
  }

  return {
    render: render, setCategory: setCategory, addService: addService, addRetail: addRetail,
    addModifier: addModifier, removeItem: removeItem, setItemStylist: setItemStylist,
    attachClient: attachClient, setStylist: setStylist, setTip: setTip,
    setPaymentMethod: setPaymentMethod, completeSale: completeSale,
    openReceiptModal: openReceiptModal, printReceipt: printReceipt, peekFormula: peekFormula
  };
})();
