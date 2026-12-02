/* ранний выбор темы — без мигания */
(function () {
  try {
    var t = localStorage.getItem("logovo_theme");
    if (!t && window.Telegram && Telegram.WebApp && Telegram.WebApp.colorScheme) t = Telegram.WebApp.colorScheme;
    var cls = { light: ["theme-light"], red: ["theme-red"], yellow: ["theme-light", "theme-yellow"] }[t] || [];
    cls.forEach(function (c) { document.body.classList.add(c); });
  } catch (e) {}
})();
