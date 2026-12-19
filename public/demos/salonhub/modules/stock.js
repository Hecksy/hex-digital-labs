// SalonHub — Dual-Mode Stock Tracker (Backbar Supplies + Retail Shelf)
window.SHStock = (function () {
  function adjust(id, delta) {
    var item = window.SHApp.state.stock.find(function (s) { return s.id === id; });
    if (!item) return;
    var prev = item.qty;
    var next = Math.max(0, prev + delta);
    if (next === prev) return;
    item.qty = next;
    window.SHApp.saveAndRender();
    window.SHApp.toast(item.name + " stock: " + next, function () {
      item.qty = prev;
      window.SHApp.saveAndRender();
    });
  }

  function addItem(type) {
    var name = prompt("New " + (type === "backbar" ? "Backbar Supply" : "Retail Product") + " Name:");
    if (!name || !name.trim()) return;
    var qty = parseInt(prompt("Starting Quantity:", "5"), 10);
    if (isNaN(qty) || qty < 0) qty = 0;
    var minQty = parseInt(prompt("Low-Stock Alert Threshold:", "2"), 10);
    if (isNaN(minQty) || minQty < 0) minQty = 1;
    var price = type === "retail" ? (parseFloat(prompt("Retail Sale Price:", "30")) || 0) : 0;
    window.SHApp.state.stock.push({
      id: "stk-" + Date.now(),
      name: name.trim(),
      type: type,
      qty: qty,
      minQty: minQty,
      price: Math.max(0, price)
    });
    window.SHApp.saveAndRender();
    window.SHApp.toast("Added to " + type + " stock.");
  }

  function openRestockList() {
    var esc = window.SHApp.esc;
    var low = window.SHApp.state.stock.filter(function (s) { return s.qty <= s.minQty; });
    var body = document.getElementById("restock-list-body");
    if (low.length === 0) {
      body.innerHTML = '<p style="color:var(--success);font-weight:700;">All supplies and retail items are above minimum stock!</p>';
    } else {
      body.innerHTML = low.map(function (s) {
        return '<div style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);">' +
          '<div><strong>' + esc(s.name) + '</strong> <span class="badge">' + esc(s.type) + '</span></div>' +
          '<div style="color:var(--danger);font-weight:700;">Have: ' + s.qty + ' (Min: ' + s.minQty + ')</div></div>';
      }).join("");
    }
    document.getElementById("modal-restock").classList.add("open");
  }

  function printRestockList() {
    var st = window.SHApp.state;
    var esc = window.SHApp.esc;
    var low = st.stock.filter(function (s) { return s.qty <= s.minQty; });
    var root = document.getElementById("print-root");
    root.className = "letter-pdf";
    root.innerHTML = '<h2>' + esc(st.settings.salonName) + ' — Restock Order List</h2>' +
      '<p>Date: ' + new Date().toLocaleDateString() + '</p><ul>' +
      low.map(function (s) { return '<li><strong>' + esc(s.name) + '</strong> (' + esc(s.type) + ') — Current: ' + s.qty + ', Min: ' + s.minQty + '</li>'; }).join("") +
      '</ul>';
    window.print();
  }

  function renderTable(type, targetId) {
    var st = window.SHApp.state;
    var esc = window.SHApp.esc;
    var cur = st.settings.currency || "$";
    var items = st.stock.filter(function (s) { return s.type === type; });
    document.getElementById(targetId).innerHTML = items.map(function (s) {
      var isLow = s.qty <= s.minQty;
      return '<tr>' +
        '<td><strong>' + esc(s.name) + '</strong>' + (isLow ? ' <span class="badge badge-danger">LOW</span>' : '') + '</td>' +
        (type === "retail" ? '<td>' + esc(cur) + Number(s.price).toFixed(2) + '</td>' : '') +
        '<td>Min: ' + s.minQty + '</td>' +
        '<td><div style="display:flex;align-items:center;gap:8px;">' +
        '<button class="stock-qty-btn" onclick="SHStock.adjust(\'' + esc(s.id) + '\',-1)">-</button>' +
        '<strong style="min-width:26px;text-align:center;">' + s.qty + '</strong>' +
        '<button class="stock-qty-btn" onclick="SHStock.adjust(\'' + esc(s.id) + '\',1)">+</button>' +
        '</div></td></tr>';
    }).join("");
  }

  function render() {
    renderTable("backbar", "stock-backbar-body");
    renderTable("retail", "stock-retail-body");
  }

  return { render: render, adjust: adjust, addItem: addItem, openRestockList: openRestockList, printRestockList: printRestockList };
})();
