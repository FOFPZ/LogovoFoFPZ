/* Логово FoFPZ · dark liquid glass — слайды, навигация, «Сбербанк симулятор» */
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
      if (typeof tg.setHeaderColor === "function") tg.setHeaderColor("#05070d");
      if (typeof tg.setBackgroundColor === "function") tg.setBackgroundColor("#05070d");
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

  /* ════════ ТЕМЫ ════════ */
  var THEME_KEY = "logovo_theme";
  var elFab = document.getElementById("themeFab");

  function isLight() {
    return document.body.classList.contains("theme-light");
  }

  function applyTheme(light, persist) {
    document.body.classList.toggle("theme-light", light);
    if (persist !== false) {
      try { localStorage.setItem(THEME_KEY, light ? "light" : "dark"); } catch (e) {}
    }
    if (elFab) elFab.textContent = light ? "🌙" : "☀️";
    if (tg) {
      var bg = light ? "#eef2f8" : "#05070d";
      try {
        if (typeof tg.setHeaderColor === "function") tg.setHeaderColor(bg);
        if (typeof tg.setBackgroundColor === "function") tg.setBackgroundColor(bg);
      } catch (e) {}
    }
  }

  if (elFab) {
    elFab.addEventListener("click", function () {
      applyTheme(!isLight(), true);
      haptic("impact");
    });
  }
  // синхронизация иконки и цветов Telegram при загрузке
  applyTheme(isLight(), false);

  /* ════════ СЛАЙДЫ ════════ */
  var track = document.getElementById("track");
  var dots = Array.prototype.slice.call(document.querySelectorAll(".dot"));
  var currentSlide = 1;

  function goSlide(n) {
    n = n === 2 ? 2 : 1;
    currentSlide = n;
    if (track) track.classList.toggle("at-2", n === 2);
    dots.forEach(function (d) {
      d.classList.toggle("is-active", +d.getAttribute("data-slide") === n);
    });
    haptic("impact");
  }

  document.querySelectorAll("[data-slide]").forEach(function (el) {
    el.addEventListener("click", function () {
      goSlide(+el.getAttribute("data-slide"));
    });
  });

  // свайп влево/вправо по сцене
  (function () {
    var stage = document.getElementById("stage");
    if (!stage) return;
    var x0 = null, y0 = null;
    stage.addEventListener("touchstart", function (e) {
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
    }, { passive: true });
    stage.addEventListener("touchend", function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      var dy = e.changedTouches[0].clientY - y0;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        goSlide(dx < 0 ? 2 : 1);
      }
      x0 = y0 = null;
    }, { passive: true });
  })();

  /* ════════ ПОДЭКРАНЫ ════════ */
  var views = document.querySelectorAll(".view");

  function showView(id) {
    var target = document.getElementById("view-" + id);
    if (!target) return;
    views.forEach(function (v) { v.classList.remove("is-active"); });
    void target.offsetWidth;
    target.classList.add("is-active");
    window.scrollTo(0, 0);
    haptic("impact");
  }

  document.querySelectorAll("[data-go]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      showView(btn.getAttribute("data-go"));
    });
  });
  document.querySelectorAll("[data-back]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      views.forEach(function (v) { v.classList.remove("is-active"); });
      haptic("impact");
    });
  });

  /* ═══════════════════════════════════════════════
     ИГРА · Сбербанк симулятор
     ═══════════════════════════════════════════════ */
  var SAVE_KEY = "sber_sim_v1";

  var UPGRADES = [
    { id: "cashback", ico: "💳", name: "Кэшбэк-карта", desc: "+1 ₽ за тап",        type: "tap", base: 15,   val: 1 },
    { id: "vklad",    ico: "📈", name: "Вклад",         desc: "+1 ₽/сек",          type: "sec", base: 60,   val: 1 },
    { id: "zarplata", ico: "💼", name: "Зарплата",      desc: "+5 ₽/сек",          type: "sec", base: 350,  val: 5 },
    { id: "ipoteka",  ico: "🏠", name: "Ипотека",       desc: "+25 ₽/сек · одобрена", type: "sec", base: 1800, val: 25 },
    { id: "biznes",   ico: "🏢", name: "Свой бизнес",   desc: "+120 ₽/сек",        type: "sec", base: 9000, val: 120 }
  ];

  /* ── Бизнесы по миру ── */
  var BUSINESSES = [
    { id: "taxi_msk",   ico: "🚕", name: "Таксопарк",      loc: "Москва, Россия",            base: 500,      val: 15 },
    { id: "cafe_spb",   ico: "☕", name: "Кафе",           loc: "Санкт-Петербург, Россия",   base: 2500,     val: 50 },
    { id: "pizza_kzn",  ico: "🍕", name: "Пиццерия",       loc: "Казань, Россия",            base: 12000,    val: 180 },
    { id: "hotel_schi", ico: "🏖", name: "Отель",          loc: "Сочи, Россия",              base: 60000,    val: 700 },
    { id: "avto_fleet", ico: "🚐", name: "Автопарк",       loc: "Екатеринбург, Россия",      base: 160000,   val: 1600 },
    { id: "wine_tbi",   ico: "🍷", name: "Винодельня",     loc: "Тбилиси, Грузия",           base: 400000,   val: 4000 },
    { id: "resort_bali",ico: "🏝", name: "Курорт",         loc: "Бали, Индонезия",           base: 2000000,  val: 18000 },
    { id: "mall_baku",  ico: "🏬", name: "Торговый центр", loc: "Баку, Азербайджан",         base: 9000000,  val: 80000 },
    { id: "tower_dxb",  ico: "🏙", name: "Небоскрёб",      loc: "Дубай, ОАЭ",                base: 40000000, val: 350000 },
    { id: "startup_sv", ico: "🚀", name: "IT-стартап",     loc: "Силиконовая долина, США",   base: 200000000,val: 1600000 }
  ];

  var EVENTS = [
    { txt: "💚 Кэшбэк начислен: +75 ₽!",      apply: function (s) { s.bal += 75; } },
    { txt: "📦 Комиссия за обслуживание: −30 ₽", apply: function (s) { s.bal = Math.max(0, s.bal - 30); }, warn: true },
    { txt: "🎰 Кэшбэк-лотерея: +200 ₽!",      apply: function (s) { s.bal += 200; } },
    { txt: "📊 Вклад подрос: +120 ₽",         apply: function (s) { s.bal += 120; } },
    { txt: "☕ Оплатил кофе — банк вернул 15 ₽", apply: function (s) { s.bal += 15; } },
    { txt: "🚨 СМС-оповещение: 0 ₽ · мы щедрые", apply: function () {} },
    { txt: "💳 Платёж по карте прошёл: +50 ₽", apply: function (s) { s.bal += 50; } },
    { txt: "🚕 Смена в таксопарке: +180 ₽",   apply: function (s) { if (s.biz && s.biz.taxi_msk) s.bal += 180; } },
    { txt: "☕ Гости похвалили кофе: +240 ₽", apply: function (s) { if (s.biz && s.biz.cafe_spb) s.bal += 240; } },
    { txt: "🏝 Туристы заселились: +900 ₽",   apply: function (s) { if (s.biz && s.biz.resort_bali) s.bal += 900; } }
  ];

  var state = { bal: 0, lv: {}, biz: {}, taps: 0 };

  function load() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        var d = JSON.parse(raw);
        if (d && typeof d.bal === "number") {
          state.bal = d.bal;
          state.lv = d.lv || {};
          state.biz = d.biz || {};
          state.taps = d.taps || 0;
        }
      }
    } catch (e) {}
  }
  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function lvl(id) { return state.lv[id] || 0; }
  function cost(u) { return Math.ceil(u.base * Math.pow(1.55, lvl(u.id))); }
  function bizLvl(id) { return state.biz[id] || 0; }
  function bizCost(b) { return Math.ceil(b.base * Math.pow(1.6, bizLvl(b.id))); }

  function tapPower() {
    var p = 1;
    UPGRADES.forEach(function (u) {
      if (u.type === "tap") p += u.val * lvl(u.id);
    });
    return p;
  }
  function perSec() {
    var s = 0;
    UPGRADES.forEach(function (u) {
      if (u.type === "sec") s += u.val * lvl(u.id);
    });
    BUSINESSES.forEach(function (b) {
      s += b.val * bizLvl(b.id);
    });
    return s;
  }

  function fmt(n) {
    n = Math.floor(n);
    return n.toLocaleString("ru-RU").replace(/,/g, " ");
  }

  /* ── DOM ── */
  var elBal = document.getElementById("balance");
  var elRate = document.getElementById("rate");
  var elUpg = document.getElementById("upgrades");
  var elTap = document.getElementById("tapBtn");
  var elFloat = document.getElementById("floaters");
  var elToast = document.getElementById("eventToast");

  function render() {
    if (!elBal) return;
    elBal.textContent = fmt(state.bal);
    var ps = perSec();
    elRate.textContent =
      "+" + fmt(tapPower()) + " ₽ за тап" +
      (ps > 0 ? "  ·  +" + fmt(ps) + " ₽/сек" : "");
    updateUpgrades();
    updateBiz();
  }

  function renderUpgrades() {
    if (!elUpg) return;
    elUpg.innerHTML = "";
    UPGRADES.forEach(function (u) {
      var btn = document.createElement("button");
      btn.className = "upg glass";
      btn.dataset.id = u.id;
      btn.innerHTML =
        '<span class="upg-ico">' + u.ico + "</span>" +
        '<span class="upg-body"><strong>' + u.name + "</strong><small>" + u.desc + "</small></span>" +
        '<span class="upg-buy"><span class="upg-cost"></span>' +
        '<span class="upg-lvl"></span></span>';
      btn.addEventListener("click", function () {
        var c = cost(u);
        if (state.bal < c) return;
        state.bal -= c;
        state.lv[u.id] = lvl(u.id) + 1;
        haptic("success");
        toast("✅ " + u.name + " → ур. " + state.lv[u.id]);
        save();
        render();
      });
      elUpg.appendChild(btn);
    });
    updateUpgrades();
  }

  function updateUpgrades() {
    if (!elUpg) return;
    UPGRADES.forEach(function (u) {
      var btn = elUpg.querySelector('[data-id="' + u.id + '"]');
      if (!btn) return;
      var c = cost(u);
      btn.disabled = state.bal < c;
      btn.querySelector(".upg-cost").textContent = fmt(c) + " ₽";
      btn.querySelector(".upg-lvl").textContent = "ур. " + lvl(u.id);
    });
  }

  /* ── бизнесы ── */
  var elBiz = document.getElementById("bizList");
  var elBizNote = document.getElementById("bizNote");

  function renderBiz() {
    if (!elBiz) return;
    elBiz.innerHTML = "";
    BUSINESSES.forEach(function (b) {
      var btn = document.createElement("button");
      btn.className = "upg glass biz";
      btn.dataset.id = b.id;
      btn.innerHTML =
        '<span class="upg-ico">' + b.ico + "</span>" +
        '<span class="upg-body"><strong>' + b.name + "</strong>" +
        '<small class="biz-loc">📍 ' + b.loc + " · +" + fmt(b.val) + " ₽/сек</small></span>" +
        '<span class="upg-buy"><span class="upg-cost"></span>' +
        '<span class="upg-lvl"></span></span>';
      btn.addEventListener("click", function () {
        var c = bizCost(b);
        if (state.bal < c) return;
        var opened = bizLvl(b.id) > 0;
        state.bal -= c;
        state.biz[b.id] = bizLvl(b.id) + 1;
        haptic("success");
        toast(
          opened
            ? "📈 " + b.name + " (" + b.loc.split(",")[0] + ") → ур. " + state.biz[b.id]
            : "🌍 Открыт бизнес: " + b.name + " · " + b.loc
        );
        save();
        render();
      });
      elBiz.appendChild(btn);
    });
    updateBiz();
  }

  function updateBiz() {
    if (!elBiz) return;
    var openedCount = 0;
    BUSINESSES.forEach(function (b) {
      var btn = elBiz.querySelector('[data-id="' + b.id + '"]');
      if (!btn) return;
      var lv = bizLvl(b.id);
      var c = bizCost(b);
      if (lv > 0) openedCount++;
      btn.disabled = state.bal < c;
      btn.classList.toggle("biz-open", lv > 0);
      btn.querySelector(".upg-cost").textContent = fmt(c) + " ₽";
      btn.querySelector(".upg-lvl").textContent =
        lv > 0 ? "ур. " + lv : "не открыт";
    });
    if (elBizNote) {
      elBizNote.hidden = false;
      elBizNote.textContent =
        "Открыто бизнесов: " + openedCount + " из " + BUSINESSES.length +
        " · доход с бизнесов: +" + fmt(bizIncome()) + " ₽/сек";
    }
  }

  function bizIncome() {
    var s = 0;
    BUSINESSES.forEach(function (b) { s += b.val * bizLvl(b.id); });
    return s;
  }

  /* ── вкладки игры ── */
  var elUpgWrap = document.getElementById("upgrades");
  document.querySelectorAll(".gtab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      var which = tab.getAttribute("data-gtab");
      document.querySelectorAll(".gtab").forEach(function (t) {
        t.classList.toggle("is-active", t === tab);
      });
      if (elUpgWrap) elUpgWrap.hidden = which !== "upg";
      if (elBiz) elBiz.hidden = which !== "biz";
      if (elBizNote) elBizNote.hidden = which !== "biz";
      haptic("impact");
      // перезапуск анимации списка
      var list = which === "biz" ? elBiz : elUpgWrap;
      if (list) {
        list.style.animation = "none";
        void list.offsetWidth;
        list.style.animation = "";
      }
    });
  });

  function floater(text) {
    if (!elFloat) return;
    var f = document.createElement("span");
    f.className = "floater";
    f.textContent = text;
    f.style.left = 38 + Math.random() * 24 + "%";
    elFloat.appendChild(f);
    setTimeout(function () { f.remove(); }, 950);
  }

  var toastTimer = null;
  function toast(text, warn) {
    if (!elToast) return;
    elToast.textContent = text;
    elToast.style.borderColor = warn
      ? "rgba(251, 146, 60, 0.55)"
      : "rgba(76, 217, 100, 0.45)";
    elToast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      elToast.classList.remove("show");
    }, 2600);
  }

  /* ── тап ── */
  if (elTap) {
    elTap.addEventListener("click", function () {
      var gain = tapPower();
      state.bal += gain;
      state.taps++;
      floater("+" + fmt(gain) + " ₽");
      elTap.classList.add("is-hit");
      setTimeout(function () { elTap.classList.remove("is-hit"); }, 90);
      haptic("impact");
      render();
      if (state.taps % 25 === 0) save();
    });
  }

  /* ── тик пассивного дохода ── */
  setInterval(function () {
    var ps = perSec();
    if (ps > 0) {
      state.bal += ps;
      render();
      save();
    }
  }, 1000);

  /* ── случайные события ── */
  function scheduleEvent() {
    var delay = 9000 + Math.random() * 9000;
    setTimeout(function () {
      // только если открыт слайд игры — иначе тихо начисляем позже
      var ev = EVENTS[Math.floor(Math.random() * EVENTS.length)];
      ev.apply(state);
      if (track && track.classList.contains("at-2")) {
        toast(ev.txt, ev.warn);
        haptic(ev.warn ? "warning" : "success");
      }
      save();
      render();
      scheduleEvent();
    }, delay);
  }

  load();
  renderUpgrades();
  renderBiz();
  render();
  scheduleEvent();

  // сохранять при уходе со страницы + замирать анимации в фоне
  document.addEventListener("visibilitychange", function () {
    document.body.classList.toggle("is-hidden", document.hidden);
    if (document.hidden) save();
  });
  window.addEventListener("pagehide", save);
})();
