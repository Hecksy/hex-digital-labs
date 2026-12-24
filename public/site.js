// Every page: the menu, the light and dark switch, and marking the part of the page you're reading.
(function () {
  "use strict";
  var root = document.documentElement;
  var btn = document.getElementById("nav-toggle"), nav = document.getElementById("primary-nav");
  function close() { nav.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); }
  if (btn && nav) {
    btn.addEventListener("click", function () { btn.setAttribute("aria-expanded", nav.classList.toggle("open") ? "true" : "false"); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) close(); });
    document.addEventListener("click", function (e) { if (nav.classList.contains("open") && !e.target.closest(".bar")) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("open")) { close(); btn.focus(); } });
  }

  var flip = document.getElementById("theme-btn"), meta = document.querySelector('meta[name="theme-color"]');
  function paint() {
    var light = root.getAttribute("data-theme") === "light";
    if (flip) flip.textContent = light ? "Dark mode" : "Light mode";
    if (meta) meta.setAttribute("content", light ? "#f6f8fc" : "#0a1322");
  }
  if (flip) flip.addEventListener("click", function () {
    var next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("hex_theme", next); } catch (e) {}
    paint();
    document.dispatchEvent(new Event("hextheme"));
  });
  paint();

  var links = Array.prototype.slice.call(document.querySelectorAll('.navs .navl[data-spy]'));
  if (links.length && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (seen) {
      seen.forEach(function (s) {
        if (!s.isIntersecting) return;
        links.forEach(function (l) {
          var on = l.getAttribute("data-spy") === s.target.id;
          l.classList.toggle("on", on);
          if (on) l.setAttribute("aria-current", "true"); else l.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-35% 0px -60% 0px" });
    document.querySelectorAll("main > section").forEach(function (s) { io.observe(s); });
  }
})();
