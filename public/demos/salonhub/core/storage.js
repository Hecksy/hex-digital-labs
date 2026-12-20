// SalonHub — Local-First Storage, Persistent Theme Store, Fresh-Start State & JSON Backup
window.SHStorage = (function () {
  var KEY = "salonhub_demo_v2";

  function getThemeKey() {
    return (window.BRAND_CONFIG && window.BRAND_CONFIG.themeStorageKey) || "salonhub_theme_v1";
  }

  function loadSavedTheme() {
    try {
      var t = localStorage.getItem(getThemeKey());
      if (t && window.BRAND_CONFIG.themes[t]) return t;
    } catch (e) {}
    return window.BRAND_CONFIG.defaultTheme || "champagne";
  }

  function saveTheme(themeKey) {
    if (!themeKey || !window.BRAND_CONFIG.themes[themeKey]) return;
    try { localStorage.setItem(getThemeKey(), themeKey); } catch (e) {}
  }

  // PUBLIC DEMO: opens as an already set up salon with sample data. Real client builds start empty.
  function buildStartState(customSalon) {
    var cfg = window.BRAND_CONFIG;
    var persistedTheme = (customSalon && customSalon.theme) || loadSavedTheme();
    return {
      setupComplete: true,
      settings: {
        salonName: (customSalon && customSalon.salonName) || cfg.appName,
        taxRate: (customSalon && customSalon.taxRate !== undefined) ? Number(customSalon.taxRate) : cfg.defaultTaxRate,
        currency: (customSalon && customSalon.currency) || cfg.defaultCurrency,
        theme: persistedTheme,
        ownerPin: (customSalon && customSalon.ownerPin) || "1234",
        receiptFooter: "Thank you for visiting! Ask us about booking your next visit."
      },
      services: [
        { id: "svc-1", name: "Women's Haircut & Style", category: "Cuts", price: 65, duration: 45, taxable: true },
        { id: "svc-2", name: "Men's Cut & Fade", category: "Cuts", price: 38, duration: 30, taxable: true },
        { id: "svc-3", name: "Bang / Fringe Trim", category: "Cuts", price: 15, duration: 15, taxable: true },
        { id: "svc-4", name: "Root Touch-Up", category: "Color", price: 95, duration: 75, taxable: true },
        { id: "svc-5", name: "Full Balayage & Gloss", category: "Color", price: 210, duration: 150, taxable: true },
        { id: "svc-6", name: "Partial Highlights", category: "Color", price: 145, duration: 105, taxable: true },
        { id: "svc-7", name: "Deep Bond Repair Mask", category: "Treatments", price: 40, duration: 20, taxable: true },
        { id: "svc-8", name: "Keratin Smoothing", category: "Treatments", price: 195, duration: 120, taxable: true },
        { id: "svc-9", name: "Blowout & Waves", category: "Add-Ons", price: 48, duration: 35, taxable: true },
        { id: "svc-10", name: "Brow Wax & Tint", category: "Add-Ons", price: 28, duration: 20, taxable: true }
      ],
      modifiers: [
        { id: "mod-1", name: "+Long / Thick Hair", price: 15 },
        { id: "mod-2", name: "+Extra Color Bowl", price: 20 },
        { id: "mod-3", name: "+Toner / Gloss", price: 25 },
        { id: "mod-4", name: "+Deep Condition", price: 18 }
      ],
      chairs: [
        { id: "ch-1", name: "Chair 1", defaultStylistId: "st-1", isRented: false },
        { id: "ch-2", name: "Chair 2", defaultStylistId: "st-2", isRented: false },
        { id: "ch-3", name: "Chair 3", defaultStylistId: "st-3", isRented: true },
        { id: "ch-4", name: "Color Station", defaultStylistId: "st-1", isRented: false }
      ],
      staff: [
        { id: "st-1", name: "Maya Lin", role: "Master Colorist", pin: "1111", payModel: "commission", servicePct: 50, retailPct: 10, hourlyRate: 0, chairRent: 0, clockedIn: true, clockInTime: Date.now() - 3 * 3600000, hoursWorked: 24.5 },
        { id: "st-2", name: "Jordan Vance", role: "Senior Stylist", pin: "2222", payModel: "hourly", servicePct: 0, retailPct: 10, hourlyRate: 24, chairRent: 0, clockedIn: true, clockInTime: Date.now() - 2 * 3600000, hoursWorked: 31.0 },
        { id: "st-3", name: "Elena Rossi", role: "Independent Stylist", pin: "3333", payModel: "chair_rent", servicePct: 100, retailPct: 100, hourlyRate: 0, chairRent: 250, clockedIn: false, clockInTime: null, hoursWorked: 18.0 }
      ],
      clients: [
        {
          id: "cl-1", name: "Chloe Tremblay", phone: "555-555-0142", preferredStylistId: "st-1",
          alerts: "Sensitive scalp — ammonia-free color only. Prefers quiet chair.",
          formulas: [
            { date: "2026-11-14", mix: "Root: 6N + 6G (1:1) w/ 20vol (30m) | Gloss: 9V + Clear (15m)", stylist: "Maya Lin" },
            { date: "2026-09-20", mix: "Full Balayage: Clay Lightener 30vol | Tone: 9NB + 9P", stylist: "Maya Lin" }
          ],
          visits: [{ date: "2026-11-14", summary: "Root Touch-Up, Blowout & Waves", total: 164.45, stylist: "Maya Lin" }]
        },
        {
          id: "cl-2", name: "Marcus Bell", phone: "555-555-0188", preferredStylistId: "st-2",
          alerts: "Low skin fade, leave 1.5 inches textured on top.",
          formulas: [],
          visits: [{ date: "2026-12-01", summary: "Men's Cut & Fade", total: 43.70, stylist: "Jordan Vance" }]
        },
        {
          id: "cl-3", name: "Hannah Brooks", phone: "555-555-0194", preferredStylistId: "st-1",
          alerts: "Allergic to lavender essential oil.",
          formulas: [{ date: "2026-10-28", mix: "Partial Highlights: 20vol BlondeMe | Root Smudge: 7NA", stylist: "Maya Lin" }],
          visits: [{ date: "2026-10-28", summary: "Partial Highlights, Deep Bond Repair Mask", total: 212.75, stylist: "Maya Lin" }]
        }
      ],
      queue: [
        { id: "q-1", clientId: "cl-1", clientName: "Chloe Tremblay", stylistId: "st-1", serviceId: "svc-4", chairId: null, status: "ready", arrivedAt: "12:10 PM" },
        { id: "q-2", clientId: "cl-3", clientName: "Hannah Brooks", stylistId: "st-1", serviceId: "svc-6", chairId: "ch-1", status: "in_chair", arrivedAt: "12:35 PM" },
        { id: "q-3", clientId: null, clientName: "Walk-In (Liam)", stylistId: "st-2", serviceId: "svc-2", chairId: null, status: "waiting", arrivedAt: "12:55 PM" }
      ],
      stock: [
        { id: "stk-1", name: "20vol Cream Developer (1L)", type: "backbar", qty: 2, minQty: 4, price: 0 },
        { id: "stk-2", name: "6N Permanent Color Tube", type: "backbar", qty: 6, minQty: 3, price: 0 },
        { id: "stk-3", name: "Pre-Cut Highlight Foils (Box)", type: "backbar", qty: 1, minQty: 2, price: 0 },
        { id: "stk-4", name: "Nitrile Salon Gloves (M)", type: "backbar", qty: 5, minQty: 2, price: 0 },
        { id: "stk-5", name: "Velvet Repair Shampoo 300ml", type: "retail", qty: 8, minQty: 3, price: 32 },
        { id: "stk-6", name: "Argan Shine Leave-In Oil", type: "retail", qty: 2, minQty: 3, price: 38 },
        { id: "stk-7", name: "Matte Clay Styling Pomade", type: "retail", qty: 6, minQty: 2, price: 26 }
      ],
      transactions: [
        {
          id: "tx-1001", date: new Date().toISOString(), clientId: "cl-2", clientName: "Marcus Bell",
          items: [{ name: "Men's Cut & Fade", price: 38, stylistId: "st-2", type: "service" }],
          subtotal: 38, tax: 5.70, tip: 6.84, total: 50.54, paymentMethod: "Card"
        }
      ]
    };
  }

  function load() {
    var savedTheme = loadSavedTheme();
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (!parsed.chairs) parsed.chairs = buildStartState(null).chairs;
        ["services", "modifiers", "staff", "clients", "queue", "stock", "transactions"].forEach(function (k) { if (!Array.isArray(parsed[k])) parsed[k] = []; });
        if (parsed.settings) {
          parsed.settings.theme = parsed.settings.theme || savedTheme;
          saveTheme(parsed.settings.theme);
        }
        return parsed;
      }
    } catch (e) {}
    var fresh = buildStartState(null);
    fresh.settings.theme = savedTheme;
    return fresh;
  }

  function save(state) {
    if (state && state.settings && state.settings.theme) {
      saveTheme(state.settings.theme);
    }
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { try { window.SHApp.toast("This device is out of storage space. Export a backup now."); } catch (_) {} }
  }

  function exportJson(state) {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "salonhub-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    URL.revokeObjectURL(url);
  }

  // ---- Passphrase-encrypted backups (AES-256-GCM, key from PBKDF2-SHA256) ----
  function b64(buf) {
    var bytes = new Uint8Array(buf), bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function unb64(str) {
    var bin = atob(str), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function canEncrypt() {
    return !!(window.crypto && window.crypto.subtle && window.TextEncoder);
  }
  function deriveKey(pass, salt, usage) {
    var enc = new TextEncoder();
    return crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey"]).then(function (base) {
      return crypto.subtle.deriveKey(
        { name: "PBKDF2", salt: salt, iterations: 250000, hash: "SHA-256" },
        base, { name: "AES-GCM", length: 256 }, false, usage);
    });
  }
  function encryptState(state, pass) {
    var salt = crypto.getRandomValues(new Uint8Array(16));
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return deriveKey(pass, salt, ["encrypt"]).then(function (key) {
      return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, new TextEncoder().encode(JSON.stringify(state)));
    }).then(function (ct) {
      return { format: "salonhub-encrypted-v1", kdf: "PBKDF2-SHA256-250000", cipher: "AES-256-GCM", salt: b64(salt), iv: b64(iv), data: b64(ct) };
    });
  }
  function decryptState(pkg, pass) {
    return deriveKey(pass, unb64(pkg.salt), ["decrypt"]).then(function (key) {
      return crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(pkg.iv) }, key, unb64(pkg.data));
    }).then(function (pt) {
      return JSON.parse(new TextDecoder().decode(pt));
    });
  }
  function downloadText(filename, text) {
    var blob = new Blob([text], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  return {
    load: load, save: save, loadSavedTheme: loadSavedTheme, saveTheme: saveTheme, buildStartState: buildStartState, exportJson: exportJson,
    canEncrypt: canEncrypt, encryptState: encryptState, decryptState: decryptState, downloadText: downloadText
  };
})();
