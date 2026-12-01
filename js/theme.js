/* ранний выбор темы — без мигания */
(function () {
  try {
      var _t = localStorage.getItem("logovo_theme");
      if (!_t && window.Telegram && Telegram.WebApp && Telegram.WebApp.colorScheme) {
        _t = Telegram.WebApp.colorScheme;
      }
      if (_t === "light") document.body.classList.add("theme-light");
    } catch (e) {}
})();
