// SalonHub — Employee Tracking, Private Pay View (Own PIN or Owner PIN) & 30s Inactivity Auto-Lock
window.SHStaff = (function () {
  var unlockedRole = null;    // null | "staff" | "owner"
  var unlockedStaffId = null; // staff id when unlockedRole === "staff"
  var remainingSecs = 0;
  var lockInterval = null;

  function getTimeoutSeconds() {
    return (window.BRAND_CONFIG && window.BRAND_CONFIG.payAutoLockSeconds) || 30;
  }

  function startAutoLockTimer() {
    stopAutoLockTimer();
    remainingSecs = getTimeoutSeconds();
    updateCountdownBadge();
    lockInterval = setInterval(function () {
      remainingSecs -= 1;
      if (remainingSecs <= 0) {
        lockPayouts(false, "Pay view auto-locked after " + getTimeoutSeconds() + "s of inactivity.");
      } else {
        updateCountdownBadge();
      }
    }, 1000);
  }

  function stopAutoLockTimer() {
    if (lockInterval) {
      clearInterval(lockInterval);
      lockInterval = null;
    }
  }

  function bumpInactivity() {
    if (!unlockedRole) return;
    remainingSecs = getTimeoutSeconds();
    updateCountdownBadge();
  }

  function updateCountdownBadge() {
    var badge = document.getElementById("pay-autolock-badge");
    if (badge) {
      badge.textContent = "Auto-lock: " + remainingSecs + "s";
      badge.className = "badge " + (remainingSecs <= 10 ? "badge-danger" : "badge-warning");
    }
  }

  function unlockPayouts() {
    window.SHAuth.requireStaffOrOwnerPin(function (auth) {
      unlockedRole = auth.role;
      unlockedStaffId = auth.staffId;
      render();
      startAutoLockTimer();
      if (auth.role === "owner") {
        window.SHApp.toast("Owner Payroll Unlocked (30s auto-lock active)");
      } else if (auth.member) {
        window.SHApp.toast("Private pay unlocked for " + auth.member.name + " (30s auto-lock)");
      }
    });
  }

  function lockPayouts(silent, customMsg) {
    stopAutoLockTimer();
    if (!unlockedRole) return;
    unlockedRole = null;
    unlockedStaffId = null;
    render();
    if (!silent) {
      window.SHApp.toast(customMsg || "Pay view locked.");
    }
  }

  function formatPayModel(m, cur) {
    if (m.payModel === "hourly") return "Hourly (" + cur + m.hourlyRate + "/hr)";
    if (m.payModel === "commission") return "Commission (" + m.servicePct + "% Svc / " + m.retailPct + "% Ret)";
    return "Chair Rental (" + cur + m.chairRent + "/wk)";
  }

  function calculateMemberStats(member, transactions) {
    var serviceRev = 0;
    var retailRev = 0;
    var tips = 0;

    transactions.forEach(function (tx) {
      var memberItems = tx.items.filter(function (i) { return i.stylistId === member.id; });
      if (memberItems.length === 0) return;
      var txMemberSub = 0;
      memberItems.forEach(function (i) {
        if (i.type === "retail") retailRev += Number(i.price);
        else serviceRev += Number(i.price);
        txMemberSub += Number(i.price);
      });
      if (tx.subtotal > 0) {
        tips += Number(tx.tip || 0) * (txMemberSub / tx.subtotal);
      }
    });

    var basePay = 0;
    if (member.payModel === "hourly") {
      basePay = member.hoursWorked * member.hourlyRate + retailRev * (member.retailPct / 100);
    } else if (member.payModel === "commission") {
      basePay = serviceRev * (member.servicePct / 100) + retailRev * (member.retailPct / 100);
    } else if (member.payModel === "chair_rent") {
      basePay = (serviceRev + retailRev) - member.chairRent;
    }
    return { serviceRev: serviceRev, retailRev: retailRev, tips: tips, basePay: basePay };
  }

  function printPayoutReport() {
    if (unlockedRole !== "owner") {
      window.SHApp.toast("Owner PIN required to print full salon payroll.");
      return;
    }
    var st = window.SHApp.state;
    var esc = window.SHApp.esc;
    var cur = st.settings.currency || "$";
    var rows = st.staff.map(function (m) {
      var stats = calculateMemberStats(m, st.transactions);
      return '<tr><td>' + esc(m.name) + ' (' + esc(formatPayModel(m, cur)) + ')</td><td>' + m.hoursWorked.toFixed(1) + 'h</td><td>' + esc(cur) + stats.serviceRev.toFixed(2) + '</td><td>' + esc(cur) + stats.retailRev.toFixed(2) + '</td><td>' + esc(cur) + stats.tips.toFixed(2) + '</td><td><strong>' + esc(cur) + (stats.basePay + stats.tips).toFixed(2) + '</strong></td></tr>';
    }).join("");
    var root = document.getElementById("print-root");
    root.className = "letter-pdf";
    root.innerHTML = '<h2>' + esc(st.settings.salonName) + ' — Staff Payout & Tip Summary</h2>' +
      '<p>Generated: ' + new Date().toLocaleString() + '</p>' +
      '<table style="width:100%;border-collapse:collapse;margin-top:14px;" border="1" cellpadding="8"><thead><tr><th>Stylist</th><th>Hours</th><th>Services</th><th>Retail</th><th>Tips</th><th>Est. Total</th></tr></thead><tbody>' + rows + '</tbody></table>';
    window.print();
  }

  function render() {
    var st = window.SHApp.state;
    var esc = window.SHApp.esc;
    var cur = st.settings.currency || "$";

    // Public Roster: Hides pay rates, pay models, and PINs from other employees
    var rosterHtml = st.staff.map(function (m) {
      return '<div class="card" style="display:flex;justify-content:space-between;align-items:center;">' +
        '<div><strong>' + esc(m.name) + '</strong> <span class="badge">' + esc(m.role) + '</span>' +
        '<div style="font-size:12px;color:var(--muted);margin-top:4px;">Pay &amp; tips hidden (PIN protected)</div></div>' +
        '<span class="badge ' + (m.clockedIn ? "badge-success" : "") + '">' + (m.clockedIn ? "● Clocked In" : "Off Shift") + '</span>' +
        '</div>';
    }).join("");
    document.getElementById("staff-roster").innerHTML = rosterHtml;

    var payoutBox = document.getElementById("staff-payout-box");
    if (!unlockedRole) {
      payoutBox.innerHTML = '<div style="text-align:center;padding:26px 16px;">' +
        '<h3 style="margin-bottom:6px;">Private Pay &amp; Tips</h3>' +
        '<p style="color:var(--muted);font-size:13px;margin-bottom:14px;">Employee pay is hidden from other staff. Enter your 4-digit Staff PIN to view your own pay, or enter the Owner PIN for full salon payroll. Auto-locks after ' + getTimeoutSeconds() + 's of inactivity.</p>' +
        '<button class="btn-primary" style="padding:11px 18px;" onclick="SHStaff.unlockPayouts()">🔒 Unlock My Pay / Owner Payroll (PIN)</button></div>';
      return;
    }

    var visibleStaff = unlockedRole === "owner"
      ? st.staff
      : st.staff.filter(function (m) { return m.id === unlockedStaffId; });

    var rows = visibleStaff.map(function (m) {
      var stats = calculateMemberStats(m, st.transactions);
      return '<tr><td><strong>' + esc(m.name) + '</strong><br><small style="color:var(--muted);">' + esc(formatPayModel(m, cur)) + '</small></td>' +
        '<td>' + m.hoursWorked.toFixed(1) + 'h</td>' +
        '<td>' + esc(cur) + stats.serviceRev.toFixed(2) + '</td>' +
        '<td>' + esc(cur) + stats.retailRev.toFixed(2) + '</td>' +
        '<td>' + esc(cur) + stats.tips.toFixed(2) + '</td>' +
        '<td><strong>' + esc(cur) + (stats.basePay + stats.tips).toFixed(2) + '</strong></td></tr>';
    }).join("");

    var headerTitle = unlockedRole === "owner"
      ? "Owner Payroll Summary (All Staff)"
      : "My Private Pay & Tips (" + esc(visibleStaff[0] ? visibleStaff[0].name : "") + ")";

    var printBtn = unlockedRole === "owner"
      ? '<button class="btn-dark" style="padding:8px 12px;font-size:12px;" onclick="SHStaff.printPayoutReport()">Print Payroll Sheet</button>'
      : '';

    payoutBox.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;">' +
      '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;"><h3>' + headerTitle + '</h3><span id="pay-autolock-badge" class="badge badge-warning">Auto-lock: ' + (remainingSecs || getTimeoutSeconds()) + 's</span></div>' +
      '<div style="display:flex;gap:8px;">' + printBtn +
      '<button class="btn-ghost" style="padding:8px 12px;font-size:12px;" onclick="SHStaff.lockPayouts(false)">🔒 Lock Now</button></div></div>' +
      '<table class="data-table"><thead><tr><th>Stylist &amp; Pay Plan</th><th>Hours</th><th>Service Rev</th><th>Retail Rev</th><th>Tips</th><th>Est. Payout + Tips</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  return {
    render: render,
    unlockPayouts: unlockPayouts,
    lockPayouts: lockPayouts,
    bumpInactivity: bumpInactivity,
    printPayoutReport: printPayoutReport
  };
})();
