/*
 * Установка «Пружина на штативе»: пружина, грузы, линейка и динамометр.
 * Модель — закон Гука в пределах линейной упругой деформации:
 *   F = m·g,  Δl = F / k  (в покое сила упругости равна весу груза).
 * Все наборы пружин и грузов подобраны так, что Δl не превышает 25 см.
 * Положение конца пружины округляется до 1 мм — цены деления линейки.
 */
(function () {
  'use strict';

  window.IZ = window.IZ || {};
  IZ.apparatus = IZ.apparatus || {};

  var RULER_TOP = 56;     // y нуля линейки (точка подвеса пружины)
  var PX_PER_CM = 11;
  var RULER_CM = 40;
  var PX_PER_N = 40;      // шкала динамометра 0–6 Н

  function massGrams(app, config) {
    return config.weights.reduce(function (sum, grams, i) { return sum + (app.on[i] ? grams : 0); }, 0);
  }

  function spring(app, config, demo) {
    if (demo) return { k: app.demoK, l0: config.demoL0 };
    return { k: app.k[app.spring], l0: config.springs[app.spring].l0 };
  }

  // Длина нагруженной пружины в миллиметрах.
  function lengthMm(app, config, demo) {
    var s = spring(app, config, demo);
    var force = app.place === 'spring' ? massGrams(app, config) / 1000 * config.g : 0;
    return Math.round(s.l0 * 10 + force / s.k * 1000);
  }

  function text(lang, key, params) {
    var value = IZ.i18n[lang].lab.spring[key];
    Object.keys(params || {}).forEach(function (name) { value = value.replace('{' + name + '}', params[name]); });
    return value;
  }

  function decimal(value) { return String(Number(value.toFixed(4))).replace('.', ','); }

  /* ---------- рисунки ---------- */

  function coil(x, top, bottom, turns) {
    var hook = 8;
    var from = top + hook;
    var length = bottom - hook - from;
    var steps = turns * 16;
    var path = 'M' + x + ' ' + top + 'L' + x + ' ' + from;
    for (var i = 1; i <= steps; i++) {
      var angle = i / 16 * 2 * Math.PI;
      path += 'L' + (x + 15 * Math.sin(angle)).toFixed(1) + ' ' +
        (from + length * i / steps + 3 * (1 - Math.cos(angle))).toFixed(1);
    }
    return path + 'L' + x + ' ' + bottom;
  }

  function weightsSvg(app, config, x, top) {
    var out = '';
    var y = top + 12;
    config.weights.forEach(function (grams, i) {
      if (!app.on[i]) return;
      var height = grams >= 100 ? 24 : 15;
      var half = grams >= 100 ? 27 : 22;
      out += '<rect class="weight" x="' + (x - half) + '" y="' + y + '" width="' + half * 2 + '" height="' + height + '" rx="4"/>' +
        '<text class="weight-text" x="' + x + '" y="' + (y + height / 2 + 4.5) + '" text-anchor="middle">' + grams + '</text>';
      y += height + 1;
    });
    return out ? '<line class="wire" x1="' + x + '" y1="' + top + '" x2="' + x + '" y2="' + (top + 12) + '"/>' + out : '';
  }

  function standSvg() {
    var out = '<rect class="stand-base" x="14" y="590" width="190" height="18" rx="5"/>' +
      '<rect class="stand-rod" x="46" y="26" width="12" height="566" rx="5"/>' +
      '<rect class="stand-arm" x="52" y="' + (RULER_TOP - 16) + '" width="126" height="10" rx="4"/>' +
      '<rect class="stand-clamp" x="38" y="' + (RULER_TOP - 24) + '" width="28" height="26" rx="5"/>' +
      '<line class="wire" x1="150" y1="' + (RULER_TOP - 6) + '" x2="150" y2="' + RULER_TOP + '"/>' +
      '<rect class="ruler" x="200" y="' + (RULER_TOP - 12) + '" width="58" height="' + (RULER_CM * PX_PER_CM + 24) + '" rx="4"/>';
    for (var mm = 0; mm <= RULER_CM * 10; mm += 5) {
      var y = RULER_TOP + mm / 10 * PX_PER_CM;
      var whole = mm % 10 === 0;
      var five = mm % 50 === 0;
      out += '<line class="tick" x1="200" y1="' + y + '" x2="' + (200 + (five ? 24 : whole ? 17 : 10)) + '" y2="' + y + '"/>';
      if (five) out += '<text class="ruler-text" x="252" y="' + (y + 4.5) + '" text-anchor="end">' + mm / 10 + '</text>';
    }
    return out + '<text class="ruler-text" x="229" y="' + (RULER_TOP + RULER_CM * PX_PER_CM + 28) + '" text-anchor="middle">см</text>';
  }

  // Увеличенный участок линейки у указателя.
  function lensSvg(mm) {
    var start = (Math.floor(mm / 10) - 1) * 10;
    var px = 7;
    var out = '<rect class="ruler" x="40" y="0" width="130" height="230"/>';
    for (var v = start; v <= start + 30; v++) {
      var y = 10 + (v - start) * px;
      var whole = v % 10 === 0;
      out += '<line class="tick" x1="40" y1="' + y + '" x2="' + (40 + (whole ? 56 : v % 5 === 0 ? 40 : 24)) + '" y2="' + y + '"/>';
      if (whole) out += '<text class="lens-text" x="162" y="' + (y + 7) + '" text-anchor="end">' + v / 10 + '</text>';
    }
    var at = 10 + (mm - start) * px;
    return out + '<line class="pointer" x1="0" y1="' + at + '" x2="112" y2="' + at + '"/>';
  }

  function dynamometerSvg(app, config) {
    var zero = 52;
    var force = app.place === 'dynamometer' ? massGrams(app, config) / 1000 * config.g : 0;
    var out = '<path class="wire" fill="none" d="M70 4 v20"/>' +
      '<rect class="dyn-body" x="34" y="24" width="72" height="288" rx="14"/>' +
      '<text class="ruler-text" x="70" y="44" text-anchor="middle">Н</text>';
    for (var i = 0; i <= 60; i++) {
      var y = zero + i / 10 * PX_PER_N;
      out += '<line class="tick" x1="' + (i % 10 === 0 ? 48 : i % 5 === 0 ? 54 : 60) + '" y1="' + y + '" x2="72" y2="' + y + '"/>';
      if (i % 10 === 0) out += '<text class="ruler-text" x="90" y="' + (y + 4.5) + '" text-anchor="middle">' + i / 10 + '</text>';
    }
    var at = zero + force * PX_PER_N;
    out += '<line class="pointer" x1="44" y1="' + at + '" x2="78" y2="' + at + '"/>' +
      '<line class="wire" x1="70" y1="312" x2="70" y2="330"/>';
    if (app.place === 'dynamometer') out += weightsSvg(app, config, 70, 328);
    return out;
  }

  /* ---------- описание установки ---------- */

  IZ.apparatus.spring = {
    // Жёсткость каждой пружины выбирается заново при каждом прохождении.
    create: function (config) {
      return {
        k: config.springs.map(function (s) { return s.k[Math.floor(Math.random() * s.k.length)]; }),
        spring: 0,
        on: config.weights.map(function () { return false; }),
        place: 'spring',
        demoK: 50
      };
    },

    unload: function (app) {
      app.on = app.on.map(function () { return false; });
      app.place = 'spring';
    },

    // Величины, которые ученик измеряет один раз.
    fields: [
      { id: 'l0', expected: function (app, config) { return { value: config.springs[app.spring].l0, tolerance: 0.1 }; } }
    ],

    // Столбцы таблицы. group: 1 или 2 — за какой балл этапа «Измерения» отвечает столбец.
    columns: [
      { id: 'm', auto: function (row) { return row.grams / 1000; } },
      { id: 'f', group: 1, expected: function (row, config) { return { value: row.grams / 1000 * config.g, tolerance: 0.05 }; } },
      { id: 'l', group: 2, expected: function (row) { return { value: row.mm / 10, tolerance: 0.1 }; } },
      { id: 'dlcm', group: 2, expected: function (row) { return { value: (row.mm - row.mm0) / 10, tolerance: 0.1 }; } },
      { id: 'dlm', group: 2, expected: function (row) { return { value: (row.mm - row.mm0) / 1000, tolerance: 0.001 }; } },
      { id: 'k' }
    ],

    graph: { x: 'dlm', y: 'f' },

    coefficient: {
      column: 'k',
      expected: function (app) { return app.k[app.spring]; },
      demo: function (row) { return row.k; }
    },

    // Причина, по которой сейчас нельзя записать опыт (ключ из i18n), или пустая строка.
    blocked: function (app, config, rows, rig, demo) {
      if (rig.moving()) return 'moving';
      if (app.place !== 'spring') return 'onDynamometer';
      var grams = massGrams(app, config);
      if (!grams) return 'noWeights';
      var same = rows.some(function (row) { return row.grams === grams && (!demo || row.k === app.demoK); });
      return same ? 'sameMass' : '';
    },

    snapshot: function (app, config) {
      return {
        grams: massGrams(app, config),
        mm: lengthMm(app, config, false),
        mm0: config.springs[app.spring].l0 * 10,
        values: {}
      };
    },

    demoRow: function (app, config) {
      return { grams: massGrams(app, config), k: app.demoK };
    },

    demoColumns: ['m', 'f', 'dlm', 'k'],

    demoCells: function (row, config) {
      var f = row.grams / 1000 * config.g;
      return { m: row.grams / 1000, f: f, dlm: f / row.k, k: row.k };
    },

    demoPoint: function (row, config) {
      var f = row.grams / 1000 * config.g;
      return { x: f / row.k, y: f };
    },

    demoValues: function (app, config, lang) {
      var m = massGrams(app, config) / 1000;
      var f = m * config.g;
      return text(lang, 'values', { m: decimal(m), f: decimal(f), dl: decimal(Number((f / app.demoK * 100).toFixed(1))) });
    },

    mount: function (box, options) {
      var app = options.app;
      var config = options.config;
      var lang = options.lang;
      var demo = options.demo;
      var shown = lengthMm(app, config, demo);   // длина, которая сейчас нарисована
      var frame = null;
      var timer = null;
      var moving = false;

      var chooser = demo
        ? '<label class="k-slider"><span>' + text(lang, 'stiffness') + ': <b data-k>' + app.demoK + '</b> ' +
          IZ.i18n[lang].lab.unitK + '</span><input type="range" data-demo-k min="20" max="200" step="5" value="' + app.demoK + '"></label>'
        : '<div class="springs" role="group" aria-label="' + text(lang, 'choose') + '"><span>' + text(lang, 'choose') + '</span>' +
          config.springs.map(function (s, i) {
            return '<button type="button" class="toggle" data-spring="' + i + '">' + text(lang, 'springN', { n: i + 1 }) + '</button>';
          }).join('') + '<small data-lock></small></div>';

      box.innerHTML =
        '<div class="rig">' +
          '<figure class="rig-stand"><svg viewBox="0 0 270 620" role="img" aria-label="' + text(lang, 'standAlt') + '">' +
            standSvg() + '<g data-spring-view></g></svg></figure>' +
          '<div class="rig-side">' +
            '<figure class="rig-lens"><figcaption>' + text(lang, 'lens') + '</figcaption>' +
              '<svg viewBox="0 0 170 230" role="img" aria-label="' + text(lang, 'lensAlt') + '" data-lens></svg></figure>' +
            '<figure class="rig-dyn"><figcaption>' + text(lang, 'dynamometer') + '</figcaption>' +
              '<svg viewBox="0 0 140 480" role="img" aria-label="' + text(lang, 'dynAlt') + '" data-dyn></svg></figure>' +
          '</div>' +
          '<div class="rig-controls">' + chooser +
            '<div class="tray" role="group" aria-label="' + text(lang, 'weights') + '"><span>' + text(lang, 'weights') + '</span>' +
              config.weights.map(function (grams, i) {
                return '<button type="button" class="toggle weight-button" data-weight="' + i + '">' + grams + ' ' + text(lang, 'gram') + '</button>';
              }).join('') +
              '<button type="button" class="toggle" data-unload>' + text(lang, 'unload') + '</button></div>' +
            '<div class="place" role="group" aria-label="' + text(lang, 'place') + '"><span>' + text(lang, 'place') + '</span>' +
              ['spring', 'dynamometer'].map(function (place) {
                return '<button type="button" class="toggle" data-place="' + place + '">' + text(lang, place === 'spring' ? 'onSpring' : 'onDyn') + '</button>';
              }).join('') + '</div>' +
            '<p class="mass" data-mass role="status"></p>' +
          '</div>' +
        '</div>';

      function find(selector) { return box.querySelector(selector); }

      function draw(mm) {
        shown = mm;
        var end = RULER_TOP + mm / 10 * PX_PER_CM;
        find('[data-spring-view]').innerHTML =
          '<path class="coil" d="' + coil(150, RULER_TOP, end, 14) + '"/>' +
          '<line class="pointer" x1="150" y1="' + end + '" x2="212" y2="' + end + '"/>' +
          (app.place === 'spring' ? weightsSvg(app, config, 150, end) : '');
        find('[data-lens]').innerHTML = lensSvg(mm);
      }

      function controls() {
        box.querySelectorAll('[data-weight]').forEach(function (b) {
          b.setAttribute('aria-pressed', String(app.on[b.dataset.weight]));
        });
        box.querySelectorAll('[data-place]').forEach(function (b) {
          b.setAttribute('aria-pressed', String(app.place === b.dataset.place));
        });
        box.querySelectorAll('[data-spring]').forEach(function (b) {
          var current = app.spring === Number(b.dataset.spring);
          b.setAttribute('aria-pressed', String(current));
          b.disabled = options.locked() && !current;
        });
        var lock = find('[data-lock]');
        if (lock) lock.textContent = options.locked() ? text(lang, 'locked') : '';
        find('[data-mass]').textContent = text(lang, 'mass', { n: massGrams(app, config) });
        find('[data-dyn]').innerHTML = dynamometerSvg(app, config);
      }

      function finish() {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        moving = false;
        if (!box.isConnected) return;
        draw(lengthMm(app, config, demo));
        options.changed();
      }

      // Затухающие колебания перед остановкой груза.
      function animate() {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        controls();
        var from = shown;
        var to = lengthMm(app, config, demo);
        var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (from === to || still) { finish(); return; }
        var started = null;
        moving = true;
        function step(now) {
          if (!box.isConnected) return;
          if (started === null) started = now;
          var t = (now - started) / 1000;
          draw(to + (from - to) * Math.exp(-t / 0.22) * Math.cos(2 * Math.PI * t / 0.42));
          if (t < 0.9) frame = requestAnimationFrame(step);
        }
        frame = requestAnimationFrame(step);
        timer = setTimeout(finish, 950);   // срабатывает и в фоновой вкладке
        options.changed();
      }

      box.addEventListener('click', function (event) {
        var target = event.target.closest('button');
        if (!target) return;
        if (target.dataset.weight !== undefined) app.on[target.dataset.weight] = !app.on[target.dataset.weight];
        else if (target.dataset.unload !== undefined) app.on = app.on.map(function () { return false; });
        else if (target.dataset.place !== undefined) app.place = target.dataset.place;
        else if (target.dataset.spring !== undefined) app.spring = Number(target.dataset.spring);
        else return;
        animate();
      });

      var slider = find('[data-demo-k]');
      if (slider) {
        slider.addEventListener('input', function () {
          app.demoK = Number(slider.value);
          find('[data-k]').textContent = app.demoK;
          finish();
        });
      }

      controls();
      draw(shown);

      return {
        update: controls,
        moving: function () { return moving; }
      };
    }
  };
})();
