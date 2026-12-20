import { esc } from "../util.js";
import { call } from "../api.js";
import { deviceLabel } from "../platform.js";
import { hexLogo, icon } from "./dom.js";

// Draws the sign-in screen into root. onSignedIn(session) runs after a good sign-in.
export function renderLogin(root, onSignedIn, note) {
  let mode = "login";
  const draw = (err) => {
    root.innerHTML = '<div class="login"><div class="login-card">' +
      '<div class="login-brand">' + hexLogo(44) + '<div><h1>HEX Scout Hub</h1><p>Lead scouts only</p></div></div>' +
      (note ? '<div class="notice">' + esc(note) + "</div>" : "") +
      '<div class="seg" role="tablist"><button type="button" role="tab" data-mode="login" class="' + (mode === "login" ? "on" : "") + '">Sign in</button><button type="button" role="tab" data-mode="invite" class="' + (mode === "invite" ? "on" : "") + '">I have an invite code</button></div>' +
      (mode === "login" ?
        '<form id="lf" novalidate><label>Email<input name="email" type="email" autocomplete="username" inputmode="email" autocapitalize="off" required></label>' +
        '<label>Password<input name="password" type="password" autocomplete="current-password" required></label>' :
        '<form id="lf" novalidate><p class="hint">Austin sent you a code that looks like <b>ABCD-EFGH-JKLM</b>. Enter it and pick your own password.</p>' +
        '<label>Invite code<input name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" required></label>' +
        '<label>Your name<input name="name" autocomplete="name"></label>' +
        '<label>Your phone (goes in your emails)<input name="phone" type="tel" autocomplete="tel"></label>' +
        '<label>Choose a password<input name="password" type="password" autocomplete="new-password" required><span class="hint">At least 10 characters. A few random words works well.</span></label>') +
      '<div class="err" id="lerr" role="alert">' + esc(err || "") + "</div>" +
      '<button class="btn primary wide" id="lgo" type="submit">' + (mode === "login" ? "Sign in" : "Create my account") + "</button></form>" +
      '<p class="fine">' + icon("lock", "sm") + " Your leads are private to you. Only HEX can see them.</p></div></div>";
    root.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => { mode = b.dataset.mode; draw(""); }));
    const form = root.querySelector("#lf");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = new FormData(form);
      const btn = root.querySelector("#lgo");
      const errBox = root.querySelector("#lerr");
      const val = (k) => String(f.get(k) || "").trim();
      if (mode === "login" && (!val("email") || !f.get("password"))) { errBox.textContent = "Enter your email and password."; return; }
      if (mode === "invite" && (!val("code") || !f.get("password"))) { errBox.textContent = "Enter your invite code and choose a password."; return; }
      btn.disabled = true; btn.textContent = "One moment...";
      try {
        const r = mode === "login"
          ? await call("login", { body: { email: val("email"), password: String(f.get("password")), device: deviceLabel() } })
          : await call("redeem", { body: { code: val("code"), password: String(f.get("password")), name: val("name"), phone: val("phone"), device: deviceLabel() } });
        onSignedIn({ token: r.token, user: r.user });
      } catch (ex) {
        draw(ex.message);
        const again = root.querySelector("input"); if (again) again.focus();
      }
    });
  };
  draw("");
}
