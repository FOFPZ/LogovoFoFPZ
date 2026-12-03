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

  var THEMES = {
    dark:   { name: "Тёмная",  cls: [],                              bg: "#0e0f11", ico: MOON, ri: "ri-gray" },
    light:  { name: "Светлая", cls: ["theme-light"],                 bg: "#f2f2f7", ico: SUN,  ri: "ri-blue" },
    red:    { name: "Красная", cls: ["theme-red"],                   bg: "#170a0b", ico: MOON, ri: "ri-red" },
    yellow: { name: "Жёлтая",  cls: ["theme-light", "theme-yellow"], bg: "#fff5cc", ico: SUN,  ri: "ri-gold" }
  };
  var ALL_CLS = ["theme-light", "theme-red", "theme-yellow"];

  function current() {
    var b = document.body.classList;
    if (b.contains("theme-yellow")) return "yellow";
    if (b.contains("theme-red")) return "red";
    if (b.contains("theme-light")) return "light";
    return "dark";
  }

  function applyTheme(name, persist) {
    var t = THEMES[name] || THEMES.dark;
    ALL_CLS.forEach(function (c) { document.body.classList.toggle(c, t.cls.indexOf(c) >= 0); });
    if (persist) {
      try { localStorage.setItem(THEME_KEY, name); } catch (e) {}
    }
    if (elThemeVal) elThemeVal.textContent = t.name;
    if (elThemeIco) { elThemeIco.innerHTML = t.ico; elThemeIco.className = "sc-ic " + t.ri; }
    document.querySelectorAll("[data-theme]").forEach(function (r) {
      r.classList.toggle("is-on", r.getAttribute("data-theme") === name);
    });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", t.bg);
    if (tg) {
      try {
        if (typeof tg.setHeaderColor === "function") tg.setHeaderColor(t.bg);
        if (typeof tg.setBackgroundColor === "function") tg.setBackgroundColor(t.bg);
      } catch (e) {}
    }
  }

  /* окно выбора темы */
  var elSheet = document.getElementById("themeSheet");
  function openThemes() { if (elSheet) { elSheet.hidden = false; haptic("impact"); } }
  function closeThemes() { if (elSheet) elSheet.hidden = true; }
  if (elThemeRow) elThemeRow.addEventListener("click", openThemes);
  if (elSheet) {
    elSheet.addEventListener("click", function (e) {
      var r = e.target.closest && e.target.closest("[data-theme]");
      if (r) { applyTheme(r.getAttribute("data-theme"), true); haptic("impact"); return; }
      if (e.target === elSheet || (e.target.closest && e.target.closest("[data-tclose]"))) closeThemes();
    });
  }
  applyTheme(current(), false);

  /* ════════ ЧАСЫ (МСК) ════════ */
  var elSb = document.getElementById("sbTime");
  var elWt = document.getElementById("wTime");
  var elWd = document.getElementById("wDate");
  var elLt = document.getElementById("lkTime");
  var elLd = document.getElementById("lkDate");
  var fT, fD;
  try {
    fT = new Intl.DateTimeFormat("ru-RU", { timeZone: "Europe/Moscow", hour: "2-digit", minute: "2-digit" });
    fD = new Intl.DateTimeFormat("ru-RU", { timeZone: "Europe/Moscow", weekday: "long", day: "numeric", month: "long" });
  } catch (e) {}
  function tick() {
    var d = new Date();
    var t = fT ? fT.format(d) : d.toTimeString().slice(0, 5);
    if (elSb && elSb.textContent !== t) elSb.textContent = t;
    if (elWt && elWt.textContent !== t) elWt.textContent = t;
    if (elLt && elLt.textContent !== t) elLt.textContent = t;
    if (elWd && fD) { var ds = fD.format(d); ds = ds.charAt(0).toUpperCase() + ds.slice(1); if (elLd && elLd.textContent !== ds) elLd.textContent = ds; if (elWd.textContent !== ds) elWd.textContent = ds; }
  }
  tick();
  setInterval(tick, 5000);

  /* ════════ ЭКРАН БЛОКИРОВКИ ════════ */
  (function () {
    var lock = document.getElementById("lock");
    var inner = document.getElementById("lkIn");
    if (!lock) { document.body.classList.remove("locked"); return; }
    var startY = null, dy = 0, t0 = 0, done = false;
    var H = function () { return window.innerHeight || 700; };

    function setY(y) {
      lock.style.transform = y ? "translate3d(0," + y + "px,0)" : "";
      var k = Math.min(1, -y / (H() * 0.5));
      inner.style.opacity = y ? String(1 - k * 0.7) : "";
      document.body.style.setProperty("--lk", k.toFixed(3));
    }
    function unlock() {
      if (done) return;
      done = true;
      lock.classList.remove("drag");
      lock.classList.add("open");
      document.body.classList.remove("locked");
      document.body.style.removeProperty("--lk");
      haptic("success");
      setTimeout(function () { lock.hidden = true; lock.setAttribute("aria-hidden", "true"); }, 480);
    }
    function nudge() {
      lock.classList.remove("nudge");
      void lock.offsetWidth;
      lock.classList.add("nudge");
      haptic("impact");
    }

    lock.addEventListener("pointerdown", function (e) {
      if (done || (e.target.closest && e.target.closest(".lk-btn"))) return;
      startY = e.clientY; t0 = Date.now(); dy = 0;
      lock.classList.add("drag");
      try { lock.setPointerCapture(e.pointerId); } catch (err) {}
    });
    lock.addEventListener("pointermove", function (e) {
      if (startY === null) return;
      dy = Math.min(0, e.clientY - startY);
      if (dy > -1) dy = 0;
      setY(dy < 0 ? dy : 0);
    });
    function end() {
      if (startY === null) return;
      startY = null;
      var dt = Math.max(1, Date.now() - t0);
      var v = -dy / dt;                       // px/мс
      if (-dy > H() * 0.22 || (v > 0.55 && -dy > 40)) unlock();
      else {
        lock.classList.remove("drag");
        setY(0);
        if (-dy < 6) nudge();                 // просто тапнули — подскажем
      }
    }
    lock.addEventListener("pointerup", end);
    lock.addEventListener("pointercancel", end);
    lock.addEventListener("wheel", function (e) { if (Math.abs(e.deltaY) > 20) unlock(); }, { passive: true });
    lock.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowUp") { e.preventDefault(); unlock(); }
    });

    /* фонарик и камера — для прикола */
    lock.querySelectorAll("[data-lkbtn]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.getAttribute("data-lkbtn") === "torch") {
          b.classList.toggle("on");
          lock.classList.toggle("torch", b.classList.contains("on"));
        } else {
          lock.classList.remove("flash"); void lock.offsetWidth; lock.classList.add("flash");
        }
        haptic("impact");
      });
    });
    try { lock.focus({ preventScroll: true }); } catch (e) {}
  })();

  /* ════════ ЭКРАНЫ ════════ */
  var views = document.querySelectorAll(".view");
  var backBtn = tg && tg.BackButton;

  function showView(id) {
    var target = document.getElementById("view-" + id);
    if (!target) return;
    // игры (и админка) — только для админа: пока блок скрыт, не открываем
    var gb = document.getElementById("gamesBlock");
    if ((id === "game" || id === "million") && gb && gb.hidden) return;
    if (id === "admin" && document.getElementById("adminRow").hidden) return;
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
