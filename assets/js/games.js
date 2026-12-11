/*
 * IZIZOV Games — общий движок образовательных игр.
 * Страница игры лежит рядом с game.json: games/<предмет>/<класс>/<тема>/<язык>/<игра>/
 * Движок отвечает за всё общее: загрузку содержания, подключение механики, режимы
 * («играю сам», «демонстрация», «команды»), баллы и результат, полный экран, переключение RU/KZ.
 * Правила конкретной игры живут в механиках: assets/js/games/<тип>.js регистрирует IZ.mechanics.<тип>.
 * Новая тема — это только новый game.json; новая механика — только новый файл в assets/js/games/.
 * Ничего не сохраняется и не отправляется: состояние живёт только в памяти вкладки.
 */
(function () {
  'use strict';

  var SITE_ROOT = new URL('../../', document.currentScript.src).href;
  var root = document.getElementById('game');

  var game = null;        // содержимое game.json текущего языка
  var lang = 'ru';
  var mode = 'student';
  var mech = null;        // IZ.mechanics[game.type]
  var inst = null;        // экземпляр механики; не зависит от языка
  var dom = {};
  var scoreState = null;  // { score, max } или null

  IZ.mechanics = IZ.mechanics || {};

  /* ---------- звуковые эффекты ----------
   * Звуки синтезируются в браузере (Web Audio): файлов и сторонних сервисов нет.
   * Звук включается и выключается кнопкой; в localStorage хранится только этот выбор интерфейса.
   * Кнопка показывается механикам с признаком sound: true. */

  var soundOn = true;
  try { soundOn = localStorage.getItem('iz-games-sound') !== 'off'; } catch (e) { /* не критично */ }
  var audio = null;

  function audioContext() {
    if (!audio) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      try { audio = new Ctx(); } catch (e) { return null; }
    }
    if (audio.state === 'suspended' && audio.resume) audio.resume();
    return audio;
  }

  // [частота, начало, длительность, тип волны, громкость]
  var TUNES = {
    ok: [[660, 0, 0.12], [880, 0.1, 0.2]],
    no: [[220, 0, 0.18, 'sawtooth', 0.12], [165, 0.14, 0.28, 'sawtooth', 0.12]],
    flip: [[520, 0, 0.06, 'triangle', 0.14]],
    pair: [[523, 0, 0.1], [659, 0.09, 0.1], [784, 0.18, 0.22]],
    key: [[700, 0, 0.04, 'triangle', 0.1]],
    time: [[330, 0, 0.16, 'square', 0.08], [330, 0.22, 0.16, 'square', 0.08], [247, 0.44, 0.34, 'square', 0.08]],
    tick: [[1100, 0, 0.03, 'square', 0.05]],
    win: [[523, 0, 0.13], [659, 0.13, 0.13], [784, 0.26, 0.13], [1047, 0.39, 0.4]]
  };

  function sfx(name, extra) {
    if (!soundOn) return;
    var c = audioContext();
    if (!c) return;
    var notes = TUNES[name];
    if (name === 'spin') {
      // Щелчки замедляются вместе с колесом.
      var duration = extra || 4;
      var count = 34;
      notes = [];
      for (var i = 0; i < count; i++) {
        var u = i / count;
        notes.push([800 + (i % 2) * 120, duration * (1 - Math.pow(1 - u, 2.2)), 0.025, 'square', 0.04]);
      }
    }
    if (!notes) return;
    var now = c.currentTime;
    notes.forEach(function (n) {
      try {
        var osc = c.createOscillator();
        var gain = c.createGain();
        var at = now + n[1];
        var volume = n[4] || 0.15;
        osc.type = n[3] || 'sine';
        osc.frequency.value = n[0];
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(volume, at + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + n[2]);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(at);
        osc.stop(at + n[2] + 0.05);
      } catch (e) { /* звук не критичен */ }
    });
  }

  function toggleSound() {
    soundOn = !soundOn;
    try { localStorage.setItem('iz-games-sound', soundOn ? 'on' : 'off'); } catch (e) { /* не критично */ }
    syncSound();
    if (soundOn) sfx('ok');
  }

  function syncSound() {
    if (!dom.sound) return;
    dom.sound.textContent = soundOn ? T().soundOn : T().soundOff;
    dom.sound.setAttribute('aria-pressed', String(soundOn));
  }

  /* ---------- тексты и формулы ---------- */

  function T() { return IZ.i18n[lang].games; }

  function fill(text, params) {
    Object.keys(params || {}).forEach(function (name) { text = text.split('{' + name + '}').join(params[name]); });
    return text;
  }

  // Подпись механики (games.<тип>.<ключ>) либо общая (games.<ключ>).
  function t(key, params) {
    var own = T()[game.type] || {};
    var text = own[key] !== undefined ? own[key] : T()[key];
    return fill(String(text), params);
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var SYMBOLS = {
    '\\cdot': '·', '\\Delta': 'Δ', '\\eta': 'η', '\\mu': 'μ', '\\rho': 'ρ', '\\varphi': 'φ',
    '\\pm': '±', '\\approx': '≈', '\\%': '%', '\\times': '×'
  };

  // Читает {группу} или один символ, начиная с позиции i.
  function readGroup(source, i) {
    if (source[i] !== '{') return { body: source[i] || '', next: i + 1 };
    var depth = 0;
    for (var j = i; j < source.length; j++) {
      if (source[j] === '{') depth++;
      if (source[j] === '}' && --depth === 0) return { body: source.slice(i + 1, j), next: j + 1 };
    }
    return { body: source.slice(i + 1), next: source.length };
  }

  // Подмножество TeX: \frac{a}{b}, _{индекс}, ^{степень}, \cdot, \Delta, \eta, \mu, \rho, \%.
  function formula(source) {
    var out = '';
    var i = 0;
    while (i < source.length) {
      if (source.startsWith('\\frac', i)) {
        var top = readGroup(source, i + 5);
        var bottom = readGroup(source, top.next);
        out += '<span class="frac"><span>' + formula(top.body) + '</span>' +
          '<span class="visually-hidden"> / </span><span>' + formula(bottom.body) + '</span></span>';
        i = bottom.next;
      } else if (source[i] === '\\') {
        var name = (source.slice(i).match(/^\\([A-Za-z]+|.)/) || [''])[0];
        out += SYMBOLS[name] || esc(name);
        i += name.length || 1;
        if (/^\\[A-Za-z]/.test(name) && source[i] === ' ') i++;
      } else if (source[i] === '_' || source[i] === '^') {
        var tag = source[i] === '_' ? 'sub' : 'sup';
        var group = readGroup(source, i + 1);
        out += '<' + tag + '>' + formula(group.body) + '</' + tag + '>';
        i = group.next;
      } else {
        out += source[i] === '-' ? '−' : esc(source[i]);
        i++;
      }
    }
    return out;
  }

  // Обычный текст; формулы — между знаками $…$; F_{тр} вне формул тоже даёт индекс.
  function rich(text) {
    return String(text).split('$').map(function (part, i) {
      return i % 2
        ? '<span class="formula">' + formula(part) + '</span>'
        : esc(part).replace(/_\{([^}]*)\}/g, '<sub>$1</sub>');
    }).join('');
  }

  // Текст без разметки (для озвучивания и подписей).
  function plain(text) {
    return String(text).replace(/\$/g, '').replace(/_\{([^}]*)\}/g, '$1')
      .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2')
      .replace(/\\[A-Za-z%]+ ?/g, function (m) { return SYMBOLS[m.trim()] || ''; })
      .replace(/[{}]/g, '');
  }

  // Перемешивание Фишера — Йетса; исходный массив не меняется.
  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  /* ---------- службы для механик ---------- */

  function say(text) {
    if (!dom.live) return;
    dom.live.textContent = '';
    window.setTimeout(function () { dom.live.textContent = plain(text); }, 30);
  }

  function setScore(score, max) {
    scoreState = score === null ? null : { score: score, max: max };
    paintScore();
  }

  function paintScore() {
    if (!dom.score) return;
    dom.score.hidden = !scoreState;
    if (scoreState) dom.score.textContent = fill(T().score, { score: String(scoreState.score).replace('-', '−'), max: scoreState.max });
  }

  function resultHtml(score, max, extra) {
    var p = max ? Math.max(0, Math.round(score / max * 100)) : 0;
    var level = p >= 85 ? 'High' : p >= 60 ? 'Mid' : 'Low';
    return '<section class="g-result" tabindex="-1" data-focus="result" aria-labelledby="g-result-title">' +
      '<h2 id="g-result-title">' + esc(T().resultTitle) + '</h2>' +
      '<p class="g-big">' + score + '<span>/ ' + max + '</span></p>' +
      '<p class="g-percent">' + esc(fill(T().percentRight, { p: p })) + '</p>' +
      '<p class="g-level g-level-' + level.toLowerCase() + '">' + esc(T()['level' + level]) + '</p>' +
      (extra || '') +
      '<div class="g-actions"><button type="button" class="btn btn-primary" data-act="restart">' + esc(T().again) + '</button></div>' +
      '</section>';
  }

  // Перерисовка игрового поля с сохранением фокуса (data-focus) для клавиатуры.
  function refresh(focusKey) {
    var active = document.activeElement;
    var key = focusKey || (active && dom.play && dom.play.contains(active) && active.dataset ? active.dataset.focus : null);
    inst.render(dom.play);
    if (!key) return;
    var el = dom.play.querySelector('[data-focus="' + key + '"]');
    if (el && !el.disabled) el.focus({ preventScroll: !focusKey });
  }

  var api = {
    lang: function () { return lang; },
    mode: function () { return mode; },
    game: function () { return game; },
    t: t, fill: fill, esc: esc, rich: rich, plain: plain, shuffle: shuffle,
    say: say, setScore: setScore, resultHtml: resultHtml, refresh: refresh,
    sfx: sfx, sound: function () { return soundOn; }
  };

  /* ---------- страница ---------- */

  function modeName(m) {
    return m === 'demo' ? T().modeDemo : m === 'teams' ? T().modeTeams : T().modeStudent;
  }

  function render() {
    var g = T();
    document.documentElement.lang = IZ.i18n[lang].htmlLang;
    document.title = game.title + ' — IZIZOV EDU';
    document.getElementById('logo').href = SITE_ROOT + '#/' + lang;
    document.querySelectorAll('.lang-switch button').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    });
    root.className = 'g-mode-' + mode + ' g-type-' + game.type;

    var subject = IZ.subjects.filter(function (x) { return x.id === game.subject; })[0];
    var classText = IZ.i18n[lang].classN.replace('{n}', parseInt(game.cls, 10));
    var kind = (g.kinds || {})[game.type] || game.type;

    var los = (game.lo || []).length
      ? '<details class="g-info"><summary>' + esc(g.objectives) + '</summary><ul>' +
        game.lo.map(function (item) { return '<li>' + rich(item) + '</li>'; }).join('') + '</ul></details>'
      : '';

    root.innerHTML =
      '<a class="back-link" href="' + SITE_ROOT + '#/' + lang + '/' + game.subject + '/' + game.cls + '">← ' +
        esc(subject.name[lang] + '. ' + classText) + '</a>' +
      '<p class="eyebrow">' + esc(g.brand) + ' · ' + esc(kind) + '</p>' +
      '<h1>' + rich(game.title) + '</h1>' +
      '<p class="g-topic">' + esc(game.topicTitle) + '</p>' +
      (game.constant ? '<p class="g-constant">' + rich(game.constant) + '</p>' : '') +
      '<div class="g-modes" role="group" aria-label="' + esc(g.mode) + '">' + mech.modes.map(function (m) {
        return '<button type="button" class="g-mode" data-mode="' + m + '" aria-pressed="' + (mode === m) + '">' + esc(modeName(m)) + '</button>';
      }).join('') + '</div>' +
      '<section class="g-intro">' +
        (game.goal ? '<p><b>' + esc(g.goal) + '.</b> ' + rich(game.goal) + '</p>' : '') +
        '<p><b>' + esc(g.howto) + '.</b> ' + esc(t('howto')) + '</p>' +
        '<p class="g-rules"><b>' + esc(g.rules) + '.</b> ' + esc(inst.rules ? inst.rules() : t('rules')) + '</p>' +
        los +
      '</section>' +
      '<section class="g-stage" id="g-stage">' +
        '<div class="g-top"><p class="g-score" id="g-score" role="status"></p><div class="g-tools">' +
          (mech.sound ? '<button type="button" class="btn g-sound" data-act="sound" id="g-sound" aria-pressed="true"></button>' : '') +
          '<button type="button" class="btn" data-act="restart">' + esc(g.restart) + '</button>' +
          '<button type="button" class="btn" data-act="full" id="g-full">' + esc(g.fullscreen) + '</button>' +
        '</div></div>' +
        '<div class="g-play" id="g-play"></div>' +
      '</section>' +
      '<p class="visually-hidden" id="g-live" role="status" aria-live="polite"></p>' +
      '<div class="g-foot"><button type="button" class="btn" data-act="copy">' + esc(g.copyLink) + '</button>' +
        '<span class="g-copied" id="g-copied" role="status"></span></div>' +
      '<p class="note g-privacy">' + esc(g.privacy) + '</p>';

    dom = {
      stage: document.getElementById('g-stage'),
      play: document.getElementById('g-play'),
      score: document.getElementById('g-score'),
      live: document.getElementById('g-live'),
      full: document.getElementById('g-full'),
      sound: document.getElementById('g-sound'),
      copied: document.getElementById('g-copied')
    };
    syncFullscreen();
    syncSound();
    inst.attach(dom.play);
    paintScore();
    inst.render(dom.play);
  }

  function startGame() {
    scoreState = null;
    inst.start(game, mode);
    if (dom.play) { paintScore(); inst.render(dom.play); }
  }

  function setMode(next) {
    if (next === mode || mech.modes.indexOf(next) === -1) return;
    mode = next;
    try {
      history.replaceState(null, '', location.pathname + location.search + (mode === 'student' ? '' : '#' + mode));
    } catch (e) { /* не критично */ }
    inst.start(game, mode);
    render();
    window.scrollTo(0, 0);
  }

  /* ---------- события ---------- */

  // Полный экран: средствами браузера, а там, где их нет (например, iPhone), — запасной режим «поверх страницы».
  var pseudoFull = false;

  function setPseudoFull(on) {
    pseudoFull = on;
    document.body.classList.toggle('g-pseudo-full', on);
    syncFullscreen();
  }

  function toggleFull() {
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (pseudoFull) { setPseudoFull(false); return; }
    var request = document.fullscreenEnabled && dom.stage.requestFullscreen ? dom.stage.requestFullscreen() : null;
    if (request && request.then) request.catch(function () { setPseudoFull(true); });
    else setPseudoFull(true);
  }

  function syncFullscreen() {
    var on = !!dom.stage && (document.fullscreenElement === dom.stage || pseudoFull);
    if (dom.stage) dom.stage.classList.toggle('is-full', on);
    if (dom.full) dom.full.textContent = on ? T().exitFullscreen : T().fullscreen;
  }

  function copyLink() {
    var url = location.origin + location.pathname;
    function done(ok) {
      dom.copied.textContent = ok ? T().copied : T().copyFail;
      window.setTimeout(function () { if (dom.copied) dom.copied.textContent = ''; }, 4000);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(false); });
      return;
    }
    var area = document.createElement('textarea');
    area.value = url;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(area);
    done(ok);
  }

  document.addEventListener('click', function (event) {
    var lb = event.target.closest('.lang-switch button');
    if (lb) { switchLang(lb.dataset.lang); return; }
    if (!game || !root.contains(event.target)) return;
    var target = event.target.closest('button');
    if (!target) return;
    var d = target.dataset;
    if (d.mode) { setMode(d.mode); return; }
    if (d.act === 'restart') { startGame(); return; }
    if (d.act === 'copy') { copyLink(); return; }
    if (d.act === 'sound') { toggleSound(); return; }
    if (d.act === 'full') toggleFull();
  });

  document.addEventListener('fullscreenchange', syncFullscreen);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && pseudoFull) setPseudoFull(false);
  });

  /* ---------- загрузка и язык ---------- */

  function load(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (response) {
      if (!response.ok) throw new Error(response.status);
      return response.json();
    });
  }

  function loadMechanic(type) {
    if (!/^[a-z][a-z0-9-]*$/.test(String(type))) return Promise.reject(new Error('type'));
    if (IZ.mechanics[type]) return Promise.resolve(IZ.mechanics[type]);
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = SITE_ROOT + 'assets/js/games/' + type + '.js';
      script.onload = function () { IZ.mechanics[type] ? resolve(IZ.mechanics[type]) : reject(new Error('type')); };
      script.onerror = function () { reject(new Error('type')); };
      document.head.appendChild(script);
    });
  }

  function warn(text) {
    root.insertAdjacentHTML('afterbegin', '<p class="warning" role="alert">' + esc(text) + '</p>');
  }

  function switchLang(next) {
    if (!game || next === lang) return;
    var relative = (game.translations && game.translations[next]) || '../../' + next + '/' + game.slug + '/';
    var page = new URL(relative, location.href);
    load(new URL('game.json', page).href).then(function (data) {
      var same = data.type === game.type && inst.sig(data) === inst.sig(game);
      game = data;
      lang = data.lang === 'kz' ? 'kz' : 'ru';
      try { localStorage.setItem('iz-lang', lang); } catch (e) { /* не критично */ }
      history.replaceState(null, '', page.href.split('#')[0] + location.hash);
      if (same) inst.rebind(game); else inst.start(game, mode);
      render();
    }).catch(function () {
      warn(IZ.i18n[lang].engine.noTranslation);
    });
  }

  function boot() {
    var hash = location.hash.replace('#', '');
    load('game.json').then(function (data) {
      game = data;
      lang = data.lang === 'kz' ? 'kz' : 'ru';
      return loadMechanic(data.type);
    }).then(function (m) {
      mech = m;
      if (mech.modes.indexOf(hash) !== -1) mode = hash;
      inst = mech.create(api);
      inst.start(game, mode);
      render();
    }).catch(function (error) {
      lang = document.documentElement.lang === 'kk' ? 'kz' : 'ru';
      var unknown = error && error.message === 'type';
      root.innerHTML = '<div class="empty"><p>' + esc(unknown ? IZ.i18n[lang].games.unknownType : IZ.i18n[lang].games.loadError) + '</p>' +
        '<button type="button" class="btn btn-primary" onclick="location.reload()">' + esc(IZ.i18n[lang].engine.retry) + '</button></div>';
    });
  }

  boot();
})();
