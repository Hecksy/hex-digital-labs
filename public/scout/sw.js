// Keeps the app working with no signal. The build fills in the three double-underscore placeholders below.
const VERSION = "1.0.0";
const BUILD = "1";
const CACHE = "hex-scout-" + VERSION + "-" + BUILD;
const ASSETS = [
 "./",
 "./brand-config.js",
 "./icons/apple-touch-icon.png",
 "./icons/icon-192.png",
 "./icons/icon-512.png",
 "./icons/icon-maskable-512.png",
 "./index.html",
 "./js/api.js",
 "./js/logic.js",
 "./js/main.js",
 "./js/platform.js",
 "./js/playbook-data.js",
 "./js/session.js",
 "./js/store.js",
 "./js/sync.js",
 "./js/ui/dom.js",
 "./js/ui/leads.js",
 "./js/ui/login.js",
 "./js/ui/pay.js",
 "./js/ui/playbook.js",
 "./js/ui/profile.js",
 "./js/ui/today.js",
 "./js/util.js",
 "./manifest.webmanifest",
 "./styles/app.css"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("hex-scout-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;   // never touch the server calls
  if (req.mode === "navigate") {
    e.respondWith(caches.match("./index.html").then((hit) => hit || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  })));
});
