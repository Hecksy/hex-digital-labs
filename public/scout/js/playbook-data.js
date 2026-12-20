// The HEX Digital Labs Lead Scout Playbook & Field Kit, as data. Text follows the playbook PDF.
// Placeholders in [square brackets] are filled in from the lead and the scout's profile by fillTemplate() in logic.js.

export const DEMO_URLS = {
  wrenchflow: "https://hexdigitallabs.com/wrenchflow/",
  salonhub: "https://hexdigitallabs.com/salonhub/",
  pawflow: "https://hexdigitallabs.com/pawflow/"
};
export const SITE_URL = "https://hexdigitallabs.com";

export const SCRIPT = {
  intro: "Keep every conversation casual and low-pressure. Your job is not to close a custom software deal on the spot. It is to spot a real workflow headache and book a 10-minute demo with our team, or grab the decision-maker's contact info.",
  steps: [
    {
      key: "opener", title: "The Opener",
      say: "Hey, how's it going? I'm [Scout Name]. I'm working with a local software studio called HEX Digital Labs. I know you're busy, so I'll take 30 seconds. Is the owner or shop manager around?",
      ifNot: { label: "If they aren't available", say: "No problem at all. What's their name and the best time to catch them, or an email I can send a quick link to?" }
    },
    {
      key: "hook", title: "The Hook (find the pain point)",
      say: "We build simple, custom desktop and mobile apps for Android and iPhone/iPad for local small businesses, things like job tracking, invoicing, staff schedules, and inventory, without the crazy monthly subscription fees. Just out of curiosity, are you guys still running things on paper, spreadsheets, or paying way too much for software that only does half of what you actually need?"
    },
    {
      key: "pitch", title: "The Pitch (tailor to their reaction)",
      variants: [
        { label: "If they mention paper or spreadsheets", say: "That's actually why I stopped by. We build offline-first apps that work right on your front-desk computer and your staff's phones, customized to how you already run the shop. We even have working demos already built for shops like auto repair, salons, and grooming." },
        { label: "If they mention expensive or clunky software", say: "Yeah, we hear that a lot. Most of those big apps charge per-user every month for features you never touch. We build a clean, custom setup you actually own, tailored to your exact workflow." }
      ]
    },
    {
      key: "close", title: "The Close (get the demo or contact info)",
      say: "I don't want to hold you up right now, but can I grab your email or cell to send you a quick link to hexdigitallabs.com so you can check out a demo? Or if you've got 10 minutes later this week, I can set up a quick walkthrough with our development team to show you how it'd look for [Business Name]."
    }
  ]
};

export const OBJECTIONS = [
  { q: "We're too busy right now.", a: "Totally get it, that's usually a good sign. Let me leave my card or grab your email and I'll send a 2-minute demo link you can look at whenever you've got a breather." },
  { q: "We all use iPhones / iPads here. Does it work on Apple?", a: "Yep! Instead of making you deal with App Store approvals or extra Apple fees, we set it up as an installable web app. You open a link in Safari, tap Add to Home Screen, and it sits right on your screen with an icon and runs just like a regular app, even offline." },
  { q: "How much does it cost?", a: "It depends on what you need, since everything is custom-built rather than a bloated monthly subscription. Our team puts together a straightforward flat quote after a quick 10-minute chat, no pressure at all." },
  { q: "We're fine with what we have.", a: "Fair enough! If you ever get tired of chasing down paper tickets or paying rising software fees, keep us in mind. Mind if I leave a link just in case?" }
];

export const EMAILS = [
  {
    key: "cold", title: "Cold outreach email",
    subjects: [
      "Quick question about [Business Name]'s workflow",
      "Custom shop software for [Business Name] (no bloated monthly fees)",
      "Local software built for [Industry]"
    ],
    body: "Hi [Owner Name],\n\nI'm [Scout Name] with HEX Digital Labs. We're a local software agency building custom desktop (Windows) and mobile apps for Android and iPhone/iPad for small businesses.\n\nWe build clean, offline-first tools tailored specifically to your business, whether that's front-desk tracking, employee mobile apps, invoicing, or inventory, without locking you into bloated per-user subscriptions.\n\nYou can check out some of our working demos at https://hexdigitallabs.com.\n\nWould you be open to a quick 10-minute call or in-person demo with our team this week to see if something like this could save you and your crew some time?\n\nBest,\n[Scout Name]\nLead Scout | HEX Digital Labs\n[Scout Phone Number]\nhttps://hexdigitallabs.com"
  },
  {
    key: "followup", title: "Follow-up email (after a walk-in or call)",
    subjects: ["Great chatting today: HEX Digital Labs demo link"],
    body: "Hi [Owner Name],\n\nGreat speaking with you [today / earlier] about [Business Name]. As promised, here's the link to check out what we build: https://hexdigitallabs.com.\n\nWhenever you have 10 minutes this week, reply with a time that works and I'll set up a quick walkthrough with our team to show you how we could tailor this for your crew.\n\nBest,\n[Scout Name]\n[Scout Phone Number]"
  }
];

export const QUALIFYING = [
  { ask: "How are you tracking jobs, schedules, or invoices right now?", green: "Paper tickets, whiteboards, clipboards, or messy spreadsheets." },
  { ask: "Are you paying monthly per-user fees for software you barely use?", green: "Frustration with rising SaaS bills or bloated features they never touch." },
  { ask: "Does your crew need to check schedules or log work from their phones?", green: "Field or shop staff using Android phones or iPhones/iPads (via installable web app) alongside a Windows front desk." },
  { ask: "What happens when your internet drops during a busy shift?", green: "Downtime headaches. Great fit for our offline-first desktop and mobile tools." },
  { ask: "Who makes the call on tools and software for the shop?", green: "Owner or shop manager is local and accessible for a 10-minute walkthrough." }
];

export const RED_FLAGS = [
  { title: "Locked-in corporate franchise", text: "Head office mandates their POS/software and the local manager has zero authority to switch." },
  { title: "\"We just need a free website\"", text: "Looking for a cheap brochure site, social media management, or a consumer app rather than shop workflow software." },
  { title: "Zero budget / price-only haggling", text: "Demands an instant dirt-cheap price before even explaining their workflow or seeing a demo." },
  { title: "No real pain point", text: "Completely happy with their current setup and shows no interest in saving time or cutting monthly fees." },
  { title: "Hostile gatekeeper / dead end", text: "Refuses to share the owner's name, email, or best time to return. Stay polite, leave a link, and move on." },
  { title: "Public App Store mandate only", text: "Apple-only shops are still valid leads via our installable web-app workaround. Only walk away if they strictly insist on a public listing in the Apple App Store." }
];

export const INTAKE = [
  { field: "Business & industry", detail: "Business name, location, and type (e.g., auto repair, salon, grooming, dispatch)." },
  { field: "Decision-maker", detail: "Owner or manager's full name, role, and best days/times to reach them." },
  { field: "Direct contact info", detail: "Direct email address and/or cell number (avoid generic front-desk emails if possible)." },
  { field: "Current setup & pain", detail: "What they use today (paper, spreadsheets, specific app) and their #1 daily frustration." },
  { field: "Device mix", detail: "Whether they run Windows PCs, Android phones/tablets, or iPhones/iPads (installable web app)." },
  { field: "Lead temperature", detail: "Hot (wants demo now) · Warm (interested, follow up) · Cold (left link only)." },
  { field: "Next step & date", detail: "Booked 10-minute walkthrough time with our team, or the exact date to send the follow-up email." }
];

export const TIERS = [
  { id: 1, title: "Tier 1: Ready-to-demo industries (hit these first)", note: "Live or demo-ready builds that scouts can pitch and show immediately.", pitch: "demo" },
  { id: 2, title: "Tier 2: Fast-turnaround reskins and upcoming builds (high priority)", note: "Workflows that closely mirror Tier 1 demos or are already scoped for custom pitches. Pitch these as custom builds rather than promising a live demo today.", pitch: "custom" },
  { id: 3, title: "Tier 3: Trades and field crews", note: "", pitch: "custom" },
  { id: 4, title: "Tier 4: Brick-and-mortar and specialty shops", note: "", pitch: "custom" },
  { id: 5, title: "Tier 5: Local, seasonal and yard services", note: "", pitch: "custom" }
];

// tier, industry, what scouts look for, internal match, demo key (Tier 1 only)
export const INDUSTRIES = [
  { tier: 1, name: "Auto Repair & Tire Shops", pain: "Paper work orders, whiteboard bay schedules, techs walking back to the desk for job info.", match: "WrenchFlow", demo: "wrenchflow" },
  { tier: 1, name: "Hair Salons & Barbershops", pain: "Paper appointment books, messy commission/pay tracking, paying high monthly SaaS fees.", match: "SalonHub", demo: "salonhub" },
  { tier: 1, name: "Pet Grooming Studios", pain: "Index cards for pet notes/vaccines, manual restock tracking, missed appointment history.", match: "PawFlow Studio", demo: "pawflow" },

  { tier: 2, name: "Auto Detailing, Tint & Wrap Shops", pain: "Tracking multi-step packages, vehicle check-in photos, bay scheduling.", match: "GlossFlow" },
  { tier: 2, name: "Tattoo & Piercing Studios", pain: "Artist chair splits, client waivers/notes, deposit tracking, supply stock.", match: "InkHub" },
  { tier: 2, name: "Small Engine, ATV, Marine & Powersports Repair", pain: "Seasonal backlogs, waiting-on-parts status, customer pickup notifications.", match: "RevFlow" },
  { tier: 2, name: "Nail, Lash, Massage & Esthetics Studios", pain: "Multi-room booking, private staff pay/commission tracking, retail product sales.", match: "WellDesk" },
  { tier: 2, name: "Small Warehouses & Stockrooms", pain: "Clipboards for bin counts, lost inventory, spreadsheets that don't sync with the floor.", match: "BayScan WMS (custom pitch)" },
  { tier: 2, name: "Local Hauling, Tilt-Load & Dispatch Fleets", pain: "Drivers calling in job changes, lost paper invoices, waiting on customer signatures.", match: "Custom Dispatch & Invoicing (custom pitch)" },

  { tier: 3, name: "General Contractors, Electricians & Plumbers", pain: "Quotes written on notepads, forgetting to bill extras, tracking job status across crews.", match: "BidTrack" },
  { tier: 3, name: "Chimney Sweeps, Duct & Exterior Cleaning", pain: "Route scheduling, before/after service notes, annual repeat-customer reminders.", match: "SweepHub" },
  { tier: 3, name: "Towing, Roadside & Mobile Mechanics", pain: "Fast dispatch from phone to truck, on-site invoicing, mileage/hookup fee calculation.", match: "RoadDesk" },
  { tier: 3, name: "Septic, Well & Water Pump Services", pain: "Tank history per address, recurring pump-out schedules, offline field logging.", match: "PumpDesk" },
  { tier: 3, name: "Commercial Refrigeration & HVAC Techs", pain: "Equipment service logs, preventative maintenance schedules, parts used per site.", match: "TempFlow" },

  { tier: 4, name: "Electronics, Phone, Jewelry & Watch Repair", pain: "Intake tickets, repair stage tracking, customer pickup texts, parts inventory.", match: "BenchTrack" },
  { tier: 4, name: "Guitar, Amp & Music Instrument Repair", pain: "Custom setup specs per instrument, bench queue tracking, customer gear history.", match: "TuneBench" },
  { tier: 4, name: "Tailors, Alterations & Upholstery Shops", pain: "Paper pin-tags, pickup dates, custom measurement notes per client.", match: "StitchDesk" },
  { tier: 4, name: "Custom Bakeries & Catering Kitchens", pain: "Custom order specs, deposit tracking, prep-day schedules, ingredient restock lists.", match: "BakeBoard" },
  { tier: 4, name: "Screen Printing, Embroidery & Sign Shops", pain: "Proof approvals, garment/blank counts, production queue from art to press.", match: "PressDesk" },
  { tier: 4, name: "Farm Stands, Butchers & Local Food Producers", pain: "Custom cut orders, bulk/weight pricing, wholesale client tabs, stock counts.", match: "HarvestHub" },
  { tier: 4, name: "Event Venues, Studio & Room Rentals", pain: "Double-booked calendars, damage deposit tracking, add-on gear/setup checklists.", match: "SpaceBook" },
  { tier: 4, name: "Equipment, Trailer & Tool Rental Yards", pain: "Tracking what's out vs. returned, late fees, maintenance/inspection logs.", match: "YardRent" },
  { tier: 4, name: "Jobsite Material & Supply Yards", pain: "Yard inventory counts, contractor pickup tickets, load/delivery tracking.", match: "SitePad" },

  { tier: 5, name: "Snow Removal & Plowing Contractors", pain: "Storm-day route checklists, timestamped proof of service, seasonal vs. per-push billing.", match: "PlowPad" },
  { tier: 5, name: "Dumpster, Roll-Off Bin & Junk Removal", pain: "Knowing which bin is at which address, drop-off/swap/pickup scheduling, dump weight fees.", match: "BinTrack" },
  { tier: 5, name: "Boat, RV & Self-Storage Lots", pain: "Unit/lot availability maps, seasonal billing reminders, gate/key logs.", match: "BayLot" },
  { tier: 5, name: "Sawmills, Lumber Yards & Custom Metal Fab", pain: "Cut-list orders, board-foot/material calculations, custom job queues.", match: "CutSheet" }
];
export const OTHER_INDUSTRY = "Something else";

export const MISSION = "Keep every interaction low-pressure. Your goal is to spot a real workflow headache, share hexdigitallabs.com, and book a quick 10-minute walkthrough with our team.";
export const DEVICE_OPTIONS = ["Windows PC", "Android", "iPhone / iPad"];
