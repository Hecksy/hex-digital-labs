// One adapter for the three targets: Windows (Tauri), Android (Capacitor) and the web app (iPhone and browsers).
export function getPlatform() {
  if (window.__TAURI_INTERNALS__ || window.__TAURI__) return "windows";
  if (window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform()) return "android";
  return "web";
}
export const platformName = () => ({ windows: "Windows app", android: "Android app", web: "Web app" })[getPlatform()];
export const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const isStandalone = () => (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;

// Opens a link outside the app (maps, demo pages, phone, mail, text).
export async function openUrl(url) {
  if (!/^(https?:|mailto:|tel:|sms:)/i.test(url)) return false;
  if (getPlatform() === "windows") {
    try {
      const op = window.__TAURI__ && window.__TAURI__.opener;
      if (op && op.openUrl) { await op.openUrl(url); return true; }
    } catch (e) { /* fall through */ }
  }
  if (/^https?:/i.test(url)) { const w = window.open(url, "_blank", "noopener"); if (!w) location.href = url; }
  else location.href = url;
  return true;
}

export async function copyText(text) {
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; } } catch (e) { /* use the old way */ }
  const ta = document.createElement("textarea");
  ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
  ta.remove();
  return ok;
}
export function deviceLabel() { return (platformName() + " · " + (navigator.userAgent.match(/(Windows|Android|iPhone|iPad|Mac OS X|Linux)/) || ["Device"])[0]).slice(0, 60); }
