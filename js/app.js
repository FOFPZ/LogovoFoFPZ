/* Логово FoFPZ · Mini App — Telegram integration */
(function () {
  "use strict";

  var tg = window.Telegram && window.Telegram.WebApp;

  if (tg) {
    try {
      // вписываемся в тему Telegram
      tg.ready();
      tg.expand();

      if (tg.themeParams) {
        var p = tg.themeParams;
        // если Telegram в светлой теме — чуть подкручиваем фон под десигн
        if (p.bg_color) {
          document.documentElement.style.setProperty("--tg-bg", p.bg_color);
        }
      }

      // цвет шапки/фона, чтобы не было белой полосы
      if (typeof tg.setHeaderColor === "function") tg.setHeaderColor("#0b0f17");
      if (typeof tg.setBackgroundColor === "function") tg.setBackgroundColor("#0b0f17");

      // подтверждение при закрытии не нужно — приложение информационное
      if (typeof tg.disableClosingConfirmation === "function") {
        tg.disableClosingConfirmation();
      }

      // клики по ссылкам не должны рвать Mini App —
      // внешние ссылки открываем через openLink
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
      // вне Telegram или старая версия API — просто работаем как сайт
      console.warn("Telegram WebApp init:", err);
    }
  }

  // мягкое появление уже есть на CSS; добавляем риппл на карточки для тактильности
  document.querySelectorAll(".card, .link-row, .btn").forEach(function (el) {
    el.addEventListener("pointerdown", function () {
      el.style.willChange = "transform";
    });
    el.addEventListener("pointerup", function () {
      setTimeout(function () { el.style.willChange = ""; }, 300);
    });
  });
})();
