/* Логово FoFPZ · dark liquid glass — навигация + Telegram */
(function () {
  "use strict";

  /* ── Навигация по категориям ─────────────────── */
  var views = document.querySelectorAll(".view");

  function show(id) {
    var target = document.getElementById("view-" + id);
    if (!target) return;
    views.forEach(function (v) { v.classList.remove("is-active"); });
    // перезапуск анимации появления
    void target.offsetWidth;
    target.classList.add("is-active");
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
    // лёгкая тактильная отдача в Telegram
    if (tg && typeof tg.HapticFeedback === "object" && tg.HapticFeedback.impactOccurred) {
      try { tg.HapticFeedback.impactOccurred("light"); } catch (e) {}
    }
  }

  document.querySelectorAll("[data-go]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      show(btn.getAttribute("data-go"));
    });
  });
  document.querySelectorAll("[data-back]").forEach(function (btn) {
    btn.addEventListener("click", function () { show("main"); });
  });

  /* ── Telegram Mini App ────────────────────────── */
  var tg = window.Telegram && window.Telegram.WebApp;

  if (tg) {
    try {
      tg.ready();
      tg.expand();
      if (typeof tg.setHeaderColor === "function") tg.setHeaderColor("#05070d");
      if (typeof tg.setBackgroundColor === "function") tg.setBackgroundColor("#05070d");
      if (typeof tg.disableClosingConfirmation === "function") tg.disableClosingConfirmation();

      // внешние ссылки — через штатный браузер Telegram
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

  /* кнопка «назад» на Android / жест Telegram */
  if (tg && typeof tg.onEvent === "function") {
    tg.onEvent("viewportChanged", function () {
      // держим раскрытое состояние
      if (typeof tg.expand === "function") tg.expand();
    });
  }
})();
