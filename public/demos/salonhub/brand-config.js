// SalonHub — Central Brand & Build Configuration
// Never hardcode client names, colors, or tax rates inside feature modules.
window.BRAND_CONFIG = {
  appName: "SalonHub",
  tagline: "Front-Desk Salon Command Center",
  packageId: "com.hexdigitallabs.salonhub",
  version: "v1.1.0",
  buildNumber: 5,
  APP_IS_TEST_BUILD: false,
  buildStage: "Release",
  payAutoLockSeconds: 30,
  logoData: "",   // the client's logo (set by the HEX Client Builder); empty = the standard SH badge
  themeStorageKey: "salonhub_theme_v1",
  defaultCurrency: "$",
  defaultTaxRate: 15,
  defaultTheme: "champagne",
  themes: {
    champagne: {
      name: "Warm Champagne & Espresso",
      bg: "#FAF7F2",
      surface: "#FFFFFF",
      surfaceAlt: "#F3EDE4",
      text: "#2C2520",
      muted: "#6E6157",
      primary: "#2C2520",
      accent: "#B88450",
      accentText: "#FFFFFF",
      border: "#E5DDD3",
      danger: "#C94A4A",
      success: "#2F6F49",
      warning: "#B5781E"
    },
    obsidian: {
      name: "Obsidian & Rose Gold",
      bg: "#161414",
      surface: "#221F1F",
      surfaceAlt: "#2B2727",
      text: "#F5EFEA",
      muted: "#B3A8A2",
      primary: "#D49A89",
      accent: "#D49A89",
      accentText: "#161414",
      border: "#3A3434",
      danger: "#E06363",
      success: "#59A878",
      warning: "#E0A44B"
    },
    sage: {
      name: "Sage & Ivory",
      bg: "#F4F7F4",
      surface: "#FFFFFF",
      surfaceAlt: "#EBF1EB",
      text: "#233029",
      muted: "#596B61",
      primary: "#2F4538",
      accent: "#4E7361",
      accentText: "#FFFFFF",
      border: "#D8E2D8",
      danger: "#C94A4A",
      success: "#2F6F49",
      warning: "#B5781E"
    }
  },
  features: {
    pos: true,
    queue: true,
    chairs: true,
    clients: true,
    staff: true,
    stock: true,
    thermalReceipt80mm: true,
    letterReceiptPdf: true
  },
  whatsNew: [
    {
      version: "v1.1.0 (Build 5)",
      date: "2026-12-19",
      notes: [
        "Starts clean: no sample clients, staff, prices or PINs. The first-launch setup asks for your salon name, your Owner PIN, services, retail, staff pay plans and chairs.",
        "Owner PIN is chosen by you (easy PINs like 1234 are refused). Too many wrong PIN tries locks the keypad for 30 seconds.",
        "Staff pay plans (commission %, hourly rate or chair rent) are now entered in setup instead of filled in for you.",
        "Quick-add extras (such as long-hair add-ons) are set up by you.",
        "Erase All Data replaces the old reset option."
      ]
    },
    {
      version: "v1.0.1 (Build 4)",
      date: "2026-12-19",
      notes: [
        "Encrypted backups: Export asks for a passphrase and saves an AES-256 encrypted file. Backup export, restore and Re-run Setup now need the Owner PIN.",
        "Checkout fix: walk-ins handed off from the Floor are cleared from Ready to Pay after payment and keep their name.",
        "Security: the Owner PIN is no longer shown on screen once a salon sets its own; PINs must be 4 unique digits.",
        "Names, alerts, formulas and receipt text with special characters now display safely everywhere.",
        "Checkout now says what it does: it logs a payment taken on your own card terminal or cash drawer."
      ]
    },
    {
      version: "v1.0.0 Release (Build 3)",
      date: "2026-12-19",
      notes: [
        "Persistent Theme Engine: selected theme saves to dedicated localStorage key + app state, applies instantly on boot with zero flash, previews live in Setup Wizard, and persists across data erases.",
        "Live Chair & Station Board on the Floor tab: add/name chairs, tag Rented chairs, seat waiting clients into Open stations, and auto-free chairs on Ready to Pay.",
        "4-Step First-Launch Setup Wizard: configure Salon Basics, Services & Prices, Retail Items, and Staff & Chairs.",
        "Employee Pay Privacy: roster hides rates/models/PINs; Staff PIN reveals own pay only, Owner PIN unlocks full payroll, with 30-second inactivity auto-lock.",
        "1-Tap POS, 80mm Thermal & Letter/PDF receipts, Color Formula Book, Dual-Mode Stock Tracker with 5-second Undo toasts."
      ]
    }
  ]
};
