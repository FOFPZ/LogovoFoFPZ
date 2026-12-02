/* Банк симулятор 2.0 · SbyrBank → FBank → ФТБ
   скины, push-уведомления, кредиты + рейтинг, биржа, оффлайн-доход, облачное сохранение */
(function () {
  "use strict";

  var tg = window.Telegram && window.Telegram.WebApp;

  /* ════════ УТИЛИТЫ ════════ */
  function haptic(s) {
    if (!tg || !tg.HapticFeedback) return;
    try {
      if (s === "impact") tg.HapticFeedback.impactOccurred("light");
      else if (s === "success") tg.HapticFeedback.notificationOccurred("success");
      else if (s === "warning") tg.HapticFeedback.notificationOccurred("warning");
      else if (s === "error") tg.HapticFeedback.notificationOccurred("error");
    } catch (e) {}
  }
  function $(id) { return document.getElementById(id); }
  // время сервера: защита от перевода часов на телефоне
  var timeOffset = 0;
  function now() { return Date.now() + timeOffset; }
  function mono() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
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
  function price(p) {
    return p < 1000 ? p.toFixed(2).replace(".", ",") : fmt(p);
  }
  function dur(sec) {
    sec = Math.floor(sec);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h) return h + " ч " + m + " мин";
    if (m) return m + " мин " + s + " сек";
    return s + " сек";
  }
  function mmss(sec) {
    sec = Math.max(0, Math.ceil(sec));
    return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
  }

  /* ════════ КОНСТАНТЫ ════════ */
  var SAVE_KEY = "bank_sim_v2";
  var OLD_KEY = "sber_sim_v1";
  var OFFLINE_MAX = 24 * 3600;   // оффлайн-доход: максимум 24 часа
  var STOCK_LIFE = 180;          // новая компания на бирже каждые 3 минуты
  var LOAN_EVERY = 10;           // платёж по кредиту каждые 10 сек
  // СЕЗОН: поменяй строку — и у ВСЕХ игроков обнулятся деньги и прогресс
  var SEASON = "s2-2026-12-01";
  var ADMIN_ID = 8514037326;

  /* ════════ ЗАЩИТА ════════ */
  var BOT_ID = "9174505819";
  // публичный ключ Telegram (Ed25519, production) для проверки подписи initData
  var TG_PUBKEY = "e7bf03a2fa4602af4580703d88dda5bb59f32ed8b02a56c187fe7d34caed242d";
  var AUTH_MAX_AGE = 24 * 3600;      // initData старше суток не принимаем
  var MAX_TAPS_PER_SEC = 20;         // больше — автокликер
  var SALT = "lgv\u2116fofpz\u00b72026\u00a7bank";

  // 64-битный хеш (cyrb53 ×2) — подпись сохранения
  function hash(str) {
    function c53(s, seed) {
      var h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
      for (var i = 0; i < s.length; i++) {
        var ch = s.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
      }
      h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
      h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
      return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
    }
    return c53(str, 7) + c53(str, 1337);
  }
  var unsafeUid = "anon";
  try {
    var _u = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
    if (_u && _u.id) unsafeUid = String(_u.id);
  } catch (e) {}
  function sign(json) { return hash(SALT + "|" + unsafeUid + "|" + json + "|" + SEASON); }
  function pack(obj) { var j = JSON.stringify(obj); return sign(j) + "|" + j; }
  var tampered = false;  // сохранение изменено вручную
  function unpack(raw) {
    if (!raw) return null;
    if (raw.charAt(0) === "{") { wasReset = true; return null; }  // старый формат без подписи
    var i = raw.indexOf("|");
    if (i < 0) { tampered = true; return null; }
    var sig = raw.slice(0, i), j = raw.slice(i + 1);
    if (sig !== sign(j)) {
      // подпись другого сезона/аккаунта — это не взлом, просто сброс
      try { var d0 = JSON.parse(j); if (d0 && d0.season !== SEASON) { wasReset = true; return null; } } catch (e) {}
      tampered = true; return null;
    }
    try { return JSON.parse(j); } catch (e) { tampered = true; return null; }
  }
  // проверка значений: ничего невозможного в сохранении
  function sane(d) {
    function num(v, lo, hi) { return typeof v === "number" && isFinite(v) && v >= lo && v <= hi; }
    function levels(o, ids, hi) {
      if (!o || typeof o !== "object") return false;
      for (var k in o) { if (ids.indexOf(k) < 0 || !num(o[k], 0, hi) || o[k] % 1) return false; }
      return true;
    }
    if (!num(d.bal, 0, MAX) || !num(d.taps, 0, 1e12)) return false;
    if (!num(d.bank, 0, 2) || d.bank % 1) return false;
    if (!num(d.rating, 300, 900)) return false;
    if (!levels(d.lv, UPGRADES.map(function (u) { return u.id; }), 10000)) return false;
    if (!levels(d.biz, BUSINESSES.map(function (b) { return b.id; }), 10000)) return false;
    var skinIds = SKINS.map(function (x) { return x.id; });
    if (!Array.isArray(d.skins) || d.skins.some(function (x) { return skinIds.indexOf(x) < 0; })) return false;
    if (skinIds.indexOf(d.skin) < 0 || d.skins.indexOf(d.skin) < 0) return false;
    if (d.stk && (!num(d.stk.sh, 0, MAX * 100) || !num(d.stk.avg, 0, MAX * 100))) return false;
    if (d.loan && (!num(d.loan.due, 0, MAX * 100) || !num(d.loan.left, 0, 100) || !num(d.loan.pay, 0, MAX * 100))) return false;
    return true;
  }

  var BANKS = [
    { id: "sbyr",  name: "SbyrBank", logo: "S",   c1: "#21a038", c2: "#0d7a2b", fg: "#fff",    ink: "#21a038",
      mult: 1,  tap: 1, need: 0,   rating: 0,   desc: "Стартовый банк · доход ×1" },
    { id: "fbank", name: "FBank",    logo: "F",   c1: "#ffdd2d", c2: "#f2b600", fg: "#151515", ink: "#e0a800",
      mult: 3,  tap: 2, need: 25e6, rating: 550, desc: "Жёлтый и дерзкий · доход ×3, тап ×2" },
    { id: "ftb",   name: "ФТБ",      logo: "ФТБ", c1: "#2a5bf0", c2: "#0a2896", fg: "#fff",    ink: "#3b6cf6",
      mult: 10, tap: 5, need: 2e9,  rating: 700, desc: "Большой синий · доход ×10, тап ×5" }
  ];

  var SKINS = [
    { id: "classic",  name: "Классика",   price: 0,     bonus: 1,    bg: null, fg: null, desc: "Цвет твоего банка" },
    { id: "gold",     name: "Золотая",    price: 5e4,   bonus: 1.1,  bg: "linear-gradient(135deg,#fbe7a1 0%,#d9a91a 45%,#9c7000 100%)", fg: "#3b2a00" },
    { id: "platinum", name: "Платиновая", price: 5e5,   bonus: 1.25, bg: "linear-gradient(135deg,#ffffff 0%,#c3cbd4 50%,#7f8a96 100%)", fg: "#1c232b" },
    { id: "neon",     name: "Неон",       price: 2.5e6, bonus: 1.5,  bg: "linear-gradient(135deg,#ff2bd6 0%,#7b2bff 50%,#00e5ff 100%)", fg: "#ffffff" },
    { id: "black",    name: "Black",      price: 1e7,   bonus: 2,    bg: "linear-gradient(135deg,#3d3d3d 0%,#121212 55%,#000 100%)",  fg: "#e9c46a" },
    { id: "logovo",   name: "Логово",     price: 5e7,   bonus: 3,    bg: "linear-gradient(135deg,#ffb163 0%,#f97316 50%,#7c2d12 100%)", fg: "#ffffff", wolf: true }
  ];

  /* фото вместо эмодзи: файл img/b/<id>.jpg (если фото ещё нет — эмодзи) */
  var PHOTOS = "";
  var HAS = {};
  PHOTOS.split(" ").forEach(function (k) { if (k) HAS[k] = 1; });
  function pic(key, emoji) {
    return HAS[key] ? '<img src="img/b/' + key + '.jpg" alt="" decoding="async">' : emoji;
  }

  var UPGRADES = [
    { id: "cashback", ico: "💳", name: "Кэшбэк-карта", desc: "+1 ₽ за тап",   type: "tap", base: 15,   val: 1 },
    { id: "vklad",    ico: "📈", name: "Вклад",        desc: "+1 ₽/сек",      type: "sec", base: 60,   val: 1 },
    { id: "zarplata", ico: "💼", name: "Зарплата",     desc: "+5 ₽/сек",      type: "sec", base: 350,  val: 5 },
    { id: "ipoteka",  ico: "🏠", name: "Ипотека",      desc: "+25 ₽/сек",     type: "sec", base: 1800, val: 25 },
    { id: "biznes",   ico: "🏢", name: "Свой бизнес",  desc: "+120 ₽/сек",    type: "sec", base: 9000, val: 120 }
  ];

  var BUSINESSES = [
    { id: "taxi_msk",    ico: "🚕", name: "Таксопарк",      loc: "Москва",              base: 500,   val: 15 },
    { id: "cafe_spb",    ico: "☕", name: "Кафе",           loc: "Санкт-Петербург",     base: 2500,  val: 50 },
    { id: "pizza_kzn",   ico: "🍕", name: "Пиццерия",       loc: "Казань",              base: 12000, val: 180 },
    { id: "hotel_schi",  ico: "🏖", name: "Отель",          loc: "Сочи",                base: 6e4,   val: 700 },
    { id: "avto_fleet",  ico: "🚐", name: "Автопарк",       loc: "Екатеринбург",        base: 1.6e5, val: 1600 },
    { id: "wine_tbi",    ico: "🍷", name: "Винодельня",     loc: "Тбилиси",             base: 4e5,   val: 4000 },
    { id: "resort_bali", ico: "🏝", name: "Курорт",         loc: "Бали",                base: 2e6,   val: 18000 },
    { id: "mall_baku",   ico: "🏬", name: "Торговый центр", loc: "Баку",                base: 9e6,   val: 80000 },
    { id: "tower_dxb",   ico: "🏙", name: "Небоскрёб",      loc: "Дубай",               base: 4e7,   val: 350000 },
    { id: "startup_sv",  ico: "🚀", name: "IT-стартап",     loc: "Силиконовая долина",  base: 2e8,   val: 1600000 }
  ];

  var LOAN_OFFERS = [
    { name: "Мини",     part: 0.25, n: 6 },
    { name: "Стандарт", part: 0.6,  n: 12 },
    { name: "Максимум", part: 1,    n: 18 }
  ];

  /* биржа: генератор случайных компаний */
  var CO_PRE = ["Кибер", "Нео", "Гипер", "Мега", "Крипто", "Эко", "Турбо", "Квант", "Альфа",
                "Урал", "Волго", "Байкал", "Сиб", "Нево", "Логово", "Росс"];
  var CO_SUF = [
    { n: "тех", i: "💻" }, { n: "нефть", i: "🛢" }, { n: "газ", i: "🔥" }, { n: "софт", i: "🖥" },
    { n: "моторс", i: "🚗" }, { n: "фуд", i: "🍔" }, { n: "медиа", i: "📺" }, { n: "строй", i: "🏗" },
    { n: "агро", i: "🌾" }, { n: "транс", i: "🚆" }, { n: "финанс", i: "💹" }, { n: "лабс", i: "🧪" },
    { n: "энерго", i: "⚡" }, { n: "робот", i: "🤖" }, { n: "майнинг", i: "⛏" }, { n: "космос", i: "🚀" }
  ];
  var CO_TRAITS = [
    { t: "Надёжная",    vol: 0.012 },
    { t: "Обычная",     vol: 0.025 },
    { t: "Рискованная", vol: 0.045 },
    { t: "Безумная",    vol: 0.08 }
  ];
  var NEWS_UP = ["Подписан крупный контракт", "Отчёт лучше ожиданий", "Инвесторы скупают акции",
                 "Запущен новый продукт", "Компания выходит на рынок Дубая"];
  var NEWS_DN = ["Скандал с директором", "Отчёт хуже ожиданий", "Проверка налоговой",
                 "Сбой на производстве", "Крупный клиент ушёл к конкурентам"];
  var TR = { а:"A",б:"B",в:"V",г:"G",д:"D",е:"E",ё:"E",ж:"Z",з:"Z",и:"I",й:"Y",к:"K",л:"L",м:"M",н:"N",о:"O",п:"P",
             р:"R",с:"S",т:"T",у:"U",ф:"F",х:"H",ц:"C",ч:"C",ш:"S",щ:"S",ы:"Y",э:"E",ю:"U",я:"Y",ь:"",ъ:"" };
  function lat(s) {
    return s.toLowerCase().split("").map(function (c) { return TR[c] !== undefined ? TR[c] : ""; }).join("");
  }

  /* ════════ СОСТОЯНИЕ ════════ */
  function fresh() {
    return {
      v: 2, season: SEASON, ts: now(), bal: 0, taps: 0, lv: {}, biz: {}, bank: 0,
      skin: "classic", skins: ["classic"], rating: 500, loan: null, loansDone: 0,
      stk: { sh: 0, avg: 0 }, co: null, notifs: [], unread: 0
    };
  }
  var S = fresh();

  var wasReset = false;   // у игрока был прогресс старого сезона — он обнулён
  function parse(raw) {
    var d = unpack(raw);
    if (!d) return null;
    if (d.v !== 2) return null;
    if (d.season !== SEASON) { wasReset = true; return null; }
    if (!sane(d)) { tampered = true; return null; }
    return d;
  }
  function merge(d) {
    var f = fresh();
    for (var k in f) if (d[k] !== undefined && d[k] !== null) f[k] = d[k];
    if (d.loan) f.loan = d.loan;
    return f;
  }
  var migrated = false;
  function loadLocal() {
    var d = null;
    try { d = parse(localStorage.getItem(SAVE_KEY)); } catch (e) {}
    if (d) return merge(d);
    // прогресс 1.0 больше не переносится — новый сезон для всех
    try {
      if (localStorage.getItem(OLD_KEY)) { wasReset = true; localStorage.removeItem(OLD_KEY); }
    } catch (e) {}
    return null;
  }

  /* облако Telegram: прогресс общий на телефоне и ПК */
  var cloud = null;
  try {
    if (tg && tg.CloudStorage && typeof tg.isVersionAtLeast === "function" && tg.isVersionAtLeast("6.9")) {
      cloud = tg.CloudStorage;
    }
  } catch (e) {}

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
  function compact() {
    var c = {};
    for (var k in S) if (k !== "notifs") c[k] = S[k];
    c.notifs = [];
    var s = pack(c);
    if (s.length > 4000 && c.co) {
      c.co = Object.assign({}, c.co, { hist: c.co.hist.slice(-8) });
      s = pack(c);
    }
    return s;
  }
  var lastCloud = 0;
  function save(force) {
    if (!ready) return;
    S.ts = now();
    S.bal = capBal(S.bal);
    try { localStorage.setItem(SAVE_KEY, pack(S)); } catch (e) {}
    if (cloud && (force || now() - lastCloud > 15000)) {
      lastCloud = now();
      try { cloud.setItem(SAVE_KEY, compact(), function () {}); } catch (e) {}
    }
  }

  /* ════════ ЭКОНОМИКА ════════ */
  function bank() { return BANKS[S.bank] || BANKS[0]; }
  function skin() {
    for (var i = 0; i < SKINS.length; i++) if (SKINS[i].id === S.skin) return SKINS[i];
    return SKINS[0];
  }
  function lvl(id) { return S.lv[id] || 0; }
  function cost(u) { return Math.ceil(u.base * Math.pow(1.55, lvl(u.id))); }
  function bizLvl(id) { return S.biz[id] || 0; }
  function bizCost(b) { return Math.ceil(b.base * Math.pow(1.6, bizLvl(b.id))); }

  function tapPower() {
    var p = 1;
    UPGRADES.forEach(function (u) { if (u.type === "tap") p += u.val * lvl(u.id); });
    return Math.max(1, Math.floor(p * bank().tap * skin().bonus));
  }
  function perSec() {
    var s = 0;
    UPGRADES.forEach(function (u) { if (u.type === "sec") s += u.val * lvl(u.id); });
    BUSINESSES.forEach(function (b) { s += b.val * bizLvl(b.id); });
    return s * bank().mult;
  }

  /* ════════ PUSH-УВЕДОМЛЕНИЯ ════════ */
  var ICONS = { "in": "💰", out: "💸", warn: "⚠️", info: "🔔", stock: "📈", loan: "🏦" };
  var elPushes = $("pushes");
  var sheetOpen = false;

  function gameOpen() {
    var g = $("view-game");
    return !!(g && g.classList.contains("is-active")) && !document.hidden;
  }

  function notify(kind, title, text) {
    S.notifs.unshift({ k: kind, t: title, x: text || "", at: now() });
    if (S.notifs.length > 40) S.notifs.length = 40;
    if (!sheetOpen) S.unread = Math.min(99, (S.unread || 0) + 1);
    updateBell();
    if (gameOpen()) showPush(kind, title, text);
    if (sheetOpen) renderSheet();
  }

  function showPush(kind, title, text) {
    if (!elPushes) return;
    var el = document.createElement("div");
    el.className = "push push-" + kind;
    el.innerHTML =
      '<span class="push-ico">' + (ICONS[kind] || "🔔") + "</span>" +
      '<span class="push-body"><span class="push-head"><b>' + bank().name + "</b><i>сейчас</i></span>" +
      "<strong>" + title + "</strong>" + (text ? "<small>" + text + "</small>" : "") + "</span>";
    el.addEventListener("click", function () { el.remove(); });
    elPushes.insertBefore(el, elPushes.firstChild);
    while (elPushes.children.length > 3) elPushes.removeChild(elPushes.lastChild);
    requestAnimationFrame(function () { el.classList.add("in"); });
    setTimeout(function () {
      el.classList.remove("in");
      setTimeout(function () { el.remove(); }, 300);
    }, 3800);
  }

  var elBellN = $("bellN");
  function updateBell() {
    if (!elBellN) return;
    elBellN.hidden = !S.unread;
    elBellN.textContent = S.unread > 9 ? "9+" : S.unread;
  }

  function ago(t) {
    var s = Math.floor((now() - t) / 1000);
    if (s < 60) return "только что";
    if (s < 3600) return Math.floor(s / 60) + " мин назад";
    if (s < 86400) return Math.floor(s / 3600) + " ч назад";
    var d = new Date(t);
    return d.toLocaleDateString("ru-RU");
  }
  function renderSheet() {
    var list = $("notifList");
    if (!list) return;
    if (!S.notifs.length) {
      list.innerHTML = '<p class="empty">Пока уведомлений нет</p>';
      return;
    }
    list.innerHTML = S.notifs.map(function (n) {
      return '<div class="nrow push-' + n.k + '"><span class="push-ico">' + (ICONS[n.k] || "🔔") + "</span>" +
        '<span class="push-body"><span class="push-head"><b>' + n.t + "</b><i>" + ago(n.at) + "</i></span>" +
        (n.x ? "<small>" + n.x + "</small>" : "") + "</span></div>";
    }).join("");
  }
  function openSheet() {
    sheetOpen = true;
    S.unread = 0;
    updateBell();
    renderSheet();
    $("notifSheet").hidden = false;
    haptic("impact");
  }
  function closeSheet() {
    sheetOpen = false;
    $("notifSheet").hidden = true;
  }

  /* ════════ КРЕДИТЫ + РЕЙТИНГ ════════ */
  function ratingInfo(r) {
    if (r < 450) return { t: "Плохой", c: "#ef4444" };
    if (r < 600) return { t: "Средний", c: "#f59e0b" };
    if (r < 750) return { t: "Хороший", c: "#22c55e" };
    return { t: "Отличный", c: "#3b82f6" };
  }
  function addRating(d) { S.rating = clamp(Math.round(S.rating + d), 300, 900); }
  function loanLimit() {
    var inc = Math.max(perSec(), tapPower() * 2, 5);
    var k = Math.pow(S.rating / 500, 2);
    return Math.max(1000, Math.round((inc * 300 + S.bal * 0.5) * k / 100) * 100);
  }
  function loanRate() {
    // 300 → 35%, 900 → 5%
    return clamp(0.35 - ((S.rating - 300) / 600) * 0.3, 0.05, 0.35);
  }
  function offer(o) {
    var amt = Math.max(500, Math.round(loanLimit() * o.part / 100) * 100);
    var rate = loanRate();
    var total = Math.ceil(amt * (1 + rate));
    return { amt: amt, rate: rate, total: total, n: o.n, pay: Math.ceil(total / o.n) };
  }
  function takeLoan(i) {
    if (S.loan) return;
    var o = offer(LOAN_OFFERS[i]);
    S.loan = { amt: o.amt, total: o.total, due: o.total, pay: o.pay, n: o.n, left: o.n, next: LOAN_EVERY, missed: 0 };
    S.bal += o.amt;
    haptic("success");
    notify("loan", "Кредит одобрен · +" + fmt(o.amt) + " ₽",
      "Ставка " + Math.round(o.rate * 100) + "% · " + o.n + " платежей по " + fmt(o.pay) + " ₽");
    save(true);
  }
  function closeLoan(early) {
    S.loan = null;
    S.loansDone++;
    addRating(early ? 40 : 25);
    haptic("success");
    notify("loan", "Кредит закрыт 🎉", "Рейтинг вырос до " + S.rating + " · " + ratingInfo(S.rating).t);
  }
  function loanPayment() {
    var L = S.loan;
    L.next = LOAN_EVERY;
    var pay = Math.min(L.pay, L.due);
    if (S.bal >= pay) {
      S.bal -= pay;
      L.due -= pay;
      L.left = Math.max(0, L.left - 1);
      L.missed = 0;
      addRating(3);
      notify("out", "Списание по кредиту −" + fmt(pay) + " ₽",
        "Осталось " + fmt(L.due) + " ₽ · баланс " + fmt(S.bal) + " ₽");
      if (L.due <= 0 || L.left <= 0) closeLoan(false);
    } else {
      var fine = Math.ceil(pay * 0.1);
      L.due += fine;
      L.missed++;
      addRating(-30);
      haptic("warning");
      notify("warn", "Просрочка платежа!", "Штраф +" + fmt(fine) + " ₽ · рейтинг −30 (" + S.rating + ")");
      if (L.missed >= 3) collectors();
    }
  }
  function collectors() {
    var L = S.loan;
    var victim = null;
    for (var i = BUSINESSES.length - 1; i >= 0; i--) {
      if (bizLvl(BUSINESSES[i].id) > 0) { victim = BUSINESSES[i]; break; }
    }
    addRating(-50);
    if (victim) {
      S.biz[victim.id]--;
      var v = Math.floor(victim.base * Math.pow(1.6, bizLvl(victim.id)) * 0.5);
      L.due = Math.max(0, L.due - v);
      notify("warn", "Коллекторы забрали бизнес 😈",
        victim.ico + " " + victim.name + " −1 ур. в счёт долга (−" + fmt(v) + " ₽ долга)");
    } else {
      var take = Math.floor(S.bal);
      S.bal = 0;
      L.due = Math.max(0, L.due - take);
      notify("warn", "Коллекторы списали весь баланс 😈", "−" + fmt(take) + " ₽ в счёт долга");
    }
    L.missed = 0;
    haptic("error");
    if (L.due <= 0) { S.loan = null; notify("loan", "Долг погашен коллекторами", "Рейтинг: " + S.rating); }
  }
  function repayLoan() {
    if (!S.loan || S.bal < S.loan.due) return;
    var d = S.loan.due;
    S.bal -= d;
    notify("out", "Досрочное погашение −" + fmt(d) + " ₽", "Спасибо, что выбираете " + bank().name + "!");
    closeLoan(true);
    save(true);
  }

  /* ════════ БИРЖА ════════ */
  function newCompany() {
    var pre = pick(CO_PRE), suf = pick(CO_SUF), tr = pick(CO_TRAITS);
    var base = Math.max(10, perSec() * rnd(1, 4)) * rnd(0.7, 1.3);
    base = Math.round(base * 100) / 100;
    return {
      name: pre + suf.n, ico: suf.i,
      tk: (lat(pre).slice(0, 2) + lat(suf.n).slice(0, 2)).toUpperCase(),
      tr: tr.t, vol: tr.vol, drift: rnd(-0.004, 0.006),
      price: base, start: base, hist: [base], born: now()
    };
  }
  function stockTick() {
    var c = S.co;
    if (!c) return;
    if (Math.random() < 0.1) c.drift = rnd(-0.006, 0.007);
    var r = (Math.random() * 2 - 1) * c.vol + c.drift;
    if (Math.random() < 0.025) {
      var up = Math.random() < 0.5;
      var j = rnd(0.12, 0.35);
      r += up ? j : -j;
      if (gameOpen()) {
        notify("stock", "Новости: " + c.name + " " + (up ? "▲ +" : "▼ −") + Math.round(j * 100) + "%",
          pick(up ? NEWS_UP : NEWS_DN));
      }
    }
    c.price = Math.max(0.5, Math.round(c.price * (1 + r) * 100) / 100);
    c.hist.push(c.price);
    if (c.hist.length > 60) c.hist.shift();
  }
  function rotateCompany() {
    var c = S.co;
    if (c && S.stk.sh > 0) {
      var g = S.stk.sh * c.price;
      S.bal += g;
      notify("stock", c.name + " ушла с биржи",
        "Акции ×" + fmt(S.stk.sh) + " проданы автоматически: +" + fmt(g) + " ₽");
    }
    S.stk = { sh: 0, avg: 0 };
    S.co = newCompany();
    notify("stock", "На бирже новая компания",
      S.co.ico + " " + S.co.name + " (" + S.co.tk + ") · " + S.co.tr + " · " + price(S.co.price) + " ₽");
  }
  function buy(n) {
    var c = S.co;
    if (!c) return;
    if (n === "max") n = Math.floor(S.bal / c.price);
    n = +n;
    var sum = n * c.price;
    if (n < 1 || sum > S.bal) return;
    S.stk.avg = (S.stk.avg * S.stk.sh + sum) / (S.stk.sh + n);
    S.stk.sh += n;
    S.bal -= sum;
    haptic("success");
    notify("out", "Покупка акций " + c.tk + " −" + fmt(sum) + " ₽", "×" + fmt(n) + " по " + price(c.price) + " ₽");
    save();
  }
  function sell(which) {
    var c = S.co;
    if (!c || S.stk.sh < 1) return;
    var n = which === "all" ? S.stk.sh : Math.ceil(S.stk.sh / 2);
    var sum = n * c.price;
    var pl = (c.price - S.stk.avg) * n;
    S.stk.sh -= n;
    if (!S.stk.sh) S.stk.avg = 0;
    S.bal += sum;
    haptic("success");
    notify("in", "Продажа акций " + c.tk + " +" + fmt(sum) + " ₽",
      "×" + fmt(n) + " · " + (pl >= 0 ? "прибыль +" : "убыток −") + fmt(pl) + " ₽");
    save();
  }
  function drawChart() {
    var cv = $("stChart");
    if (!cv || !S.co) return;
    var w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    var dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    var ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var d = S.co.hist;
    if (d.length < 2) return;
    var mn = Math.min.apply(null, d), mx = Math.max.apply(null, d);
    if (mx - mn < 1e-6) { mx += 1; mn -= 1; }
    var up = d[d.length - 1] >= S.co.start;
    var col = up ? "#22c55e" : "#ef4444";
    function X(i) { return (i / (d.length - 1)) * w; }
    function Y(v) { return h - 6 - ((v - mn) / (mx - mn)) * (h - 12); }
    ctx.beginPath();
    d.forEach(function (v, i) { if (i) ctx.lineTo(X(i), Y(v)); else ctx.moveTo(X(i), Y(v)); });
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineJoin = "round"; ctx.stroke();
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath();
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, up ? "rgba(34,197,94,.25)" : "rgba(239,68,68,.25)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g; ctx.fill();
    // линия цены открытия
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(140,145,156,.5)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, Y(S.co.start)); ctx.lineTo(w, Y(S.co.start)); ctx.stroke();
    ctx.setLineDash([]);
  }

  /* ════════ ПЕРЕХОД МЕЖДУ БАНКАМИ (престиж) ════════ */
  function nextBank() { return BANKS[S.bank + 1] || null; }
  function canMove() {
    var nb = nextBank();
    return !!nb && S.bal >= nb.need && S.rating >= nb.rating && !S.loan;
  }
  function askConfirm(msg, cb) {
    try {
      if (tg && typeof tg.showConfirm === "function" && tg.isVersionAtLeast && tg.isVersionAtLeast("6.2")) {
        tg.showConfirm(msg, cb);
        return;
      }
    } catch (e) {}
    cb(window.confirm(msg));
  }
  function moveBank() {
    if (!canMove()) return;
    var nb = nextBank();
    askConfirm("Перейти в " + nb.name + "? Баланс, апгрейды, бизнесы и акции обнулятся. Скины и рейтинг останутся.", function (ok) {
      if (!ok) return;
      S.bank++;
      S.bal = 0; S.lv = {}; S.biz = {}; S.stk = { sh: 0, avg: 0 };
      S.co = newCompany();
      applyBank();
      haptic("success");
      notify("info", "Добро пожаловать в " + nb.name + "! 🎉", nb.desc + ". Скины и рейтинг сохранены.");
      save(true);
      refresh(true);
    });
  }
  function applyBank() {
    var b = bank(), v = document.documentElement;
    v.style.setProperty("--bank", b.c1);
    v.style.setProperty("--bank2", b.c2);
    v.style.setProperty("--bankfg", b.fg);
    v.style.setProperty("--bankink", b.ink);
    $("gLogo").textContent = b.logo;
    $("gLogo").classList.toggle("is-long", b.logo.length > 1);
    $("gBankName").textContent = b.name;
    $("gBankSub").textContent = "Банк " + (S.bank + 1) + " из 3 · " + b.desc.split(" · ")[1];
    applySkin();
  }
  function applySkin() {
    var b = bank(), s = skin(), card = $("tapBtn");
    if (!card) return;
    card.style.setProperty("--c-bg", s.bg || "linear-gradient(135deg," + b.c1 + " 0%," + b.c2 + " 100%)");
    card.style.setProperty("--c-fg", s.fg || b.fg);
    $("tcBank").textContent = b.name;
    $("tcSkin").textContent = s.name;
    $("tcWolf").hidden = !s.wolf;
  }

  /* ════════ ПАНЕЛИ ════════ */
  function q(root, sel) { return root.querySelector(sel); }
  function setV(root, key, txt) {
    var el = root.querySelector('[data-v="' + key + '"]');
    if (el && el.textContent !== txt) el.textContent = txt;
    return el;
  }

  var P = {};

  /* апгрейды */
  P.upg = {
    sig: function () { return "1"; },
    build: function (el) {
      el.innerHTML = '<div class="upgrades">' + UPGRADES.map(function (u) {
        return '<button class="upg" data-act="upg" data-arg="' + u.id + '">' +
          '<span class="upg-ico">' + pic(u.id, u.ico) + '</span><span class="upg-body"><strong>' + u.name +
          "</strong><small>" + u.desc + (u.type === "sec" && bank().mult > 1 ? " ×" + bank().mult : "") +
          '</small></span><span class="upg-buy"><span class="upg-cost"></span><span class="upg-lvl"></span></span></button>';
      }).join("") + "</div>";
    },
    update: function (el) {
      UPGRADES.forEach(function (u) {
        var b = q(el, '[data-arg="' + u.id + '"]');
        if (!b) return;
        var c = cost(u);
        b.disabled = S.bal < c;
        q(b, ".upg-cost").textContent = short(c) + " ₽";
        q(b, ".upg-lvl").textContent = "ур. " + lvl(u.id);
      });
    }
  };

  /* бизнесы */
  P.biz = {
    sig: function () { return "b" + S.bank; },
    build: function (el) {
      el.innerHTML = '<div class="upgrades">' + BUSINESSES.map(function (b) {
        return '<button class="upg biz" data-act="biz" data-arg="' + b.id + '">' +
          '<span class="upg-ico">' + pic(b.id, b.ico) + '</span><span class="upg-body"><strong>' + b.name +
          "</strong><small>📍 " + b.loc + " · +" + short(b.val * bank().mult) + ' ₽/сек</small></span>' +
          '<span class="upg-buy"><span class="upg-cost"></span><span class="upg-lvl"></span></span></button>';
      }).join("") + '</div><p class="biz-note" data-v="note"></p>';
    },
    update: function (el) {
      var open = 0, inc = 0;
      BUSINESSES.forEach(function (b) {
        var btn = q(el, '[data-arg="' + b.id + '"]');
        if (!btn) return;
        var lv = bizLvl(b.id), c = bizCost(b);
        if (lv) { open++; inc += b.val * lv; }
        btn.disabled = S.bal < c;
        btn.classList.toggle("biz-open", lv > 0);
        q(btn, ".upg-cost").textContent = short(c) + " ₽";
        q(btn, ".upg-lvl").textContent = lv ? "ур. " + lv : "не открыт";
      });
      setV(el, "note", "Открыто бизнесов: " + open + " из " + BUSINESSES.length +
        " · доход: +" + short(inc * bank().mult) + " ₽/сек");
    }
  };

  /* биржа */
  P.stock = {
    sig: function () { return S.co ? S.co.born + ":" + S.co.name : "none"; },
    build: function (el) {
      var c = S.co;
      el.innerHTML =
        '<div class="card stock">' +
          '<div class="st-head"><span class="st-ico">' + c.ico + '</span>' +
            '<div class="st-name"><b>' + c.name + "</b><small>" + c.tk + " · " + c.tr + "</small></div>" +
            '<div class="st-price"><b data-v="price"></b><small data-v="chg"></small></div></div>' +
          '<canvas class="st-chart" id="stChart"></canvas>' +
          '<div class="st-timer">🔄 Новая компания через <b data-v="timer"></b></div>' +
        "</div>" +
        '<div class="card kvs">' +
          '<div class="kv"><span>В портфеле</span><b data-v="sh"></b></div>' +
          '<div class="kv"><span>Средняя цена</span><b data-v="avg"></b></div>' +
          '<div class="kv"><span>Стоимость</span><b data-v="val"></b></div>' +
          '<div class="kv"><span>Прибыль</span><b data-v="pl"></b></div>' +
        "</div>" +
        '<div class="st-btns">' +
          '<button class="sbtn" data-act="buy" data-arg="1">+1</button>' +
          '<button class="sbtn" data-act="buy" data-arg="10">+10</button>' +
          '<button class="sbtn" data-act="buy" data-arg="100">+100</button>' +
          '<button class="sbtn" data-act="buy" data-arg="max">MAX</button>' +
        "</div>" +
        '<div class="st-btns two">' +
          '<button class="sbtn sell" data-act="sell" data-arg="half">Продать ½</button>' +
          '<button class="sbtn sell" data-act="sell" data-arg="all">Продать всё</button>' +
        "</div>" +
        '<p class="biz-note">Каждые 3 минуты на бирже появляется новая случайная компания. ' +
        "Акции старой продаются автоматически по текущей цене.</p>";
    },
    update: function (el) {
      var c = S.co;
      var ch = (c.price - c.start) / c.start * 100;
      setV(el, "price", price(c.price) + " ₽");
      var chEl = setV(el, "chg", (ch >= 0 ? "▲ +" : "▼ −") + Math.abs(ch).toFixed(1).replace(".", ",") + "%");
      chEl.className = ch >= 0 ? "up" : "down";
      setV(el, "timer", mmss(STOCK_LIFE - (now() - c.born) / 1000));
      setV(el, "sh", fmt(S.stk.sh) + " шт");
      setV(el, "avg", S.stk.sh ? price(S.stk.avg) + " ₽" : "—");
      setV(el, "val", fmt(S.stk.sh * c.price) + " ₽");
      var pl = (c.price - S.stk.avg) * S.stk.sh;
      var plEl = setV(el, "pl", S.stk.sh ? (pl >= 0 ? "+" : "−") + fmt(pl) + " ₽" : "—");
      plEl.className = !S.stk.sh ? "" : pl >= 0 ? "up" : "down";
      el.querySelectorAll('[data-act="buy"]').forEach(function (b) {
        var n = b.dataset.arg === "max" ? 1 : +b.dataset.arg;
        b.disabled = S.bal < n * c.price;
      });
      el.querySelectorAll('[data-act="sell"]').forEach(function (b) { b.disabled = S.stk.sh < 1; });
      drawChart();
    }
  };

  /* кредиты */
  function ratingCard() {
    return '<div class="card rating">' +
      '<div class="rt-top"><span>Кредитный рейтинг</span><b data-v="rating"></b></div>' +
      '<div class="rt-bar"><i data-v="ratebar"></i></div>' +
      '<div class="rt-foot"><span class="rt-lbl" data-v="ratelbl"></span><span data-v="ratehint"></span></div>' +
      "</div>";
  }
  function updRating(el) {
    var ri = ratingInfo(S.rating);
    setV(el, "rating", String(S.rating));
    var bar = el.querySelector('[data-v="ratebar"]');
    if (bar) { bar.style.width = ((S.rating - 300) / 600 * 100) + "%"; bar.style.background = ri.c; }
    var l = setV(el, "ratelbl", ri.t);
    if (l) l.style.color = ri.c;
    setV(el, "ratehint", "ставка от " + Math.round(loanRate() * 100) + "%");
  }
  P.loan = {
    sig: function () { return S.loan ? "L" : "N"; },
    build: function (el) {
      if (S.loan) {
        el.innerHTML = ratingCard() +
          '<div class="card kvs">' +
            '<div class="kv"><span>Осталось выплатить</span><b data-v="due"></b></div>' +
            '<div class="kv"><span>Платёж</span><b data-v="pay"></b></div>' +
            '<div class="kv"><span>Платежей осталось</span><b data-v="left"></b></div>' +
            '<div class="kv"><span>Следующее списание</span><b data-v="next"></b></div>' +
            '<div class="kv"><span>Просрочек подряд</span><b data-v="missed"></b></div>' +
            '<div class="rt-bar"><i data-v="loanbar" style="background:var(--bank)"></i></div>' +
          "</div>" +
          '<button class="btn btn-bank" data-act="repay">Погасить досрочно · <span data-v="repay"></span></button>' +
          '<p class="biz-note">Досрочное погашение: рейтинг +40. Просрочка: штраф 10% и рейтинг −30. ' +
          "3 просрочки подряд — приходят коллекторы.</p>";
      } else {
        el.innerHTML = ratingCard() +
          '<div class="group">' + LOAN_OFFERS.map(function (o, i) {
            return '<button class="row" data-act="loan" data-arg="' + i + '">' +
              '<span class="ri" style="background:var(--bank);color:var(--bankfg)">🏦</span>' +
              '<span class="rt"><b>' + o.name + ' · <span data-v="o' + i + 'amt"></span></b>' +
              '<small data-v="o' + i + 'info"></small></span><span class="chev">›</span></button>';
          }).join("") + "</div>" +
          '<p class="biz-note">Сумма зависит от дохода и рейтинга. Платёж списывается каждые 10 сек, ' +
          "пока игра открыта. Платишь вовремя — рейтинг растёт.</p>";
      }
    },
    update: function (el) {
      updRating(el);
      if (S.loan) {
        var L = S.loan;
        setV(el, "due", fmt(L.due) + " ₽");
        setV(el, "pay", fmt(Math.min(L.pay, L.due)) + " ₽");
        setV(el, "left", L.left + " из " + L.n);
        setV(el, "next", L.next + " сек");
        var m = setV(el, "missed", String(L.missed));
        if (m) m.className = L.missed ? "down" : "";
        var bar = el.querySelector('[data-v="loanbar"]');
        if (bar) bar.style.width = clamp((1 - L.due / L.total) * 100, 0, 100) + "%";
        setV(el, "repay", fmt(L.due) + " ₽");
        var rb = el.querySelector('[data-act="repay"]');
        if (rb) rb.disabled = S.bal < L.due;
      } else {
        LOAN_OFFERS.forEach(function (o, i) {
          var of = offer(o);
          setV(el, "o" + i + "amt", short(of.amt) + " ₽");
          setV(el, "o" + i + "info", "ставка " + Math.round(of.rate * 100) + "% · " + of.n + " × " + short(of.pay) + " ₽");
        });
      }
    }
  };

  /* скины */
  P.skin = {
    sig: function () { return S.skins.join(",") + "|" + S.skin + "|" + S.bank; },
    build: function (el) {
      var b = bank();
      el.innerHTML = '<div class="skins">' + SKINS.map(function (s) {
        var own = S.skins.indexOf(s.id) >= 0, on = S.skin === s.id;
        var bg = s.bg || "linear-gradient(135deg," + b.c1 + "," + b.c2 + ")";
        return '<button class="skin' + (on ? " is-on" : "") + '" data-act="skin" data-arg="' + s.id + '" data-price="' + (own ? 0 : s.price) + '">' +
          '<span class="skin-prev" style="background:' + bg + ";color:" + (s.fg || b.fg) + '">' +
          (s.wolf ? '<i class="skin-wolf">🐺</i>' : "") + "<span>₽</span></span>" +
          "<b>" + s.name + "</b><small>" + (s.bonus > 1 ? "+" + Math.round((s.bonus - 1) * 100) + "% к тапу" : (s.desc || "")) + "</small>" +
          "<em>" + (on ? "✓ Выбран" : own ? "Выбрать" : short(s.price) + " ₽") + "</em></button>";
      }).join("") + "</div>" +
      '<p class="biz-note">Скины остаются навсегда — даже после перехода в другой банк.</p>';
    },
    update: function (el) {
      el.querySelectorAll(".skin").forEach(function (b) {
        b.disabled = S.bal < +b.dataset.price;
      });
    }
  };

  /* банки */
  P.bank = {
    sig: function () { return "k" + S.bank + (S.loan ? "L" : ""); },
    build: function (el) {
      var html = BANKS.map(function (b, i) {
        var st = i < S.bank ? "is-done" : i === S.bank ? "is-cur" : "is-lock";
        var tag = i < S.bank ? "Пройден" : i === S.bank ? "Ты здесь" : "Закрыт";
        return '<div class="bk ' + st + '" style="--bk:' + b.c1 + '">' +
          '<span class="bk-logo' + (b.logo.length > 1 ? " is-long" : "") + '" style="background:linear-gradient(135deg,' + b.c1 + "," + b.c2 + ");color:" + b.fg + '">' + b.logo + "</span>" +
          '<span class="bk-body"><b>' + (i + 1) + ". " + b.name + "</b><small>" + b.desc + "</small></span>" +
          '<span class="bk-tag">' + tag + "</span></div>";
      }).join("");
      var nb = nextBank();
      if (nb) {
        html += '<div class="card kvs">' +
          '<div class="req-title">Переход в ' + nb.name + "</div>" +
          '<div class="kv"><span>💰 Баланс</span><b data-v="rq-bal"></b></div>' +
          '<div class="kv"><span>📊 Кредитный рейтинг</span><b data-v="rq-rt"></b></div>' +
          '<div class="kv"><span>🏦 Без активного кредита</span><b data-v="rq-ln"></b></div>' +
          "</div>" +
          '<button class="btn btn-bank" data-act="move">Перейти в ' + nb.name + "</button>" +
          '<p class="biz-note">При переходе обнуляются баланс, апгрейды, бизнесы и акции. ' +
          "Скины и кредитный рейтинг остаются. Новый банк даёт множитель дохода навсегда.</p>";
      } else {
        html += '<div class="card top-bank">👑 Ты в самом большом банке.<br>Множитель ×10 — дальше только миллиарды.</div>';
      }
      el.innerHTML = html;
    },
    update: function (el) {
      var nb = nextBank();
      if (!nb) return;
      function mark(key, ok, txt) {
        var e = setV(el, key, (ok ? "✓ " : "✗ ") + txt);
        if (e) e.className = ok ? "up" : "down";
      }
      mark("rq-bal", S.bal >= nb.need, short(S.bal) + " / " + short(nb.need) + " ₽");
      mark("rq-rt", S.rating >= nb.rating, S.rating + " / " + nb.rating);
      mark("rq-ln", !S.loan, S.loan ? "есть кредит" : "нет");
      var b = el.querySelector('[data-act="move"]');
      if (b) b.disabled = !canMove();
    }
  };

  var curTab = "upg";
  var built = {};
  function refresh(force) {
    if (!ready) return;
    // шапка
    $("balance").textContent = fmt(S.bal);
    var ps = perSec();
    $("rate").textContent = "+" + short(tapPower()) + " ₽ за тап" + (ps > 0 ? " · +" + short(ps) + " ₽/сек" : "");
    var ri = ratingInfo(S.rating);
    var rp = $("ratingPill");
    rp.textContent = "⭐ Рейтинг " + S.rating;
    rp.style.color = ri.c;
    $("loanPill").hidden = !S.loan;
    if (S.loan) $("loanPill").textContent = "🏦 Долг " + short(S.loan.due) + " ₽";
    $("skinPill").textContent = skin().bonus > 1 ? "💳 Скин +" + Math.round((skin().bonus - 1) * 100) + "%" : "💳 Классика";

    var p = P[curTab], el = $("p-" + curTab);
    if (!p || !el) return;
    var sig = p.sig();
    if (force || built[curTab] !== sig) { built[curTab] = sig; p.build(el); }
    p.update(el);
  }

  function setTab(t) {
    curTab = t;
    document.querySelectorAll(".gtab").forEach(function (b) {
      b.classList.toggle("is-active", b.dataset.gtab === t);
    });
    document.querySelectorAll(".gpanel").forEach(function (p) {
      p.hidden = p.id !== "p-" + t;
    });
    var sc = $("gScroll");
    if (sc) sc.scrollTop = 0;
    refresh(true);
  }

  /* действия (делегирование) */
  function act(a, arg) {
    if (a === "upg") {
      var u = UPGRADES.filter(function (x) { return x.id === arg; })[0];
      var c = cost(u);
      if (S.bal < c) return;
      S.bal -= c; S.lv[u.id] = lvl(u.id) + 1;
      haptic("success");
      notify("out", "Покупка −" + short(c) + " ₽", u.ico + " " + u.name + " → ур. " + S.lv[u.id]);
    } else if (a === "biz") {
      var b = BUSINESSES.filter(function (x) { return x.id === arg; })[0];
      var bc = bizCost(b);
      if (S.bal < bc) return;
      var first = !bizLvl(b.id);
      S.bal -= bc; S.biz[b.id] = bizLvl(b.id) + 1;
      haptic("success");
      notify("out", (first ? "Бизнес открыт · " : "Улучшение · ") + "−" + short(bc) + " ₽",
        b.ico + " " + b.name + " (" + b.loc + ") → ур. " + S.biz[b.id]);
    } else if (a === "buy") buy(arg);
    else if (a === "sell") sell(arg);
    else if (a === "loan") takeLoan(+arg);
    else if (a === "repay") repayLoan();
    else if (a === "move") { moveBank(); return; }
    else if (a === "skin") {
      var s = SKINS.filter(function (x) { return x.id === arg; })[0];
      if (S.skins.indexOf(s.id) < 0) {
        if (S.bal < s.price) return;
        S.bal -= s.price; S.skins.push(s.id);
        notify("out", "Новая карта −" + short(s.price) + " ₽", "💳 Скин «" + s.name + "» · +" + Math.round((s.bonus - 1) * 100) + "% к тапу");
      }
      S.skin = s.id;
      applySkin();
      haptic("success");
    }
    save();
    refresh();
  }

  document.querySelectorAll(".gpanel").forEach(function (p) {
    p.addEventListener("click", function (e) {
      var b = e.target.closest("[data-act]");
      if (!b || b.disabled) return;
      act(b.dataset.act, b.dataset.arg);
    });
  });
  document.querySelectorAll(".gtab").forEach(function (b) {
    b.addEventListener("click", function () { setTab(b.dataset.gtab); haptic("impact"); });
  });
  $("bellBtn").addEventListener("click", openSheet);
  $("notifSheet").addEventListener("click", function (e) {
    if (e.target.id === "notifSheet" || e.target.closest("[data-close]")) closeSheet();
  });
  $("notifClear").addEventListener("click", function () {
    S.notifs = []; renderSheet(); save();
  });

  /* ════════ ТАП ════════ */
  var elTap = $("tapBtn"), elFloat = $("floaters");
  function floater(t) {
    var f = document.createElement("span");
    f.className = "floater";
    f.textContent = t;
    f.style.left = 30 + Math.random() * 40 + "%";
    elFloat.appendChild(f);
    setTimeout(function () { f.remove(); }, 900);
  }
  var tapLog = [], tapBlockUntil = 0;
  elTap.addEventListener("click", function (e) {
    if (!ready) return;
    if (!e.isTrusted) return;                 // клики из скриптов/консоли не считаются
    var t = mono();
    if (t < tapBlockUntil) return;
    tapLog.push(t);
    while (tapLog.length && t - tapLog[0] > 1000) tapLog.shift();
    if (tapLog.length > MAX_TAPS_PER_SEC) {   // нечеловеческая скорость
      tapBlockUntil = t + 5000;
      tapLog = [];
      haptic("error");
      notify("warn", "🛡 Слишком быстро!", "Похоже на автокликер — тапы на паузе 5 секунд");
      return;
    }
    var g = tapPower();
    S.bal += g; S.taps++;
    floater("+" + short(g) + " ₽");
    elTap.classList.add("is-hit");
    setTimeout(function () { elTap.classList.remove("is-hit"); }, 90);
    haptic("impact");
    refresh();
    if (S.taps % 25 === 0) save();
  });

  /* ════════ СЛУЧАЙНЫЕ СОБЫТИЯ ════════ */
  function runEvent() {
    var ps = Math.max(1, perSec());
    var list = [
      function () { var v = Math.max(75, ps * 5); S.bal += v; notify("in", "Кэшбэк +" + short(v) + " ₽", "За покупки в этом месяце"); },
      function () { var v = Math.max(150, ps * 8); S.bal += v; notify("in", "Перевод +" + short(v) + " ₽", "Сообщение: «за пиццу 🍕»"); },
      function () { var v = Math.max(120, ps * 6); S.bal += v; notify("in", "Проценты по счёту +" + short(v) + " ₽", "Накопительный счёт " + bank().name); },
      function () { var v = Math.max(300, ps * 12); S.bal += v; notify("in", "Возврат налога +" + short(v) + " ₽", "Налоговый вычет одобрен"); },
      function () { var v = Math.min(S.bal, Math.max(30, ps * 3)); S.bal -= v; notify("out", "Комиссия −" + short(v) + " ₽", "Обслуживание карты"); },
      function () { var v = Math.min(S.bal, Math.max(49, ps * 2)); S.bal -= v; notify("out", "Подписка −" + short(v) + " ₽", bank().name + " Prime · продлена"); }
    ];
    if (bizLvl("taxi_msk")) list.push(function () { var v = ps * 4 + 180; S.bal += v; notify("in", "Пополнение +" + short(v) + " ₽", "🚕 Смена в таксопарке, Москва"); });
    if (bizLvl("cafe_spb")) list.push(function () { var v = ps * 5 + 240; S.bal += v; notify("in", "Пополнение +" + short(v) + " ₽", "☕ Гости похвалили кофе, СПб"); });
    if (bizLvl("resort_bali")) list.push(function () { var v = ps * 10 + 900; S.bal += v; notify("in", "Пополнение +" + short(v) + " ₽", "🏝 Туристы заселились, Бали"); });
    pick(list)();
  }

  /* ════════ ОФФЛАЙН-ДОХОД ════════ */
  var pendingOffline = null;
  function showOffline() {
    if (!pendingOffline) return;
    var o = pendingOffline;
    $("offAway").textContent = dur(o.secs);
    $("offGain").textContent = "+" + fmt(o.gain) + " ₽";
    $("offNote").textContent = o.capped
      ? "Достигнут максимум — 24 часа. Заходи хотя бы раз в сутки!"
      : "Оффлайн-доход копится максимум 24 часа";
    $("offlineModal").hidden = false;
  }
  $("offTake").addEventListener("click", function () {
    if (!pendingOffline) return;
    var o = pendingOffline;
    pendingOffline = null;
    S.bal += o.gain;
    $("offlineModal").hidden = true;
    haptic("success");
    notify("in", "Оффлайн-доход +" + fmt(o.gain) + " ₽", "Пока тебя не было " + dur(o.secs));
    save(true);
    refresh();
  });
  // показать окно при входе в игру
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest('[data-go="game"]')) {
      setTimeout(function () { showOffline(); refresh(true); }, 60);
    }
  });

  /* ════════ ЦИКЛ ════════ */
  var ready = false, sec = 0, lastTick = mono(), pendingIn = 0, nextEvent = 25;

  setInterval(function () {
    if (!ready) return;
    // монотонные часы: перевод времени на телефоне не даёт денег
    var t = mono(), dt = clamp((t - lastTick) / 1000, 0, OFFLINE_MAX);
    lastTick = t;
    var ps = perSec();
    if (dt > 60) {             // приложение было свёрнуто
      var g = ps * dt;
      if (g >= 1) { S.bal += g; notify("in", "Оффлайн-доход +" + fmt(g) + " ₽", "Пока приложение было свёрнуто (" + dur(dt) + ")"); }
    } else if (ps > 0) {
      S.bal += ps * dt;
      if (gameOpen()) pendingIn += ps * dt;
    }
    S.bal = capBal(S.bal);
    sec++;
    if (sec % 2 === 0) stockTick();
    if (S.co && now() - S.co.born >= STOCK_LIFE * 1000) rotateCompany();
    if (S.loan) { S.loan.next--; if (S.loan.next <= 0) loanPayment(); }
    if (gameOpen()) {
      if (sec % 20 === 0 && pendingIn >= 1) {
        notify("in", "Пополнение +" + short(pendingIn) + " ₽", "Доход от бизнесов и вкладов · баланс " + short(S.bal) + " ₽");
        pendingIn = 0;
      }
      if (sec >= nextEvent) { runEvent(); nextEvent = sec + Math.floor(rnd(20, 40)); }
    }
    if (sec % 5 === 0) save();
    refresh();
    if (adminOpen()) updAdmin();
  }, 1000);

  document.addEventListener("visibilitychange", function () {
    document.body.classList.toggle("is-hidden", document.hidden);
    if (document.hidden) save(true);
  });
  window.addEventListener("pagehide", function () { save(true); });

  /* ════════ АДМИН-ПАНЕЛЬ ════════ */
  // Админ определяется ТОЛЬКО по проверенной подписи Telegram (Ed25519).
  // Подделать ID в ссылке/консоли не выйдет: без подписи Telegram доступа нет.
  var tgUser = null;
  var isAdmin = false;

  function hexBytes(h) {
    var a = new Uint8Array(h.length / 2);
    for (var i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16);
    return a;
  }
  function b64uBytes(str) {
    str = str.replace(/-/g, "+").replace(/_/g, "/");
    while (str.length % 4) str += "=";
    var bin = atob(str), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }
  function loadNacl() {
    return new Promise(function (ok, fail) {
      if (window.nacl) return ok(window.nacl);
      var sc = document.createElement("script");
      sc.src = "js/vendor/nacl.min.js";
      sc.onload = function () { window.nacl ? ok(window.nacl) : fail(); };
      sc.onerror = fail;
      document.head.appendChild(sc);
    });
  }
  function ed25519Verify(pub, msg, sig) {
    var subtle = window.crypto && window.crypto.subtle;
    function viaNacl() {
      return loadNacl().then(function (n) { return n.sign.detached.verify(msg, sig, pub); });
    }
    if (!subtle) return viaNacl();
    return subtle.importKey("raw", pub, { name: "Ed25519" }, false, ["verify"])
      .then(function (k) { return subtle.verify({ name: "Ed25519" }, k, sig, msg); })
      .catch(viaNacl);   // браузер не умеет Ed25519 — проверяем библиотекой
  }
  function verifyTelegram() {
    try {
      var raw = tg && tg.initData;
      if (!raw) return Promise.resolve(null);
      var params = new URLSearchParams(raw), m = {}, dup = false;
      params.forEach(function (v, k) { if (Object.prototype.hasOwnProperty.call(m, k)) dup = true; m[k] = v; });
      if (dup || !m.signature || !m.user || !m.auth_date) return Promise.resolve(null);
      var age = now() / 1000 - Number(m.auth_date);
      if (!(age > -300 && age < AUTH_MAX_AGE)) return Promise.resolve(null);   // устаревшие данные
      var keys = Object.keys(m).filter(function (k) { return k !== "hash" && k !== "signature"; }).sort();
      var dcs = BOT_ID + ":WebAppData\n" + keys.map(function (k) { return k + "=" + m[k]; }).join("\n");
      var msg = new TextEncoder().encode(dcs);
      return ed25519Verify(hexBytes(TG_PUBKEY), msg, b64uBytes(m.signature)).then(function (ok) {
        if (!ok) return null;
        try { return JSON.parse(m.user); } catch (e) { return null; }
      }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }

  function adminOpen() {
    var v = $("view-admin");
    return !!(v && v.classList.contains("is-active"));
  }
  function aNum(v) {
    v = String(v || "").replace(/\s+/g, "").replace(",", ".");
    var n = Number(v);
    return isFinite(n) && n >= 0 && n <= MAX ? Math.floor(n) : null;
  }
  /* админка: сначала выбор игры, потом её инструменты */
  var adminPage = "home";
  var A_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  function aBack(title) {
    return '<button class="back a-back" data-a="page" data-arg="home"><i></i>Все игры</button>' +
      '<h3 class="a-title">' + title + "</h3>";
  }
  function buildAdmin() {
    var body = $("adminBody");
    if (!body) return;
    if (!isAdmin) { body.innerHTML = '<p class="empty">Нет доступа</p>'; return; }
    if (adminPage === "bank") return buildBankAdmin(body);
    if (adminPage === "million") {
      body.innerHTML = aBack("Симулятор Миллионера") + '<div id="aMillion"></div>';
      var M = window.LogovoMillionAdmin;
      if (M) M.render($("aMillion"));
      else $("aMillion").innerHTML = '<p class="empty">Игра не загрузилась</p>';
      return;
    }
    var name = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(" ") +
      (tgUser.username ? " (@" + tgUser.username + ")" : "");
    body.innerHTML =
      '<div class="card kvs">' +
        '<div class="kv"><span>Telegram ID</span><b>' + tgUser.id + "</b></div>" +
        '<div class="kv"><span>Имя</span><b>' + name.replace(/</g, "&lt;") + "</b></div>" +
        '<div class="kv"><span>Статус</span><b class="up">Админ ✓</b></div>' +
      "</div>" +
      '<p class="sec">Выбери игру</p>' +
      '<div class="group">' +
        '<button class="row" data-a="page" data-arg="bank"><span class="ri ri-green">' + A_SVG +
          '<path d="M3 10 12 4l9 6"/><path d="M5.5 10v7.5M10 10v7.5M14 10v7.5M18.5 10v7.5"/><path d="M3 21h18"/></svg></span>' +
          '<span class="rt"><b>Банк симулятор</b><small>Деньги, банк, рейтинг, скины, биржа</small></span><span class="chev"></span></button>' +
        '<button class="row" data-a="page" data-arg="million"><span class="ri ri-gold">' + A_SVG +
          '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20"/><path d="m12 21-4-12 4-6 4 6z"/></svg></span>' +
          '<span class="rt"><b>Симулятор Миллионера</b><small>Деньги, работа, бизнесы, имущество</small></span><span class="chev"></span></button>' +
      "</div>" +
      '<p class="biz-note">Панель меняет прогресс только на твоём аккаунте.</p>';
  }
  function buildBankAdmin(body) {
    body.innerHTML = aBack("Банк симулятор") +
      '<div class="card kvs">' +
        '<div class="kv"><span>Сезон</span><b>' + SEASON + "</b></div>" +
      "</div>" +

      '<p class="sec">💰 Деньги</p>' +
      '<div class="card">' +
        '<div class="a-bal"><span>Баланс</span><b data-v="a-bal"></b></div>' +
        '<div class="a-row"><input class="a-input" id="aAmount" type="text" inputmode="numeric" placeholder="Сумма, ₽ (можно 1e100)">' +
          '<button class="sbtn" data-a="add">Выдать</button>' +
          '<button class="sbtn sell" data-a="set">Установить</button></div>' +
        '<div class="st-btns">' +
          '<button class="sbtn sell" data-a="plus" data-arg="1000000">+1 млн</button>' +
          '<button class="sbtn sell" data-a="plus" data-arg="100000000">+100 млн</button>' +
          '<button class="sbtn sell" data-a="plus" data-arg="1000000000">+1 млрд</button>' +
          '<button class="sbtn sell" data-a="plus" data-arg="1000000000000">+1 трлн</button>' +
        "</div>" +
        '<div class="st-btns">' +
          '<button class="sbtn sell" data-a="plus" data-arg="1e15">+1 aa</button>' +
          '<button class="sbtn sell" data-a="plus" data-arg="1e90">+1 az</button>' +
          '<button class="sbtn sell" data-a="plus" data-arg="1e168">+1 bz</button>' +
          '<button class="sbtn sell" data-a="max">MAX</button>' +
        "</div>" +
        '<button class="sbtn danger w100" data-a="zero">Обнулить баланс</button>' +
      "</div>" +

      '<p class="sec">🏦 Банк</p>' +
      '<div class="a-banks">' + BANKS.map(function (b, i) {
        return '<button class="a-bank" data-a="bank" data-arg="' + i + '" style="--bk:' + b.c1 + '">' +
          '<span class="bk-logo' + (b.logo.length > 1 ? " is-long" : "") + '" style="background:linear-gradient(135deg,' + b.c1 + "," + b.c2 + ");color:" + b.fg + '">' + b.logo + "</span>" +
          "<b>" + b.name + "</b></button>";
      }).join("") + "</div>" +

      '<p class="sec">⭐ Кредитный рейтинг · <b data-v="a-rt"></b></p>' +
      '<div class="card"><input class="a-range" id="aRating" type="range" min="300" max="900" step="10"></div>' +

      '<p class="sec">🛠 Инструменты</p>' +
      '<div class="group">' +
        aRow("skins", "🎨", "Открыть все скины", "Все 6 карт сразу") +
        aRow("biz", "🌍", "Все бизнесы +1 уровень", "Открывает закрытые") +
        aRow("upg", "💳", "Все апгрейды +5 уровней", "Тап и доход в секунду") +
        aRow("loan", "🏦", "Закрыть кредит", "Списать долг без оплаты") +
        aRow("stock", "📈", "Новая компания на бирже", "Не ждать 3 минуты") +
        aRow("pump", "🚀", "Акции ▲ +50%", "Памп текущей компании") +
        aRow("dump", "📉", "Акции ▼ −50%", "Обвал текущей компании") +
        aRow("offline", "🌙", "Тест оффлайн-дохода", "Как будто тебя не было 3 часа") +
        aRow("push", "🔔", "Тестовое уведомление", "Проверить push") +
      "</div>" +

      '<p class="sec">⚠️ Опасная зона</p>' +
      '<button class="btn danger w100" data-a="wipe">Сбросить весь мой прогресс</button>' +
      '<p class="biz-note">Панель меняет прогресс только на твоём аккаунте. ' +
      "Обнуление для всех игроков делается сменой сезона в коде.</p>";

    var r = $("aRating");
    r.value = S.rating;
    r.addEventListener("input", function () {
      S.rating = clamp(+r.value, 300, 900);
      updAdmin();
    });
    r.addEventListener("change", function () { save(true); haptic("impact"); });
    updAdmin();
  }
  function aRow(a, ico, t, sub) {
    return '<button class="row" data-a="' + a + '"><span class="ri ri-gray">' + ico + "</span>" +
      '<span class="rt"><b>' + t + "</b><small>" + sub + '</small></span><span class="chev">›</span></button>';
  }
  function updAdmin() {
    var body = $("adminBody");
    if (!body || !isAdmin || adminPage !== "bank") return;
    setV(body, "a-bal", fmt(S.bal) + " ₽");
    var rt = setV(body, "a-rt", S.rating + " · " + ratingInfo(S.rating).t);
    if (rt) rt.style.color = ratingInfo(S.rating).c;
    body.querySelectorAll(".a-bank").forEach(function (b) {
      b.classList.toggle("is-on", +b.dataset.arg === S.bank);
    });
  }
  function aDone(text) {
    haptic("success");
    notify("info", "Админ: " + text, "");
    save(true);
    refresh(true);
    updAdmin();
  }
  function adminAct(a, arg) {
    if (!isAdmin) return;
    if (a === "page") {
      adminPage = arg;
      buildAdmin();
      window.scrollTo(0, 0);
      haptic("impact");
      return;
    }
    if (!ready) return;
    var inp = $("aAmount");
    if (a === "add" || a === "set") {
      var n = aNum(inp && inp.value);
      if (n === null) { haptic("warning"); if (inp) inp.focus(); return; }
      if (a === "add") { S.bal = capBal(S.bal + n); aDone("выдано +" + fmt(n) + " ₽"); }
      else { S.bal = n; aDone("баланс = " + fmt(n) + " ₽"); }
      inp.value = "";
    } else if (a === "plus") {
      S.bal = capBal(S.bal + Number(arg)); aDone("выдано +" + short(Number(arg)) + " ₽");
    } else if (a === "max") {
      S.bal = MAX; aDone("баланс = 10^256 (максимум)");
    } else if (a === "zero") {
      S.bal = 0; aDone("баланс обнулён");
    } else if (a === "bank") {
      S.bank = clamp(+arg, 0, BANKS.length - 1);
      applyBank(); aDone("банк → " + bank().name);
    } else if (a === "skins") {
      S.skins = SKINS.map(function (x) { return x.id; }); aDone("открыты все скины");
    } else if (a === "biz") {
      BUSINESSES.forEach(function (b) { S.biz[b.id] = bizLvl(b.id) + 1; }); aDone("все бизнесы +1 ур.");
    } else if (a === "upg") {
      UPGRADES.forEach(function (u) { S.lv[u.id] = lvl(u.id) + 5; }); aDone("все апгрейды +5 ур.");
    } else if (a === "loan") {
      if (!S.loan) { haptic("warning"); return; }
      S.loan = null; aDone("кредит закрыт");
    } else if (a === "stock") {
      rotateCompany(); aDone("новая компания на бирже");
    } else if (a === "pump" || a === "dump") {
      var c = S.co;
      c.price = Math.max(0.5, Math.round(c.price * (a === "pump" ? 1.5 : 0.5) * 100) / 100);
      c.hist.push(c.price); if (c.hist.length > 60) c.hist.shift();
      aDone(c.name + (a === "pump" ? " ▲ +50%" : " ▼ −50%"));
    } else if (a === "offline") {
      var secs = 3 * 3600, ps = perSec();
      pendingOffline = { secs: secs, gain: Math.max(1, Math.floor(ps * secs)), capped: false };
      showView("game");
      showOffline();
    } else if (a === "push") {
      showView("game");
      setTimeout(function () {
        haptic("success");
        notify("in", "Тестовое пополнение +1 000 ₽", "Это проверка уведомлений (деньги не начислены)");
      }, 150);
    } else if (a === "wipe") {
      askConfirm("Сбросить ВЕСЬ свой прогресс? Деньги, банк, скины, бизнесы — всё обнулится.", function (ok) {
        if (!ok) return;
        S = fresh();
        S.co = newCompany();
        applyBank();
        aDone("прогресс сброшен");
      });
    }
  }
  // открыть экран игры из админки
  function showView(id) {
    var btn = document.querySelector('[data-go="' + id + '"]');
    if (btn) btn.click();
  }

  var adminDone, adminP = new Promise(function (r) { adminDone = r; });
  function checkAdmin() {
    verifyTelegram().then(function (u) {
      if (u && Number(u.id) === ADMIN_ID) {
        tgUser = u;
        isAdmin = true;
        var aRowEl = $("adminRow");
        if (aRowEl) aRowEl.hidden = false;
        var gb = $("gamesBlock");
        if (gb) gb.hidden = false;
      }
      adminDone(isAdmin);
    }, function () { adminDone(false); });
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest('[data-go="admin"]')) { adminPage = "home"; setTimeout(buildAdmin, 0); }
  });
  var adminBody = $("adminBody");
  if (adminBody) {
    adminBody.addEventListener("click", function (e) {
      var b = e.target.closest("[data-a]");
      if (!b || b.disabled) return;
      adminAct(b.dataset.a, b.dataset.arg);
    });
  }

  /* ════════ СТАРТ ════════ */
  function start(local, cl) {
    var d = local;
    if (cl && (!d || (cl.ts || 0) > (d.ts || 0))) {
      var keep = d ? d.notifs : [];
      d = merge(cl);
      d.notifs = keep || [];
    }
    S = d || fresh();
    if (!S.co) S.co = newCompany();

    // часы перевели назад после накрутки — оффлайн-доход не начисляем
    if ((S.ts || 0) > now() + 60000) S.ts = now();
    if (S.co && S.co.born > now() + 60000) S.co.born = now() - STOCK_LIFE * 1000;
    var away = Math.max(0, (now() - (S.ts || now())) / 1000);
    var ps = perSec();
    ready = true;
    // биржа: компания сменилась, пока тебя не было
    if (now() - S.co.born >= STOCK_LIFE * 1000) rotateCompany();
    // оффлайн-доход (максимум 24 ч)
    var secs = Math.min(away, OFFLINE_MAX);
    if (secs >= 60 && ps * secs >= 1) {
      pendingOffline = { secs: secs, gain: Math.floor(ps * secs), capped: away > OFFLINE_MAX };
    }
    if (tampered && !local && !cl) {
      S.notifs = [];
      notify("warn", "🛡 Защита: сохранение изменено", "Найдены ручные изменения сохранения — прогресс сброшен");
    } else if (wasReset && !local && !cl) {
      S.notifs = [];
      notify("warn", "Новый сезон: прогресс обнулён", "Деньги, бизнесы, акции и кредиты сброшены у всех игроков. Удачи с нуля!");
    }
    lastTick = mono();
    applyBank();
    updateBell();
    setTab("upg");
    save(true);
  }

  function syncTime(cb) {
    var done = false;
    function fin() { if (!done) { done = true; cb(); } }
    setTimeout(fin, 2500);
    try {
      var t0 = Date.now();
      fetch(location.pathname + "?time=" + t0, { method: "HEAD", cache: "no-store" }).then(function (r) {
        var h = r.headers.get("Date");
        if (h) {
          var srv = Date.parse(h), local = (t0 + Date.now()) / 2;
          if (isFinite(srv) && Math.abs(srv - local) > 60000) timeOffset = srv - local;
        }
        fin();
      }).catch(fin);
    } catch (e) { fin(); }
  }

  /* общее ядро для других игр: время сервера, подпись, проверенный админ.
     Объект заморожен и не перезаписывается из консоли. */
  var timeDone, timeP = new Promise(function (r) { timeDone = r; });
  try {
    Object.defineProperty(window, "LogovoCore", {
      value: Object.freeze({
        now: now, mono: mono, hash: hash, uid: unsafeUid, cloud: cloud, haptic: haptic,
        admin: adminP, timeReady: timeP
      }),
      writable: false, configurable: false, enumerable: false
    });
  } catch (e) {}

  var localData = loadLocal();
  var waiting = 2, cloudData = null;
  function go() { if (--waiting === 0) { start(localData, cloudData); checkAdmin(); } }
  syncTime(function () { timeDone(); go(); });
  loadCloud(function (cl) { cloudData = cl; go(); });
})();
