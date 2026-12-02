/* Симулятор Миллионера · работа → бизнес → имущество → статус
   выход: 4 декабря 2026, 21:00 МСК (админ — ранний доступ) */
(function () {
  "use strict";

  var C = window.LogovoCore || null;   // общее ядро из game.js (время сервера, подпись, админ)

  /* ════════ УТИЛИТЫ ════════ */
  function $(id) { return document.getElementById(id); }
  function now() { return C ? C.now() : Date.now(); }
  function mono() { return C ? C.mono() : Date.now(); }
  function haptic(s) { if (C) C.haptic(s); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  /* числа: до трлн — по-русски, дальше буквы aa, ab … dc (до 10^256) */
  var MAX = 1e256;
  function suffix(k) {
    var i = k - 5;   // k = 5 → 10^15 → «aa»
    return String.fromCharCode(97 + Math.floor(i / 26)) + String.fromCharCode(97 + i % 26);
  }
  function short(n) {
    if (!isFinite(n)) return "∞";
    var a = Math.abs(n);
    function f(x) { return (Math.round(x * 100) / 100).toString().replace(".", ","); }
    if (a >= 1e15) {
      var k = Math.floor(Math.log10(a) / 3), v = n / Math.pow(10, 3 * k);
      if (Math.abs(v) >= 999.995) { k++; v = n / Math.pow(10, 3 * k); }
      else if (Math.abs(v) < 1) { k--; v = n / Math.pow(10, 3 * k); }
      return f(v) + " " + suffix(k);
    }
    if (a >= 1e12) return f(n / 1e12) + " трлн";
    if (a >= 1e9) return f(n / 1e9) + " млрд";
    if (a >= 1e6) return f(n / 1e6) + " млн";
    return fmt(n);
  }
  function fmt(n) {
    if (!isFinite(n)) return "∞";
    if (Math.abs(n) >= 1e15) return short(n);
    return String(Math.floor(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }
  function capBal(v) { return v >= 0 ? Math.min(MAX, v) : 0; }   // NaN/Infinity не ломают сохранение
  function rate(n) { return n < 10 && n % 1 ? n.toFixed(1).replace(".", ",") : short(n); }
  function dur(sec) {
    sec = Math.floor(sec);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    if (h) return h + " ч " + m + " мин";
    return m + " мин";
  }
  function p2(n) { return String(n).padStart(2, "0"); }

  /* ════════ КОНСТАНТЫ ════════ */
  var RELEASE = Date.UTC(2026, 11, 4, 18, 0, 0);   // 4 декабря 2026, 21:00 МСК (UTC+3)
  var SAVE_KEY = "million_sim_v1";
  var SEASON = "m1-2026-12-04";
  var SALT = "lgv\u2116fofpz\u00b72026\u00a7million";
  var OFFLINE_MAX = 24 * 3600;
  var MAX_TAPS_PER_SEC = 20;

  // карьера: идёт по порядку, каждая работа платит за смену (тап)
  var JOBS = [
    { id: "promo", ico: "🪧", name: "Промоутер",            pay: 1,      cost: 0 },
    { id: "courier", ico: "🛵", name: "Курьер",               pay: 3,      cost: 150 },
    { id: "waiter", ico: "🍽", name: "Официант",             pay: 8,      cost: 900 },
    { id: "seller", ico: "🛍", name: "Продавец",             pay: 20,     cost: 4500 },
    { id: "taxi", ico: "🚕", name: "Таксист",              pay: 55,     cost: 18000,     need: "lada" },
    { id: "manager", ico: "💼", name: "Менеджер",             pay: 150,    cost: 70000 },
    { id: "dev", ico: "💻", name: "Программист",          pay: 450,    cost: 280000,    need: "laptop" },
    { id: "director", ico: "🧑‍💼", name: "Директор",            pay: 1400,   cost: 1300000,   need: "suit" },
    { id: "ceo", ico: "🏢", name: "Генеральный директор", pay: 5000,   cost: 7000000,   need: "bmw" },
    { id: "investor", ico: "📊", name: "Инвестор",             pay: 20000,  cost: 45000000,  need: "penthouse" },
    { id: "oligarch", ico: "🛢", name: "Олигарх",              pay: 100000, cost: 350000000, need: "yacht" }
  ];

  // бизнесы: доход в секунду, открываются по порядку
  var BIZ = [
    { id: "lemon",   ico: "🍋", name: "Лимонадная лавка",      base: 50,          inc: 0.5 },
    { id: "shawa",   ico: "🌯", name: "Шаурмичная",            base: 650,         inc: 4 },
    { id: "wash",    ico: "🧽", name: "Автомойка",             base: 5500,        inc: 25 },
    { id: "coffee",  ico: "☕", name: "Кофейня",               base: 45000,       inc: 150 },
    { id: "barber",  ico: "💈", name: "Барбершоп",             base: 330000,      inc: 900 },
    { id: "it",      ico: "🚀", name: "IT-стартап",            base: 2700000,     inc: 6000 },
    { id: "rest",    ico: "🍣", name: "Сеть ресторанов",       base: 22000000,    inc: 40000 },
    { id: "factory", ico: "🏭", name: "Завод",                 base: 160000000,   inc: 250000 },
    { id: "oil",     ico: "🛢", name: "Нефтяная вышка",        base: 1300000000,  inc: 1800000 },
    { id: "space",   ico: "🛰", name: "Космическая компания",  base: 11000000000, inc: 13000000 }
  ];

  // имущество: покупается один раз, даёт бонус ко всему доходу
  var CATS = [
    { id: "tech",  name: "📱 Техника" },
    { id: "car",   name: "🚗 Транспорт" },
    { id: "home",  name: "🏠 Жильё" },
    { id: "style", name: "✨ Роскошь" }
  ];
  var ITEMS = [
    { id: "phone",     cat: "tech",  ico: "📱", name: "Смартфон",              cost: 2500,        bonus: 2 },
    { id: "laptop",    cat: "tech",  ico: "💻", name: "Мощный ноутбук",        cost: 60000,       bonus: 3 },
    { id: "bike",      cat: "car",   ico: "🚲", name: "Велосипед",             cost: 1200,        bonus: 1 },
    { id: "lada",      cat: "car",   ico: "🚗", name: "Lada Granta",           cost: 12000,       bonus: 3 },
    { id: "bmw",       cat: "car",   ico: "🏎", name: "BMW M5",                cost: 2500000,     bonus: 6 },
    { id: "lambo",     cat: "car",   ico: "🏁", name: "Lamborghini",           cost: 40000000,    bonus: 10 },
    { id: "heli",      cat: "car",   ico: "🚁", name: "Вертолёт",              cost: 300000000,   bonus: 15 },
    { id: "jet",       cat: "car",   ico: "✈️", name: "Частный самолёт",       cost: 2500000000,  bonus: 25 },
    { id: "room",      cat: "home",  ico: "🛏", name: "Комната в общаге",      cost: 6000,        bonus: 2 },
    { id: "flat",      cat: "home",  ico: "🏢", name: "Квартира",              cost: 450000,      bonus: 5 },
    { id: "house",     cat: "home",  ico: "🏡", name: "Дом за городом",        cost: 9000000,     bonus: 8 },
    { id: "penthouse", cat: "home",  ico: "🌆", name: "Пентхаус в Москва-Сити", cost: 30000000,   bonus: 12 },
    { id: "mansion",   cat: "home",  ico: "🏰", name: "Особняк",               cost: 600000000,   bonus: 18 },
    { id: "island",    cat: "home",  ico: "🏝", name: "Свой остров",           cost: 6000000000,  bonus: 30 },
    { id: "suit",      cat: "style", ico: "🤵", name: "Деловой костюм",        cost: 250000,      bonus: 3 },
    { id: "rolex",     cat: "style", ico: "⌚", name: "Часы Rolex",            cost: 6000000,     bonus: 5 },
    { id: "yacht",     cat: "style", ico: "🛥", name: "Яхта",                  cost: 150000000,   bonus: 15 }
  ];
  /* фото вместо эмодзи: файл img/m/<ключ>.jpg (если фото ещё нет — эмодзи) */
  var PHOTOS = "lada phone laptop bike bmw lambo heli jet room flat";
  var HAS = {};
  PHOTOS.split(" ").forEach(function (k) { HAS[k] = 1; });
  function pic(key, emoji) {
    return HAS[key] ? '<img src="img/m/' + key + '.jpg" alt="" decoding="async">' : emoji;
  }
  function item(id) { for (var i = 0; i < ITEMS.length; i++) if (ITEMS[i].id === id) return ITEMS[i]; return null; }

  // статусы — по состоянию (деньги + имущество + вложения в бизнес)
  var RANKS = [
    { ico: "🥲", name: "Бедняк",          need: 0 },
    { ico: "👷", name: "Работяга",        need: 10000 },
    { ico: "🙂", name: "Средний класс",   need: 100000 },
    { ico: "💰", name: "Миллионер",       need: 1e6 },
    { ico: "💎", name: "Мультимиллионер", need: 1e7 },
    { ico: "🎩", name: "Магнат",          need: 1e8 },
    { ico: "👑", name: "Миллиардер",      need: 1e9 },
    { ico: "🌍", name: "Триллионер",      need: 1e12 },
    { ico: "🚀", name: "Покоритель космоса", need: 1e30 },
    { ico: "🌌", name: "Властелин галактики", need: 1e100 },
    { ico: "🐺", name: "Легенда Логова",  need: 1e256 }
  ];

  /* ════════ СОСТОЯНИЕ ════════ */
  function fresh() {
    return { v: 1, season: SEASON, ts: now(), bal: 0, earn: 0, taps: 0, job: 0, biz: {}, items: [], rank: 0 };
  }
  var S = fresh();

  /* подпись сохранения — как в банке */
  var uid = C ? C.uid : "anon";
  function sign(j) { return C ? C.hash(SALT + "|" + uid + "|" + j + "|" + SEASON) : "nosig"; }
  function pack(o) { var j = JSON.stringify(o); return sign(j) + "|" + j; }
  var tampered = false;
  function unpack(raw) {
    if (!raw) return null;
    var i = raw.indexOf("|");
    if (i < 0) { tampered = true; return null; }
    var j = raw.slice(i + 1);
    if (raw.slice(0, i) !== sign(j)) {
      try { var d0 = JSON.parse(j); if (d0 && d0.season !== SEASON) return null; } catch (e) {}
      tampered = true; return null;
    }
    try { return JSON.parse(j); } catch (e) { tampered = true; return null; }
  }
  function sane(d) {
    function num(v, lo, hi) { return typeof v === "number" && isFinite(v) && v >= lo && v <= hi; }
    if (!d || d.v !== 1 || d.season !== SEASON) return false;
    if (!num(d.bal, 0, MAX) || !num(d.earn, 0, MAX) || !num(d.taps, 0, 1e12)) return false;
    if (!num(d.job, 0, JOBS.length - 1) || d.job % 1) return false;
    if (!num(d.rank, 0, RANKS.length - 1) || d.rank % 1) return false;
    if (!d.biz || typeof d.biz !== "object") return false;
    var ids = BIZ.map(function (b) { return b.id; });
    for (var k in d.biz) if (ids.indexOf(k) < 0 || !num(d.biz[k], 0, 5000) || d.biz[k] % 1) return false;
    if (!Array.isArray(d.items) || d.items.some(function (x) { return !item(x); })) return false;
    // на работу с требованием нельзя попасть без нужной вещи
    for (var j = 1; j <= d.job; j++) if (JOBS[j].need && d.items.indexOf(JOBS[j].need) < 0) return false;
    return true;
  }
  function parse(raw) {
    var d = unpack(raw);
    if (!d) return null;
    if (!sane(d)) { tampered = true; return null; }
    var f = fresh();
    for (var k in f) if (d[k] !== undefined) f[k] = d[k];
    return f;
  }

  var cloud = C ? C.cloud : null;
  var lastCloud = 0;
  function save(force) {
    if (!ready) return;
    S.ts = now();
    S.bal = capBal(S.bal); S.earn = capBal(S.earn);
    var s = pack(S);
    try { localStorage.setItem(SAVE_KEY, s); } catch (e) {}
    if (cloud && (force || now() - lastCloud > 15000)) {
      lastCloud = now();
      try { cloud.setItem(SAVE_KEY, s, function () {}); } catch (e) {}
    }
  }
  function loadCloud(cb) {
    if (!cloud) return cb(null);
    var done = false;
    var t = setTimeout(function () { if (!done) { done = true; cb(null); } }, 2000);
    try {
      cloud.getItem(SAVE_KEY, function (err, val) {
        if (done) return;
        done = true; clearTimeout(t);
        cb(!err && val ? parse(val) : null);
      });
    } catch (e) { if (!done) { done = true; clearTimeout(t); cb(null); } }
  }

  /* ════════ ЭКОНОМИКА ════════ */
  function has(id) { return S.items.indexOf(id) >= 0; }
  function lvl(id) { return S.biz[id] || 0; }
  function mult() {
    var m = 100;
    S.items.forEach(function (id) { var it = item(id); if (it) m += it.bonus; });
    return m / 100;
  }
  function job() { return JOBS[S.job]; }
  function tapPay() { return job().pay * mult(); }
  function perSec() {
    var s = 0;
    BIZ.forEach(function (b) { s += b.inc * lvl(b.id); });
    return s * mult();
  }
  function bizCost(b) { return Math.ceil(b.base * Math.pow(1.15, lvl(b.id))); }
  function bizOpen(i) { return i === 0 || lvl(BIZ[i - 1].id) > 0; }
  function worth() {
    var w = S.bal;
    S.items.forEach(function (id) { w += item(id).cost; });
    BIZ.forEach(function (b) { var n = lvl(b.id); if (n) w += b.base * (Math.pow(1.15, n) - 1) / 0.15; });
    return w;
  }
  function rankOf(w) {
    var r = 0;
    for (var i = 0; i < RANKS.length; i++) if (w >= RANKS[i].need) r = i;
    return r;
  }
  function gain(v) { S.bal = capBal(S.bal + v); S.earn = capBal(S.earn + v); }

  /* ════════ ДОСТУП И ТАЙМЕР ════════ */
  var early = false;             // админ: ранний доступ (подпись Telegram проверена)
  var timeOk = !C;               // пока не сверили время с сервером — считаем, что закрыто
  if (C) {
    C.admin.then(function (ok) { early = !!ok; access(); });
    C.timeReady.then(function () { timeOk = true; access(); });
  }
  function released() { return timeOk && now() >= RELEASE; }
  function unlocked() { return early || released(); }
  function left() { return Math.max(0, Math.ceil((RELEASE - now()) / 1000)); }
  function parts(sec) {
    return { d: Math.floor(sec / 86400), h: Math.floor(sec % 86400 / 3600), m: Math.floor(sec % 3600 / 60), s: sec % 60 };
  }
  function cdText(sec) {
    var p = parts(sec);
    return (p.d ? p.d + " д " : "") + p2(p.h) + ":" + p2(p.m) + ":" + p2(p.s);
  }

  function viewOpen() {
    var v = $("view-million");
    return !!(v && v.classList.contains("is-active")) && !document.hidden;
  }

  var elRowSub = $("mRowSub"), elRowTag = $("mRowTag");
  function updRow() {
    if (!elRowSub) return;
    if (released()) {
      elRowSub.textContent = "Работа → бизнес → миллиард";
      elRowTag.hidden = true;
    } else if (!timeOk) {
      elRowSub.textContent = "Выход 4 декабря в 21:00 МСК";
      elRowTag.hidden = false;
    } else {
      elRowSub.textContent = (early ? "Ранний доступ · " : "Выход через ") + cdText(left());
      elRowTag.hidden = false;
      elRowTag.textContent = early ? "Тест" : "Скоро";
    }
  }
  function plural(n, f) {
    var a = n % 10, b = n % 100;
    return f[a === 1 && b !== 11 ? 0 : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 1 : 2];
  }
  function cdSet(id, n, txt, forms) {
    var el = $(id);
    if (el.textContent !== txt) el.textContent = txt;
    var lb = plural(n, forms);
    if (el.nextElementSibling.textContent !== lb) el.nextElementSibling.textContent = lb;
  }
  function updLock() {
    var p = parts(left());
    cdSet("mcdD", p.d, String(p.d), ["день", "дня", "дней"]);
    cdSet("mcdH", p.h, p2(p.h), ["час", "часа", "часов"]);
    cdSet("mcdM", p.m, p2(p.m), ["минута", "минуты", "минут"]);
    cdSet("mcdS", p.s, p2(p.s), ["секунда", "секунды", "секунд"]);
  }

  var wasOpen = null;
  function access() {
    var open = unlocked();
    $("mLock").hidden = open;
    $("mGame").hidden = !open;
    $("mEarly").hidden = !(early && !released());
    if (open && !ready && loaded) begin();
    if (open && wasOpen === false && released()) {
      push("in", "🎉 Игра вышла!", "Симулятор Миллионера открыт. Начинай с первой смены!");
      haptic("success");
    }
    wasOpen = open;
    updRow();
    if (!open) updLock();
  }

  /* ════════ PUSH ════════ */
  var ICONS = { "in": "💰", out: "💸", warn: "⚠️", info: "🔔", rank: "🏆" };
  function push(kind, title, text) {
    var box = $("pushes");
    if (!box || !viewOpen()) return;
    var el = document.createElement("div");
    el.className = "push push-" + (kind === "rank" ? "stock" : kind);
    el.innerHTML =
      '<span class="push-ico">' + (ICONS[kind] || "🔔") + "</span>" +
      '<span class="push-body"><span class="push-head"><b>Миллионер</b><i>сейчас</i></span>' +
      "<strong>" + title + "</strong>" + (text ? "<small>" + text + "</small>" : "") + "</span>";
    el.addEventListener("click", function () { el.remove(); });
    box.insertBefore(el, box.firstChild);
    while (box.children.length > 3) box.removeChild(box.lastChild);
    requestAnimationFrame(function () { el.classList.add("in"); });
    setTimeout(function () { el.classList.remove("in"); setTimeout(function () { el.remove(); }, 300); }, 4200);
  }

  /* ════════ ПАНЕЛИ ════════ */
  function row(attrs, ico, title) {
    return '<button class="upg" ' + attrs + '><span class="upg-ico">' + ico + "</span>" +
      '<span class="upg-body"><strong>' + title + '</strong><small data-f="sub"></small></span>' +
      '<span class="upg-buy"><b class="upg-cost" data-f="cost"></b><small class="upg-lvl" data-f="lvl"></small></span></button>';
  }
  function set(el, f, txt) {
    var n = el.querySelector('[data-f="' + f + '"]');
    if (n && n.textContent !== txt) n.textContent = txt;
    return n;
  }

  var P = {
    job: {
      build: function (el) {
        el.innerHTML =
          '<div class="card m-cur"><span class="m-cur-ico" data-f="ico"></span>' +
          '<span class="m-cur-t"><small>Сейчас работаешь</small><b data-f="name"></b><em data-f="pay"></em></span></div>' +
          '<p class="sec">Карьера</p>' +
          '<div class="upgrades">' + JOBS.map(function (j, i) { return row('data-m="job" data-i="' + i + '"', pic("job_" + j.id, j.ico), j.name); }).join("") + "</div>" +
          '<p class="biz-note">Новая работа — дороже обучение, но больше платят за смену. ' +
          "Для некоторых профессий нужна вещь из «Имущества».</p>";
      },
      update: function (el) {
        var ci = el.querySelector('[data-f="ico"]');
        if (ci.dataset.j !== String(S.job)) { ci.dataset.j = S.job; ci.innerHTML = pic("job_" + job().id, job().ico); }
        set(el, "name", job().name);
        set(el, "pay", "+" + rate(tapPay()) + " ₽ за смену");
        el.querySelectorAll('[data-m="job"]').forEach(function (b) {
          var i = +b.dataset.i, j = JOBS[i], need = j.need && !has(j.need);
          set(b, "sub", need && i > S.job ? "Нужно: " + item(j.need).ico + " " + item(j.need).name : "+" + short(j.pay) + " ₽ за смену");
          var cost = set(b, "cost", i < S.job ? "✓" : i === S.job ? "Сейчас" : i === S.job + 1 ? short(j.cost) + " ₽" : "🔒");
          cost.classList.toggle("m-ok", i <= S.job);
          set(b, "lvl", i === S.job + 1 ? "обучение" : "");
          b.disabled = i !== S.job + 1 || S.bal < j.cost || !!need;
          b.classList.toggle("m-past", i < S.job);
          b.classList.toggle("m-now", i === S.job);
        });
      }
    },
    biz: {
      build: function (el) {
        el.innerHTML = '<div class="upgrades">' + BIZ.map(function (b, i) { return row('data-m="biz" data-i="' + i + '"', pic("biz_" + b.id, b.ico), b.name); }).join("") + "</div>" +
          '<p class="biz-note">Бизнесы приносят деньги каждую секунду — даже когда ты не в игре (до 24 часов). ' +
          "Каждый новый открывается после покупки предыдущего.</p>";
      },
      update: function (el) {
        el.querySelectorAll('[data-m="biz"]').forEach(function (btn) {
          var i = +btn.dataset.i, b = BIZ[i], n = lvl(b.id), open = bizOpen(i);
          set(btn, "sub", open ? "+" + rate(b.inc * mult()) + " ₽/сек" + (n ? " · сейчас +" + rate(b.inc * n * mult()) : "")
                               : "Сначала: " + BIZ[i - 1].name);
          set(btn, "cost", open ? short(bizCost(b)) + " ₽" : "🔒");
          set(btn, "lvl", n ? "ур. " + n : open ? "купить" : "");
          btn.disabled = !open || S.bal < bizCost(b);
          btn.classList.toggle("biz-open", n > 0);
          btn.classList.add("biz");
        });
      }
    },
    items: {
      build: function (el) {
        el.innerHTML = CATS.map(function (c) {
          return '<p class="sec">' + c.name + '</p><div class="upgrades">' +
            ITEMS.filter(function (it) { return it.cat === c.id; }).map(function (it) {
              return row('data-m="item" data-id="' + it.id + '"', pic(it.id, it.ico), it.name);
            }).join("") + "</div>";
        }).join("") +
        '<p class="biz-note">Каждая покупка навсегда увеличивает весь доход — и за смены, и от бизнесов.</p>';
      },
      update: function (el) {
        el.querySelectorAll('[data-m="item"]').forEach(function (b) {
          var it = item(b.dataset.id), own = has(it.id), forJob = null;
          JOBS.forEach(function (j) { if (j.need === it.id) forJob = j; });
          set(b, "sub", "+" + it.bonus + "% к доходу" + (forJob && !own ? " · нужно для «" + forJob.name + "»" : ""));
          var c = set(b, "cost", own ? "✓" : short(it.cost) + " ₽");
          c.classList.toggle("m-ok", own);
          set(b, "lvl", own ? "куплено" : "");
          b.disabled = own || S.bal < it.cost;
          b.classList.toggle("m-own", own);
        });
      }
    },
    rank: {
      build: function (el) {
        el.innerHTML =
          '<div class="card m-rank"><span class="m-rank-ico" data-f="ico"></span>' +
          '<b data-f="name"></b><small data-f="worth"></small>' +
          '<div class="rt-bar"><i data-f="bar"></i></div><span class="m-next" data-f="next"></span></div>' +
          '<p class="sec">Статусы</p>' +
          '<div class="upgrades">' + RANKS.map(function (r, i) {
            return '<div class="upg" data-m="rk" data-i="' + i + '"><span class="upg-ico">' + r.ico + "</span>" +
              '<span class="upg-body"><strong>' + r.name + "</strong><small>" + (r.need ? "от " + short(r.need) + " ₽" : "старт") + "</small></span>" +
              '<span class="upg-buy"><b class="upg-cost" data-f="cost"></b></span></div>';
          }).join("") + "</div>" +
          '<p class="sec">Статистика</p>' +
          '<div class="card kvs">' +
            '<div class="kv"><span>Всего заработано</span><b data-f="earn"></b></div>' +
            '<div class="kv"><span>Смен отработано</span><b data-f="taps"></b></div>' +
            '<div class="kv"><span>Доход в секунду</span><b data-f="ps"></b></div>' +
            '<div class="kv"><span>Бонус от имущества</span><b data-f="mult"></b></div>' +
            '<div class="kv"><span>Имущество</span><b data-f="own"></b></div>' +
          "</div>" +
          '<p class="biz-note">Состояние = деньги + имущество + вложения в бизнесы.</p>';
      },
      update: function (el) {
        var w = worth(), r = RANKS[S.rank], nx = RANKS[S.rank + 1];
        set(el, "ico", r.ico);
        set(el, "name", r.name);
        set(el, "worth", "Состояние: " + short(w) + " ₽");
        var pr = nx ? clamp((w - r.need) / (nx.need - r.need), 0, 1) : 1;
        el.querySelector('[data-f="bar"]').style.width = (pr * 100).toFixed(1) + "%";
        set(el, "next", nx ? "До «" + nx.name + "»: " + Math.floor(pr * 100) + "%" : "Максимальный статус 🐺");
        el.querySelectorAll('[data-m="rk"]').forEach(function (b) {
          var i = +b.dataset.i, c = set(b, "cost", i <= S.rank ? "✓" : "🔒");
          c.classList.toggle("m-ok", i <= S.rank);
          b.classList.toggle("m-past", i > S.rank);
        });
        set(el, "earn", fmt(S.earn) + " ₽");
        set(el, "taps", fmt(S.taps));
        set(el, "ps", rate(perSec()) + " ₽");
        set(el, "mult", "+" + Math.round((mult() - 1) * 100) + "%");
        set(el, "own", S.items.length + " из " + ITEMS.length);
      }
    }
  };

  var cur = "job", built = {};
  function setTab(t) {
    cur = t;
    document.querySelectorAll(".mtab").forEach(function (b) { b.classList.toggle("is-active", b.dataset.mtab === t); });
    document.querySelectorAll(".mpanel").forEach(function (p) { p.hidden = p.id !== "mp-" + t; });
    var sc = $("mScroll"); if (sc) sc.scrollTop = 0;
    refresh();
  }
  function refresh() {
    if (!ready) return;
    var el = $("mp-" + cur);
    if (!built[cur]) { P[cur].build(el); built[cur] = true; }
    P[cur].update(el);
    head();
  }
  function head() {
    $("mBal").textContent = fmt(S.bal);
    var ps = perSec();
    $("mRate").textContent = "+" + rate(tapPay()) + " ₽ за смену" + (ps > 0 ? " · +" + rate(ps) + " ₽/сек" : "");
    var r = RANKS[S.rank];
    $("mRank").textContent = r.ico + " " + r.name;
    $("mJobPill").textContent = job().ico + " " + job().name;
    $("mWorthPill").textContent = "📈 Состояние " + short(worth()) + " ₽";
    var wi = $("mwIco");
    if (wi.dataset.j !== String(S.job)) { wi.dataset.j = S.job; wi.innerHTML = pic("job_" + job().id, job().ico); }
    $("mwJob").textContent = job().name + " · +" + rate(tapPay()) + " ₽";
  }

  /* ════════ ДЕЙСТВИЯ ════════ */
  function no() { haptic("warning"); }
  function act(m, b) {
    if (!ready || !unlocked()) return;
    if (m === "job") {
      var i = +b.dataset.i, j = JOBS[i];
      if (i !== S.job + 1 || S.bal < j.cost || (j.need && !has(j.need))) return no();
      S.bal -= j.cost; S.job = i;
      push("info", "Новая работа: " + j.name, "Теперь +" + rate(tapPay()) + " ₽ за смену");
    } else if (m === "biz") {
      var k = +b.dataset.i, bz = BIZ[k], c = bizCost(bz);
      if (!bizOpen(k) || S.bal < c) return no();
      S.bal -= c; S.biz[bz.id] = lvl(bz.id) + 1;
      if (S.biz[bz.id] === 1) push("in", "Открыт бизнес: " + bz.name, "+" + rate(bz.inc * mult()) + " ₽ каждую секунду");
    } else if (m === "item") {
      var it = item(b.dataset.id);
      if (!it || has(it.id) || S.bal < it.cost) return no();
      S.bal -= it.cost; S.items.push(it.id);
      push("in", "Куплено: " + it.ico + " " + it.name, "Доход навсегда +" + it.bonus + "%");
    }
    haptic("success");
    save();
    refresh();
  }
  var elScroll = $("mScroll");
  if (elScroll) elScroll.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button[data-m]");
    if (b && !b.disabled) act(b.dataset.m, b);
  });
  document.querySelectorAll(".mtab").forEach(function (b) {
    b.addEventListener("click", function () { setTab(b.dataset.mtab); haptic("impact"); });
  });

  /* смена (тап) — с защитой от автокликера */
  var elWork = $("mWork"), elFloat = $("mFloat");
  var tapLog = [], blockUntil = 0;
  if (elWork) elWork.addEventListener("click", function (e) {
    if (!ready || !unlocked() || !e.isTrusted) return;
    var t = mono();
    if (t < blockUntil) return;
    tapLog.push(t);
    while (tapLog.length && t - tapLog[0] > 1000) tapLog.shift();
    if (tapLog.length > MAX_TAPS_PER_SEC) {
      blockUntil = t + 5000; tapLog = [];
      push("warn", "🛡 Слишком быстро!", "Похоже на автокликер — смены на паузе 5 секунд");
      haptic("error");
      return;
    }
    var v = tapPay();
    gain(v); S.taps++;
    haptic("impact");
    var f = document.createElement("span");
    f.className = "floater";
    f.textContent = "+" + rate(v) + " ₽";
    f.style.left = (35 + Math.random() * 30) + "%";
    elFloat.appendChild(f);
    setTimeout(function () { f.remove(); }, 900);
    elWork.classList.add("is-hit");
    setTimeout(function () { elWork.classList.remove("is-hit"); }, 90);
    head();
  });

  /* ════════ СОБЫТИЯ ЖИЗНИ ════════ */
  function lifeEvent() {
    var ps = perSec(), pay = tapPay(), list = [
      function () { var v = Math.max(100, pay * 15); gain(v); push("in", "Премия +" + short(v) + " ₽", "Начальник доволен: «" + job().name + " месяца»"); },
      function () { var v = Math.max(50, pay * 8 + ps * 5); gain(v); push("in", "Нашёл кошелёк +" + short(v) + " ₽", "Хозяина так и не нашли 🤷"); },
      function () { var v = Math.max(200, ps * 20 + pay * 10); gain(v); push("in", "Подарок от бабушки +" + short(v) + " ₽", "«Купи себе что-нибудь вкусное» ❤️"); },
      function () { var v = Math.min(S.bal, Math.max(30, pay * 5)); S.bal -= v; push("out", "Коммуналка −" + short(v) + " ₽", "Свет, вода, интернет"); }
    ];
    if (has("lada") || has("bmw") || has("lambo")) list.push(function () {
      var v = Math.min(S.bal, Math.max(500, pay * 6)); S.bal -= v; push("out", "Штраф ГИБДД −" + short(v) + " ₽", "Превышение скорости 📸");
    });
    if (has("phone")) list.push(function () {
      var v = Math.min(S.bal, Math.max(300, pay * 4)); S.bal -= v; push("out", "Разбил экран −" + short(v) + " ₽", "Ремонт смартфона 📱");
    });
    if (lvl("coffee")) list.push(function () { var v = ps * 30; gain(v); push("in", "Очередь в кофейне +" + short(v) + " ₽", "Блогер снял про вас видео ☕"); });
    if (lvl("it")) list.push(function () { var v = ps * 45; gain(v); push("in", "Инвестиции в стартап +" + short(v) + " ₽", "Фонд поверил в твою идею 🚀"); });
    if (Math.random() < 0.06) list = [function () { var v = Math.max(1000, ps * 120 + pay * 50); gain(v); push("in", "🎰 Выигрыш в лотерею +" + short(v) + " ₽", "Повезло так повезло!"); }];
    pick(list)();
  }

  /* ════════ ЦИКЛ ════════ */
  var ready = false, loaded = false, lastTick = mono(), nextEvent = 40, saveIn = 5, pendingOff = null;

  function begin() {
    ready = true;
    // оффлайн-доход (до 24 ч); часы в будущем — не считаем
    if ((S.ts || 0) > now() + 60000) S.ts = now();
    var away = Math.max(0, (now() - (S.ts || now())) / 1000), secs = Math.min(away, OFFLINE_MAX), ps = perSec();
    if (secs >= 60 && ps * secs >= 1) {
      gain(ps * secs);
      pendingOff = { secs: secs, v: ps * secs, cap: away > OFFLINE_MAX };
    }
    lastTick = mono();
    setTab(cur);
    save(true);
  }
  function showPending() {
    if (pendingOff) {
      push("in", "Пока тебя не было +" + short(pendingOff.v) + " ₽",
        "Бизнесы работали " + dur(pendingOff.secs) + (pendingOff.cap ? " (максимум 24 ч)" : ""));
      pendingOff = null;
    }
    if (tampered) {
      push("warn", "🛡 Защита: сохранение изменено", "Найдены ручные изменения — прогресс сброшен");
      tampered = false;
    }
  }

  setInterval(function () {
    updRow();
    if (!unlocked()) { if (viewOpen()) updLock(); return; }
    if (!ready) { if (!loaded) return; begin(); }
    var t = mono(), dt = clamp((t - lastTick) / 1000, 0, OFFLINE_MAX);
    lastTick = t;
    var ps = perSec();
    if (dt > 60 && ps * dt >= 1) {
      gain(ps * dt);
      pendingOff = { secs: dt, v: ps * dt, cap: false };
    } else if (ps > 0) gain(ps * dt);

    var r = rankOf(worth());
    if (r > S.rank) {
      S.rank = r;
      var rk = RANKS[r];
      push("rank", rk.need === 1e6 ? "🎉 Первый миллион! Ты — Миллионер" : "Новый статус: " + rk.ico + " " + rk.name,
        rk.need === 1e9 ? "Миллиард! Добро пожаловать в Forbes 👑" : "Состояние больше " + short(rk.need) + " ₽");
      haptic("success");
      save(true);
    }
    if (viewOpen()) {
      showPending();
      if (--nextEvent <= 0) { nextEvent = Math.round(rnd(45, 75)); lifeEvent(); }
      refresh();
    }
    if (--saveIn <= 0) { saveIn = 5; save(); }
    aUpd();
  }, 1000);

  // плавный баланс между секундами
  setInterval(function () { if (ready && viewOpen() && unlocked()) $("mBal").textContent = fmt(S.bal + perSec() * clamp((mono() - lastTick) / 1000, 0, 1)); }, 200);

  document.addEventListener("visibilitychange", function () { if (document.hidden) save(true); });
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest('[data-go="million"]')) {
      setTimeout(function () { access(); if (ready) { refresh(); showPending(); } }, 60);
    }
  });

  /* ════════ АДМИН-ПАНЕЛЬ (только админ с проверенной подписью Telegram) ════════ */
  var aBox = null;
  function aRowHtml(a, ico, t, sub) {
    return '<button class="row" data-ma="' + a + '"><span class="ri ri-gray">' + ico + "</span>" +
      '<span class="rt"><b>' + t + "</b><small>" + sub + '</small></span><span class="chev"></span></button>';
  }
  function aNum(v) {
    v = String(v || "").replace(/\s+/g, "").replace(",", ".");
    var n = Number(v);
    return isFinite(n) && n >= 0 && n <= MAX ? Math.floor(n) : null;
  }
  function aRender(box) {
    aBox = box;
    if (!box) return;
    if (!early) { box.innerHTML = '<p class="empty">Нет доступа</p>'; return; }
    if (!ready) {
      box.innerHTML = '<p class="empty">Игра загружается…</p>';
      setTimeout(function () { if (aBox === box && document.body.contains(box)) aRender(box); }, 400);
      return;
    }
    box.innerHTML =
      '<div class="card kvs">' +
        '<div class="kv"><span>Выход игры</span><b data-mv="rel"></b></div>' +
        '<div class="kv"><span>Статус</span><b data-mv="rank"></b></div>' +
        '<div class="kv"><span>Состояние</span><b data-mv="worth"></b></div>' +
        '<div class="kv"><span>Доход</span><b data-mv="inc"></b></div>' +
        '<div class="kv"><span>Сезон</span><b>' + SEASON + "</b></div>" +
      "</div>" +

      '<p class="sec">💰 Деньги</p>' +
      '<div class="card">' +
        '<div class="a-bal"><span>Баланс</span><b data-mv="bal"></b></div>' +
        '<div class="a-row"><input class="a-input" data-mi="amount" type="text" inputmode="numeric" placeholder="Сумма, ₽ (можно 1e100)">' +
          '<button class="sbtn" data-ma="add">Выдать</button>' +
          '<button class="sbtn sell" data-ma="set">Установить</button></div>' +
        '<div class="st-btns">' +
          '<button class="sbtn sell" data-ma="plus" data-arg="1000000">+1 млн</button>' +
          '<button class="sbtn sell" data-ma="plus" data-arg="100000000">+100 млн</button>' +
          '<button class="sbtn sell" data-ma="plus" data-arg="1000000000">+1 млрд</button>' +
          '<button class="sbtn sell" data-ma="plus" data-arg="1000000000000">+1 трлн</button>' +
        "</div>" +
        '<div class="st-btns">' +
          '<button class="sbtn sell" data-ma="plus" data-arg="1e15">+1 aa</button>' +
          '<button class="sbtn sell" data-ma="plus" data-arg="1e90">+1 az</button>' +
          '<button class="sbtn sell" data-ma="plus" data-arg="1e168">+1 bz</button>' +
          '<button class="sbtn sell" data-ma="max">MAX</button>' +
        "</div>" +
        '<button class="sbtn danger w100" data-ma="zero">Обнулить баланс</button>' +
      "</div>" +

      '<p class="sec">💼 Работа</p>' +
      '<div class="card"><div class="a-job">' +
        '<button class="sbtn sell" data-ma="jobdn" aria-label="Ниже">‹</button>' +
        '<span class="a-job-t"><b data-mv="jobname"></b><small data-mv="jobpay"></small></span>' +
        '<button class="sbtn sell" data-ma="jobup" aria-label="Выше">›</button>' +
      '</div><p class="biz-note">Нужные для работы вещи выдаются автоматически.</p></div>' +

      '<p class="sec">🛠 Инструменты</p>' +
      '<div class="group">' +
        aRowHtml("items", "🛍", "Открыть всё имущество", "Все " + ITEMS.length + " покупок сразу") +
        aRowHtml("biz1", "🏪", "Все бизнесы +1 уровень", "Открывает закрытые") +
        aRowHtml("biz10", "🏭", "Все бизнесы +10 уровней", "Для быстрого теста дохода") +
        aRowHtml("offline", "🌙", "Тест оффлайн-дохода", "Как будто тебя не было 3 часа") +
        aRowHtml("event", "🎲", "Случайное событие", "Премия, штраф, лотерея…") +
        aRowHtml("push", "🔔", "Тестовое уведомление", "Проверить push") +
        aRowHtml("open", "💎", "Открыть игру", "Перейти в Симулятор Миллионера") +
      "</div>" +

      '<p class="sec">⚠️ Опасная зона</p>' +
      '<button class="btn danger w100" data-ma="wipe">Сбросить мой прогресс в Миллионере</button>' +
      '<p class="a-msg" data-mv="msg"></p>';

    box.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-ma]");
      if (b && !b.disabled) aAct(b.dataset.ma, b.dataset.arg);
    });
    aUpd();
  }
  function aUpd() {
    if (!aBox || !document.body.contains(aBox) || !aBox.querySelector('[data-mv="bal"]')) return;
    function v(k, t) { var n = aBox.querySelector('[data-mv="' + k + '"]'); if (n && n.textContent !== t) n.textContent = t; }
    v("rel", released() ? "Вышла ✓" : "через " + cdText(left()));
    v("rank", RANKS[S.rank].ico + " " + RANKS[S.rank].name);
    v("worth", short(worth()) + " ₽");
    v("inc", "+" + rate(tapPay()) + " ₽/смена · +" + rate(perSec()) + " ₽/сек");
    v("bal", fmt(S.bal) + " ₽");
    v("jobname", job().ico + " " + job().name + " (" + (S.job + 1) + " из " + JOBS.length + ")");
    v("jobpay", "+" + short(job().pay) + " ₽ за смену");
    aBox.querySelector('[data-ma="jobdn"]').disabled = S.job <= 0;
    aBox.querySelector('[data-ma="jobup"]').disabled = S.job >= JOBS.length - 1;
  }
  var aMsgT = 0;
  function aDone(text) {
    haptic("success");
    save(true);
    refresh();
    aUpd();
    var m = aBox && aBox.querySelector('[data-mv="msg"]');
    if (m) {
      m.textContent = "✓ " + text;
      clearTimeout(aMsgT);
      aMsgT = setTimeout(function () { m.textContent = ""; }, 3000);
    }
  }
  function openGame(then) {
    var b = document.querySelector('[data-go="million"]');
    if (b) b.click();
    if (then) setTimeout(then, 200);
  }
  function aConfirm(msg, cb) {
    var tg = window.Telegram && window.Telegram.WebApp;
    if (tg && typeof tg.showConfirm === "function" && tg.isVersionAtLeast && tg.isVersionAtLeast("6.2")) {
      try { tg.showConfirm(msg, cb); return; } catch (e) {}
    }
    cb(window.confirm(msg));
  }
  function aAct(a, arg) {
    if (!early || !ready) return;
    var inp = aBox && aBox.querySelector('[data-mi="amount"]');
    if (a === "add" || a === "set") {
      var n = aNum(inp && inp.value);
      if (n === null || (inp && !inp.value.trim())) { haptic("warning"); if (inp) inp.focus(); return; }
      if (a === "add") { S.bal = capBal(S.bal + n); aDone("выдано +" + fmt(n) + " ₽"); }
      else { S.bal = n; aDone("баланс = " + fmt(n) + " ₽"); }
      inp.value = "";
    } else if (a === "plus") {
      S.bal = capBal(S.bal + Number(arg)); aDone("выдано +" + short(Number(arg)) + " ₽");
    } else if (a === "max") {
      S.bal = MAX; aDone("баланс = 10^256 (максимум)");
    } else if (a === "zero") {
      S.bal = 0; aDone("баланс обнулён");
    } else if (a === "jobup" || a === "jobdn") {
      var i = clamp(S.job + (a === "jobup" ? 1 : -1), 0, JOBS.length - 1);
      for (var j = 1; j <= i; j++) if (JOBS[j].need && !has(JOBS[j].need)) S.items.push(JOBS[j].need);
      S.job = i;
      aDone("работа → " + JOBS[i].name);
    } else if (a === "items") {
      S.items = ITEMS.map(function (x) { return x.id; }); aDone("открыто всё имущество");
    } else if (a === "biz1" || a === "biz10") {
      var add = a === "biz1" ? 1 : 10;
      BIZ.forEach(function (b) { S.biz[b.id] = Math.min(5000, lvl(b.id) + add); });
      aDone("все бизнесы +" + add + " ур.");
    } else if (a === "offline") {
      var secs = 3 * 3600, g = perSec() * secs;
      if (g < 1) { haptic("warning"); aDone("нет бизнесов — сначала купи хоть один"); return; }
      gain(g);
      pendingOff = { secs: secs, v: g, cap: false };
      aDone("оффлайн-доход +" + short(g) + " ₽");
      openGame();
    } else if (a === "event") {
      openGame(function () { lifeEvent(); save(true); refresh(); });
    } else if (a === "push") {
      openGame(function () { haptic("success"); push("in", "Тестовое уведомление", "Проверка push (деньги не начислены)"); });
    } else if (a === "open") {
      openGame();
    } else if (a === "wipe") {
      aConfirm("Сбросить ВЕСЬ прогресс в Симуляторе Миллионера? Деньги, работа, бизнесы и имущество обнулятся.", function (ok) {
        if (!ok) return;
        S = fresh();
        built = {};
        document.querySelectorAll(".mpanel").forEach(function (p) { p.innerHTML = ""; });
        refresh();
        aDone("прогресс сброшен");
      });
    }
  }
  try {
    Object.defineProperty(window, "LogovoMillionAdmin", {
      value: Object.freeze({ render: aRender }),
      writable: false, configurable: false, enumerable: false
    });
  } catch (e) {}

  /* ════════ СТАРТ ════════ */
  var local = null;
  try { local = parse(localStorage.getItem(SAVE_KEY)); } catch (e) {}
  if (local) S = local;
  var localTampered = tampered;
  access();
  loadCloud(function (cl) {
    if (cl && (!local || (cl.ts || 0) > (local.ts || 0))) S = cl;
    // взлом засчитываем, только если нет ни одного честного сохранения
    tampered = (localTampered || tampered) && !local && !cl;
    loaded = true;
    access();
  });
})();
