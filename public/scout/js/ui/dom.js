import { esc } from "../util.js";
import { openUrl, copyText } from "../platform.js";

export const actions = {};
export const act = (name, fn) => { actions[name] = fn; };

export function mountActions(root) {
  root.addEventListener("click", (e) => {
    const ext = e.target.closest("a[data-ext]");
    if (ext) { e.preventDefault(); openUrl(ext.getAttribute("href")); return; }
    const el = e.target.closest("[data-act]");
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.act];
    if (fn) { if (el.tagName === "A") e.preventDefault(); fn(el, e); }
  });
}

const I = {
  today: '<path d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z"/>',
  leads: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  book: '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h11"/>',
  pay: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9a2.5 2 0 00-2.5-1.5c-1.5 0-2.5.8-2.5 1.9 0 2.6 5 1.2 5 3.8 0 1.200-1.200 2-2.700 2-1.300 0-2.300-.6-2.600-1.600M12 6v1.500M12 16.500V18"/>',
  me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.500-6 8-6s8 2 8 6"/>',
  phone: '<path d="M6 3h3l2 5-2.500 1.500a11 11 0 006 6L16 13l5 2v3a3 3 0 01-3 3A15 15 0 013 6a3 3 0 013-3z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  sms: '<path d="M4 5h16v11H9l-5 4z"/>',
  map: '<path d="M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.500"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.500-4.500"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  edit: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
  cloud: '<path d="M7 18a4.500 4.500 0 01-.500-9A6 6 0 0118 10a4 4 0 010 8z"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  flag: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  link: '<path d="M10 14a4 4 0 005.500 0l3-3a4 4 0 00-5.500-5.500L12 7M14 10a4 4 0 00-5.500 0l-3 3A4 4 0 0011 18.500L12 17.500"/>'
};
export const icon = (n, cls) => '<svg class="ic ' + (cls || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (I[n] || "") + "</svg>";
export const hexLogo = (size) => '<svg class="hexlogo" width="' + (size || 28) + '" height="' + (size || 28) + '" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2l12 7v14l-12 7L4 23V9z" fill="none" stroke="#22d3ee" stroke-width="2.200" stroke-linejoin="round"/><path d="M12 12v8M20 12v8M12 16h8" stroke="#e6edf5" stroke-width="2.200" stroke-linecap="round"/></svg>';

let toastTimer = null;
export function toast(msg, kind) {
  let t = document.getElementById("toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite"); document.body.appendChild(t); }
  t.className = "toast show " + (kind || "");
  t.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = "toast"; }, 3200);
}
export async function copy(text, okMsg) { const ok = await copyText(text); toast(ok ? okMsg || "Copied" : "Could not copy. Select the text and copy it by hand.", ok ? "" : "bad"); return ok; }

// A modal sheet. Returns { close, el }. body is HTML; onMount(el, close) wires it up.
export function sheet(title, body, onMount) {
  const prevFocus = document.activeElement;
  const ov = document.createElement("div");
  ov.className = "overlay";
  ov.innerHTML = '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><div class="sheet-h"><h2>' + esc(title) + '</h2><button class="icon-btn" data-sheet-close aria-label="Close">' + icon("x") + '</button></div><div class="sheet-b">' + body + "</div></div>";
  document.body.appendChild(ov);
  const close = () => { document.removeEventListener("keydown", onKey); ov.remove(); if (prevFocus && prevFocus.focus) try { prevFocus.focus(); } catch (e) { /* gone */ } };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  ov.addEventListener("click", (e) => { if (e.target === ov || e.target.closest("[data-sheet-close]")) close(); });
  const first = ov.querySelector("input,textarea,select,button.primary");
  if (first) first.focus();
  if (onMount) onMount(ov, close);
  return { close, el: ov };
}

export function confirmDialog(title, text, okLabel, danger) {
  return new Promise((resolve) => {
    const s = sheet(title, '<p class="sheet-p">' + esc(text) + '</p><div class="row end"><button class="btn" data-no>Cancel</button><button class="btn ' + (danger ? "danger" : "primary") + '" data-yes>' + esc(okLabel || "OK") + "</button></div>", (el, close) => {
      el.querySelector("[data-no]").addEventListener("click", () => { close(); resolve(false); });
      el.querySelector("[data-yes]").addEventListener("click", () => { close(); resolve(true); });
    });
    s.el.addEventListener("click", (e) => { if (e.target === s.el || e.target.closest("[data-sheet-close]")) resolve(false); });
  });
}
