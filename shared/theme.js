/* Light / dark theme for every page of the toolbox.
   Load it in <head> (no flash): <script src="../shared/theme.js"></script>, and put
   <button type="button" class="theme-btn" data-theme-btn></button> next to the language switch.
   The choice is shared by all pages (localStorage "idleon-theme" = auto | light | dark) and follows
   instantly in other open pages and in the hub's frames (storage event). "auto" = the system setting.
   Pages style themselves with :root[data-theme="dark"] / :root:not([data-theme="light"]) in a
   prefers-color-scheme media query. */
(function () {
  var KEY = "idleon-theme", root = document.documentElement;
  var ICON = { auto: "◐", light: "☀", dark: "☾" };
  var TIP = {
    en: { auto: "Theme: like the system (click: light)", light: "Theme: light (click: dark)", dark: "Theme: dark (click: like the system)" },
    ru: { auto: "Тема: как в системе (нажмите: светлая)", light: "Тема: светлая (нажмите: тёмная)", dark: "Тема: тёмная (нажмите: как в системе)" }
  };
  function get() { try { var v = localStorage.getItem(KEY); return v === "light" || v === "dark" ? v : "auto"; } catch (e) { return "auto"; } }
  function paint() {
    var v = get(), lg = /^ru/i.test(root.lang || "") ? "ru" : "en";
    var bs = document.querySelectorAll("[data-theme-btn]");
    for (var i = 0; i < bs.length; i++) { bs[i].textContent = ICON[v]; bs[i].title = TIP[lg][v]; bs[i].setAttribute("aria-label", TIP[lg][v]); }
  }
  function apply() {
    var v = get();
    if (v === "auto") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", v);
    paint();
  }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} apply(); }
  function cycle() { var v = get(); set(v === "auto" ? "light" : v === "light" ? "dark" : "auto"); }
  window.IdleonTheme = { get: get, set: set, cycle: cycle, apply: apply };

  var css = ".theme-btn{background:transparent;border:1px solid var(--line,#8888);border-radius:6px;color:var(--muted,inherit);"
    + "padding:2px 9px;min-width:34px;font:600 15px/1.4 system-ui,sans-serif;cursor:pointer}.theme-btn:hover{color:var(--ink,inherit)}";
  var st = document.createElement("style"); st.textContent = css;
  (document.head || root).appendChild(st);

  apply();
  addEventListener("storage", function (e) { if (e.key === KEY) apply(); });
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-theme-btn]"); if (b) cycle(); });
  document.addEventListener("DOMContentLoaded", apply);
  new MutationObserver(paint).observe(root, { attributes: true, attributeFilter: ["lang"] });
})();
