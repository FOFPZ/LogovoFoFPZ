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

  function isLight() {
    return document.body.classList.contains("theme-light");
  }

  function applyTheme(light, persist) {
    document.body.classList.toggle("theme-light", light);
    if (persist) {
      try { localStorage.setItem(THEME_KEY, light ? "light" : "dark"); } catch (e) {}
    }
    if (elThemeVal) elThemeVal.textContent = light ? "Светлая" : "Тёмная";
    if (elThemeIco) elThemeIco.textContent = light ? "☀️" : "🌙";
    var bg = light ? "#f1f2f5" : "#0f1115";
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

  // тестовый вход в игру, пока она на тех. работах: ссылка с ?test=1
  if (/[?&]test=1/.test(location.search)) {
    var maint = document.querySelector(".row-maint");
    if (maint) {
      var open = document.createElement("button");
      open.className = "row";
      open.setAttribute("data-go", "game");
      open.innerHTML = maint.innerHTML;
      var lbl = open.querySelector(".maint-label");
      if (lbl) lbl.remove();
      maint.parentNode.replaceChild(open, maint);
    }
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
