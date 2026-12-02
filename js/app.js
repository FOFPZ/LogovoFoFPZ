/* Логово FoFPZ · простое меню, темы, «Сбербанк симулятор» */
(function () {
  "use strict";

  var tg = window.Telegram && window.Telegram.WebApp;

  /* ════════ HAPTICS ════════ */
  function haptic(style) {
    if (!tg || !tg.HapticFeedback) return;
    try {
      if (style === "impact") tg.HapticFeedback.impactOccurred("light");
      else if (style === "success") tg.HapticFeedback.notificationOccurred("success");
      else if (style === "warning") tg.HapticFeedback.notificationOccurred("warning");
    } catch (e) {}
  }

  /* ════════ TELEGRAM ════════ */
  if (tg) {
    try {
      tg.ready();
      tg.expand();
      if (typeof tg.disableClosingConfirmation === "function") tg.disableClosingConfirmation();
      // чтобы прокрутка списков не сворачивала Mini App
      if (typeof tg.disableVerticalSwipes === "function") tg.disableVerticalSwipes();

      document.addEventListener("click", function (e) {
        var a = e.target.closest && e.target.closest("a[href]");
        if (!a) return;
        var href = a.getAttribute("href");
        if (!href || href.charAt(0) === "#") return;
        if (typeof tg.openLink === "function") {
          e.preventDefault();
          tg.openLink(href, { try_instant_view: false });
        }
      });
    } catch (err) {
      console.warn("Telegram WebApp:", err);
    }
  }

  /* ════════ ТЕМА ════════ */
  var THEME_KEY = "logovo_theme";
  var elThemeRow = document.getElementById("themeRow");
  var elThemeVal = document.getElementById("themeVal");
  var elThemeIco = document.getElementById("themeIco");

  var SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  var MOON = SVG + '<path d="M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.6 6.6 0 0 0 9.7 9.7z"/></svg>';
  var SUN = SVG + '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';

  function isLight() {
    return document.body.classList.contains("theme-light");
  }

  function applyTheme(light, persist) {
    document.body.classList.toggle("theme-light", light);
    if (persist) {
      try { localStorage.setItem(THEME_KEY, light ? "light" : "dark"); } catch (e) {}
    }
    if (elThemeVal) elThemeVal.textContent = light ? "Светлая" : "Тёмная";
    if (elThemeIco) elThemeIco.innerHTML = light ? SUN : MOON;
    var bg = light ? "#f2f2f7" : "#0e0f11";
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", bg);
    if (tg) {
      try {
        if (typeof tg.setHeaderColor === "function") tg.setHeaderColor(bg);
        if (typeof tg.setBackgroundColor === "function") tg.setBackgroundColor(bg);
      } catch (e) {}
    }
  }

  if (elThemeRow) {
    elThemeRow.addEventListener("click", function () {
      applyTheme(!isLight(), true);
      haptic("impact");
    });
  }
  applyTheme(isLight(), false);

  /* ════════ ЭКРАНЫ ════════ */
  var views = document.querySelectorAll(".view");
  var backBtn = tg && tg.BackButton;

  function showView(id) {
    var target = document.getElementById("view-" + id);
    if (!target) return;
    views.forEach(function (v) { v.classList.remove("is-active"); });
    target.classList.add("is-active");
    document.body.classList.add("in-view");
    window.scrollTo(0, 0);
    if (backBtn) try { backBtn.show(); } catch (e) {}
    haptic("impact");
  }

  function goHome() {
    views.forEach(function (v) { v.classList.remove("is-active"); });
    document.body.classList.remove("in-view");
    window.scrollTo(0, 0);
    if (backBtn) try { backBtn.hide(); } catch (e) {}
    haptic("impact");
  }

  function gameOpen() {
    var g = document.getElementById("view-game");
    return !!(g && g.classList.contains("is-active"));
  }

  document.querySelectorAll("[data-go]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      showView(btn.getAttribute("data-go"));
    });
  });
  document.querySelectorAll("[data-back]").forEach(function (btn) {
    btn.addEventListener("click", goHome);
  });
  if (backBtn) try { backBtn.onClick(goHome); } catch (e) {}

})();
