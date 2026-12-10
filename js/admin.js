/* Логово FoFPZ · админка Mini App
   Видна только владельцу (Telegram ID 8514037326). Вход проверяется по подписи
   Telegram (Ed25519) — подделать ID в ссылке не выйдет.
   Что умеет: менять тексты «О себе», «Мой канал» и уведомление на экране
   блокировки, и публиковать их для всех (файл config.json в репозитории сайта). */
(function () {
  "use strict";

  var tg = window.Telegram && window.Telegram.WebApp;
  var $ = function (id) { return document.getElementById(id); };

  var ADMIN_ID = 8514037326;
  var BOT_ID = "9174505819";
  // публичный ключ Telegram для проверки подписи initData (production)
  var TG_PUBKEY = "e7bf03a2fa4602af4580703d88dda5bb59f32ed8b02a56c187fe7d34caed242d";
  var AUTH_MAX_AGE = 24 * 3600;      // initData старше суток не принимаем

  var REPO = "FOFPZ/LogovoFoFPZ";
  var CFG_PATH = "config.json";
  var TOKEN_KEY = "logovo_gh_token";  // хранится только на устройстве админа

  /* ════════ ПРОВЕРКА ПОДПИСИ TELEGRAM ════════ */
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
      var age = Date.now() / 1000 - Number(m.auth_date);
      if (!(age > -300 && age < AUTH_MAX_AGE)) return Promise.resolve(null);
      var keys = Object.keys(m).filter(function (k) { return k !== "hash" && k !== "signature"; }).sort();
      var dcs = BOT_ID + ":WebAppData\n" + keys.map(function (k) { return k + "=" + m[k]; }).join("\n");
      var msg = new TextEncoder().encode(dcs);
      return ed25519Verify(hexBytes(TG_PUBKEY), msg, b64uBytes(m.signature)).then(function (ok) {
        if (!ok) return null;
        try { return JSON.parse(m.user); } catch (e) { return null; }
      }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }

  /* ════════ GITHUB: публикация config.json ════════ */
  function getToken() { try { return localStorage.getItem(TOKEN_KEY) || ""; } catch (e) { return ""; } }
  function setToken(t) { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (e) {} }
  function b64utf8(str) { return btoa(unescape(encodeURIComponent(str))); }

  function gh(method, path, token, body) {
    return fetch("https://api.github.com/repos/" + REPO + path, {
      method: method,
      headers: {
        "Authorization": "Bearer " + token,
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json"
      },
      body: body ? JSON.stringify(body) : undefined
    });
  }
  function ghError(status) {
    if (status === 401) return "Токен неверный или просрочен.";
    if (status === 403 || status === 404) return "У токена нет доступа к репозиторию LogovoFoFPZ (нужно Contents: Read and write).";
    if (status === 409 || status === 422) return "Конфликт версий — попробуй ещё раз.";
    return "GitHub ответил ошибкой " + status + ".";
  }
  function publish(cfg, token) {
    var json = JSON.stringify(cfg, null, 2) + "\n";
    return gh("GET", "/contents/" + CFG_PATH + "?ref=main", token).then(function (r) {
      if (r.status === 404) return null;          // файла ещё нет — создадим
      if (!r.ok) throw new Error(ghError(r.status));
      return r.json();
    }).then(function (cur) {
      var body = { message: "Админка: обновлены тексты Mini App", content: b64utf8(json), branch: "main" };
      if (cur && cur.sha) body.sha = cur.sha;
      return gh("PUT", "/contents/" + CFG_PATH, token, body);
    }).then(function (r) {
      if (!r.ok) throw new Error(ghError(r.status));
      return json;
    });
  }
  /* ждём, пока GitHub Pages пересоберёт сайт и новый config.json станет виден всем */
  function waitLive(cfg, onDone) {
    var want = JSON.stringify(cfg), tries = 0;
    (function poll() {
      tries++;
      fetch("config.json?t=" + Date.now(), { cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (live) {
          var ok = live && JSON.stringify({ about: live.about, channel: live.channel, lockTitle: live.lockTitle, lockText: live.lockText }) === want;
          if (ok) onDone(true);
          else if (tries < 24) setTimeout(poll, 10000);   // до 4 минут
          else onDone(false);
        })
        .catch(function () { tries < 24 ? setTimeout(poll, 10000) : onDone(false); });
    })();
  }

  /* ════════ ПАНЕЛЬ ════════ */
  var user = null;

  function field(id, label, rows, max, placeholder) {
    var tag = rows > 1
      ? '<textarea class="a-input a-area" id="' + id + '" rows="' + rows + '" maxlength="' + max + '" placeholder="' + placeholder + '"></textarea>'
      : '<input class="a-input" id="' + id + '" maxlength="' + max + '" placeholder="' + placeholder + '" autocomplete="off">';
    return '<label class="a-field"><span class="a-lb">' + label + '<i class="a-cnt" data-cnt="' + id + '"></i></span>' + tag + '</label>';
  }

  function build() {
    var L = window.Logovo;
    var body = $("adminBody");
    if (!body || !L) return;
    var lim = L.limits;
    body.innerHTML =
      '<div class="card a-status"><span class="a-ok">✓</span><div><b>Вход подтверждён Telegram</b><small id="aWho"></small></div></div>' +

      '<p class="sec">Тексты Mini App</p>' +
      '<div class="card a-form">' +
        field("aAbout", "«О себе»", 6, lim.about, "Текст на экране «О себе»") +
        field("aChannel", "«Мой канал»", 3, lim.channel, "Текст на экране «Мой канал»") +
      '</div>' +

      '<p class="sec">Экран блокировки · уведомление</p>' +
      '<div class="card a-form">' +
        field("aLockTitle", "Заголовок", 1, lim.lockTitle, "Логово FoFPZ") +
        field("aLockText", "Текст", 3, lim.lockText, "Текст уведомления") +
      '</div>' +

      '<div class="a-actions">' +
        '<button class="btn" id="aPublish">Опубликовать для всех</button>' +
        '<button class="btn btn-ghost" id="aPreview">Предпросмотр (только у меня)</button>' +
        '<button class="link a-reset" id="aReset">Вернуть стандартные тексты</button>' +
      '</div>' +
      '<div class="a-msg" id="aMsg" role="status"></div>' +

      '<p class="sec">Публикация · GitHub-токен</p>' +
      '<div class="card a-form">' +
        '<p class="a-hint">Нужен, чтобы «Опубликовать» сохраняло тексты на сайт. Хранится <b>только на этом устройстве</b>. ' +
        'Создать: github.com → Settings → Developer settings → Fine-grained tokens → репозиторий <b>LogovoFoFPZ</b> → Contents: <b>Read and write</b>.</p>' +
        '<input class="a-input" id="aToken" type="password" placeholder="github_pat_…" autocomplete="off" spellcheck="false">' +
        '<div class="a-row"><button class="btn btn-ghost" id="aTokenSave">Сохранить токен</button><button class="btn btn-ghost a-danger" id="aTokenDel">Удалить</button></div>' +
        '<small class="a-tstate" id="aTokenState"></small>' +
      '</div>';

    var who = $("aWho");
    if (who) who.textContent = "ID " + user.id + (user.first_name ? " · " + user.first_name : "") + (user.username ? " · @" + user.username : "");

    var MAP = { aAbout: "about", aChannel: "channel", aLockTitle: "lockTitle", aLockText: "lockText" };
    function fill(cfg) {
      Object.keys(MAP).forEach(function (id) { $(id).value = cfg[MAP[id]] || ""; count(id); });
    }
    function read() {
      var c = {};
      Object.keys(MAP).forEach(function (id) { c[MAP[id]] = $(id).value.trim(); });
      return c;
    }
    function count(id) {
      var el = $(id), c = body.querySelector('[data-cnt="' + id + '"]');
      if (c) c.textContent = el.value.length + " / " + el.maxLength;
    }
    var msgT;
    function msg(t, kind) {
      var m = $("aMsg");
      m.textContent = t;
      m.className = "a-msg" + (kind ? " is-" + kind : "");
      clearTimeout(msgT);
      if (kind === "ok") msgT = setTimeout(function () { m.textContent = ""; }, 9000);
    }
    function tokenState() {
      var t = getToken();
      $("aTokenState").textContent = t ? "Токен сохранён: …" + t.slice(-4) : "Токен не сохранён — публикация недоступна.";
      $("aToken").value = "";
    }

    fill(L.current());
    tokenState();
    Object.keys(MAP).forEach(function (id) { $(id).addEventListener("input", function () { count(id); }); });

    $("aPreview").addEventListener("click", function () {
      L.applyConfig(read());
      L.haptic("success");
      msg("Предпросмотр включён у тебя до перезапуска Mini App. Открой «О себе» или «Мой канал».", "ok");
    });
    $("aReset").addEventListener("click", function () {
      fill(L.defaults());
      msg("Стандартные тексты подставлены. Нажми «Опубликовать», чтобы сохранить.", "");
    });
    $("aTokenSave").addEventListener("click", function () {
      var t = $("aToken").value.trim();
      if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(t)) { msg("Это не похоже на GitHub-токен.", "err"); return; }
      setToken(t); tokenState(); L.haptic("success");
      msg("Токен сохранён на этом устройстве.", "ok");
    });
    $("aTokenDel").addEventListener("click", function () {
      setToken(""); tokenState();
      msg("Токен удалён с устройства.", "");
    });

    var busy = false;
    $("aPublish").addEventListener("click", function () {
      if (busy) return;
      var token = getToken();
      if (!token) { msg("Сначала сохрани GitHub-токен внизу.", "err"); return; }
      var cfg = L.applyConfig(read());       // заодно сразу показываем у себя
      busy = true;
      var btn = $("aPublish");
      btn.disabled = true; btn.textContent = "Публикую…";
      msg("Сохраняю на сайт…", "");
      publish(cfg, token).then(function () {
        L.haptic("success");
        btn.textContent = "Опубликовано ✓";
        msg("Сохранено! Сайт обновляется, обычно это занимает около минуты…", "");
        waitLive(cfg, function (ok) {
          msg(ok ? "✅ Готово — новые тексты уже видят все." : "Сохранено. Сайт ещё обновляется — загляни через пару минут.", "ok");
          btn.disabled = false; btn.textContent = "Опубликовать для всех"; busy = false;
        });
      }).catch(function (e) {
        L.haptic("warning");
        msg("Не получилось: " + (e && e.message ? e.message : "нет связи с GitHub."), "err");
        btn.disabled = false; btn.textContent = "Опубликовать для всех"; busy = false;
      });
    });
  }

  verifyTelegram().then(function (u) {
    // сообщаем экрану блокировки: вход подтверждён подписью Telegram (или нет)
    window.LogovoVerified = u || null;
    try { window.dispatchEvent(new CustomEvent("logovo:auth", { detail: u || null })); } catch (e) {}
    if (!u || Number(u.id) !== ADMIN_ID) return;
    user = u;
    var row = $("adminRow");
    if (row) row.hidden = false;
    build();
  });
})();
