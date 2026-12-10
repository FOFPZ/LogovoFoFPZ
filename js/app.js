/* Логово FoFPZ · рабочий стол, экран блокировки, мрачная тёмная тема, тексты из config.json */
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
      else if (style === "select") tg.HapticFeedback.selectionChanged();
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
      // внутри Telegram «Назад» — родная кнопка в шапке, свою прячем
      if (tg.platform && tg.platform !== "unknown" && tg.BackButton &&
          (typeof tg.isVersionAtLeast !== "function" || tg.isVersionAtLeast("6.1"))) {
        document.body.classList.add("tg-native");
      }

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

  /* ════════ ОДНА МРАЧНАЯ ТЕМА ════════ */
  var DARK = "#08080a";
  // старый выбор темы больше не нужен
  try { localStorage.removeItem("logovo_theme"); } catch (e) {}
  function syncChrome() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", DARK);
    if (!tg) return;
    try {
      if (typeof tg.setHeaderColor === "function") tg.setHeaderColor(DARK);
      if (typeof tg.setBackgroundColor === "function") tg.setBackgroundColor(DARK);
      if (typeof tg.setBottomBarColor === "function") tg.setBottomBarColor(DARK);
    } catch (e) {}
  }
  syncChrome();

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
      if (done || (e.target.closest && e.target.closest(".lk-btn, .lk-tg"))) return;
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

    /* ── вход через Telegram ── */
    var BOT_LINK = "https://t.me/lOGOvoFoFPZ_Bot";
    var $ = function (id) { return document.getElementById(id); };
    var u = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
    var go = $("lkGo");
    if (u && u.id) {
      var name = [u.first_name, u.last_name].filter(Boolean).join(" ") || "Без имени";
      $("lkName").textContent = name;
      $("lkUser").textContent = (u.username ? "@" + u.username + " · " : "") + "проверяю вход…";
      $("lkGoTxt").textContent = "Войти как " + (u.first_name || name);
      $("lkIni").textContent = ((u.first_name || "").charAt(0) + (u.last_name || "").charAt(0)).toUpperCase() || "?";
      var ph = $("lkPhoto");
      if (u.photo_url && /^https:\/\//.test(u.photo_url)) {
        ph.onload = function () { ph.hidden = false; };
        ph.onerror = function () { ph.hidden = true; };
        ph.src = u.photo_url;
      }
      var hello = $("wHello");
      if (hello) hello.textContent = "Привет, " + (u.first_name || name) + " 🖤";
      lock.setAttribute("aria-label", "Войти как " + name);
    } else {
      $("lkIni").textContent = "?";
      document.getElementById("lkLogin").classList.add("guest");
    }
    function onAuth(v) {
      if (!u || !u.id) return;
      var tail = v && Number(v.id) === Number(u.id) ? "✓ подтверждено Telegram" : "Telegram";
      $("lkUser").textContent = (u.username ? "@" + u.username + " · " : "") + tail;
      $("lkLogin").classList.toggle("ok", !!(v && Number(v.id) === Number(u.id)));
    }
    if ("LogovoVerified" in window) onAuth(window.LogovoVerified);
    window.addEventListener("logovo:auth", function (e) { onAuth(e.detail); });

    go.addEventListener("click", function () {
      if (done) return;
      if (!u || !u.id) {                         // открыто не в Telegram — ведём в бота
        haptic("impact");
        window.open(BOT_LINK, "_blank", "noopener");
        return;
      }
      go.classList.add("is-busy");
      haptic("impact");
      setTimeout(function () { go.classList.add("is-done"); }, 260);
      setTimeout(unlock, 560);
    });
  })();

  /* ════════ «СЛОМАННЫЙ» ТЕКСТ В «О СЕБЕ» ════════ */
  var setAboutText = (function () {
    var el = document.getElementById("aboutGlitch");
    if (!el) return function () {};
    var SYMS = ["!", "?", "#", "@"];
    var HOLD = 900;                        // сколько держится знак (0.9 с), потом буква возвращается
    var cells = [];

    function render(text) {
      el.setAttribute("aria-label", text);
      el.textContent = "";
      var vis = document.createElement("span");
      vis.setAttribute("aria-hidden", "true");
      cells = [];
      for (var i = 0; i < text.length; i++) {
        var ch = text.charAt(i);
        var sp = document.createElement("span");
        sp.textContent = ch;
        vis.appendChild(sp);
        if (/[A-Za-zА-Яа-яЁё]/.test(ch)) cells.push({ el: sp, ch: ch, busy: false });
      }
      el.appendChild(vis);
    }
    render(el.textContent);

    function breakOne() {
      var free = cells.filter(function (c) { return !c.busy; });
      if (!free.length) return;
      var c = free[Math.floor(Math.random() * free.length)];
      c.busy = true;
      c.el.textContent = SYMS[Math.floor(Math.random() * SYMS.length)];
      c.el.className = "gl";
      setTimeout(function () {
        c.el.textContent = c.ch;
        c.el.className = "";
        c.busy = false;
      }, HOLD);
    }
    function loop() {
      var v = document.getElementById("view-about");
      if (v && v.classList.contains("is-active") && !document.hidden) {
        breakOne();
        if (Math.random() < 0.35) breakOne();   // иногда ломается сразу 2
      }
      setTimeout(loop, 350 + Math.random() * 650);
    }
    loop();
    return render;
  })();

  /* ════════ ТЕКСТЫ ИЗ config.json (меняются в админке) ════════ */
  var LIMITS = { about: 1500, channel: 600, lockTitle: 40, lockText: 200 };
  var DEFAULTS = {
    about: (document.getElementById("aboutGlitch") || {}).getAttribute ? document.getElementById("aboutGlitch").getAttribute("aria-label") : "",
    channel: (document.getElementById("channelText") || {}).textContent || "",
    lockTitle: (document.getElementById("lkNoteTitle") || {}).textContent || "",
    lockText: (document.getElementById("lkNoteText") || {}).textContent || ""
  };
  var cfgNow = {};
  function clean(cfg) {
    var out = {};
    Object.keys(LIMITS).forEach(function (k) {
      var v = cfg && typeof cfg[k] === "string" ? cfg[k].trim() : "";
      out[k] = (v || DEFAULTS[k]).slice(0, LIMITS[k]);
    });
    return out;
  }
  function applyConfig(cfg) {
    var c = clean(cfg);
    var set = function (id, t) { var e = document.getElementById(id); if (e && e.textContent !== t) e.textContent = t; };
    if (c.about !== cfgNow.about) setAboutText(c.about);
    set("channelText", c.channel);
    set("lkNoteTitle", c.lockTitle);
    set("lkNoteText", c.lockText);
    cfgNow = c;
    return c;
  }
  // текст только через textContent — никакого HTML из конфига
  fetch("config.json?t=" + Date.now(), { cache: "no-store" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (cfg) { if (cfg) applyConfig(cfg); })
    .catch(function () {});
  window.Logovo = {
    applyConfig: applyConfig,
    current: function () { return clean(cfgNow.about ? cfgNow : {}); },
    defaults: function () { return clean({}); },
    limits: LIMITS,
    haptic: haptic
  };

  /* ════════ ЭКРАНЫ ════════ */
  var views = document.querySelectorAll(".view");
  var backBtn = tg && tg.BackButton;

  function allowed(id) {
    if (!document.getElementById("view-" + id)) return false;
    // админка — только для владельца: пока ярлык скрыт, не открываем
    if (id === "admin" && document.getElementById("adminRow").hidden) return false;
    return true;
  }

  function showView(id, quiet) {
    if (!allowed(id)) return;
    var target = document.getElementById("view-" + id);
    views.forEach(function (v) { v.classList.remove("is-active"); });
    target.classList.add("is-active");
    document.body.classList.add("in-view");
    window.scrollTo(0, 0);
    if (backBtn) try { backBtn.show(); } catch (e) {}
    syncChrome();
    if (!quiet) haptic("impact");
  }

  function hideViews() {
    views.forEach(function (v) { v.classList.remove("is-active"); });
    document.body.classList.remove("in-view");
    window.scrollTo(0, 0);
    if (backBtn) try { backBtn.hide(); } catch (e) {}
    syncChrome();
  }

  /* ════════ ОТКРЫТИЕ «КАК НАСТОЯЩЕЕ ПРИЛОЖЕНИЕ» ════════ */
  var EASE_MS = 420;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var busy = false, lastIcon = null;

  function rectOf(el) {
    var r = el.getBoundingClientRect();
    return { l: r.left, t: r.top, w: r.width, h: r.height };
  }
  function place(layer, r, rad) {
    layer.style.left = r.l + "px";
    layer.style.top = r.t + "px";
    layer.style.width = r.w + "px";
    layer.style.height = r.h + "px";
    layer.style.borderRadius = rad;
  }
  function full() {
    var de = document.documentElement;
    return { l: 0, t: 0, w: de.clientWidth || window.innerWidth, h: window.innerHeight };
  }
  function makeLayer(ic) {
    var layer = document.createElement("div");
    layer.className = "zoom";
    var face = document.createElement("div");
    face.className = "zoom-face " + ic.className.replace(/\bsc-ic\b/, "");
    face.innerHTML = ic.innerHTML;
    layer.appendChild(face);
    document.body.appendChild(layer);
    return layer;
  }

  function openApp(btn, id) {
    if (busy || !allowed(id)) return;
    var ic = btn.querySelector(".sc-ic");
    lastIcon = ic;
    if (reduce || !ic) { showView(id); return; }
    busy = true;
    haptic("impact");
    var layer = makeLayer(ic);
    place(layer, rectOf(ic), "17px");
    void layer.offsetWidth;                       // зафиксировать старт
    document.body.classList.add("zooming", "zoom-out-home");
    layer.classList.add("grow", "opening");
    place(layer, full(), "0px");
    setTimeout(function () {
      showView(id, true);
      layer.classList.add("fade");                // иконка растворяется в приложении
      setTimeout(function () {
        layer.remove();
        document.body.classList.remove("zooming", "zoom-out-home");
        busy = false;
      }, 200);
    }, EASE_MS);
  }

  function goHome() {
    if (busy) return;
    var ic = lastIcon;
    var anyOpen = document.querySelector(".view.is-active");
    if (reduce || !ic || !anyOpen) { hideViews(); haptic("impact"); return; }
    busy = true;
    haptic("impact");
    var layer = makeLayer(ic);
    place(layer, full(), "0px");
    layer.classList.add("closing");
    document.body.classList.add("zooming", "zoom-out-home");
    hideViews();                                  // под слоем — уже рабочий стол
    var target = rectOf(ic);
    void layer.offsetWidth;
    layer.classList.add("grow");
    place(layer, target, "17px");                 // сжимаем в иконку, она проявляется
    requestAnimationFrame(function () { document.body.classList.remove("zoom-out-home"); });
    setTimeout(function () {
      layer.remove();
      document.body.classList.remove("zooming");
      busy = false;
    }, EASE_MS + 30);
  }

  document.querySelectorAll("[data-go]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var id = btn.getAttribute("data-go");
      if (btn.classList.contains("sc")) openApp(btn, id);
      else showView(id);
    });
  });
  document.querySelectorAll("[data-back]").forEach(function (btn) {
    btn.addEventListener("click", goHome);
  });
  if (backBtn) try { backBtn.onClick(goHome); } catch (e) {}

})();
