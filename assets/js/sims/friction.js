/*
 * IZIZOV EDU Simulator — модель «Сила трения».
 * Брусок на горизонтальной поверхности: трение покоя, трение скольжения и качения.
 *
 * Физика (create/step/forces) не обращается к DOM, поэтому её можно проверять отдельно.
 * Сцена (mountScene) рисует SVG. Подписи берутся из IZ.i18n[язык].sim.friction.
 *
 * Допущения: g = 10 Н/кг; брусок — материальная точка; сила приложена горизонтально;
 * N = m·g; коэффициенты постоянны, μ_п ≥ μ; сопротивления воздуха нет;
 * качение заменено малым коэффициентом без различия покоя и движения.
 */
(function () {
  'use strict';

  window.IZ = window.IZ || {};
  IZ.models = IZ.models || {};

  var F_MAX = 100;       // предел приложенной силы, Н
  var ROLL_MU = 0.02;    // коэффициент сопротивления качению (катки)
  var EPS = 1e-9;
  var PPM = 80;          // пикселей сцены на метр
  var NS = 'http://www.w3.org/2000/svg';

  // Учебные округлённые значения для деревянного бруска.
  var MATERIALS = {
    ice:      { mus: 0.05, muk: 0.03, ground: '#d6eefb' },
    metal:    { mus: 0.20, muk: 0.15, ground: '#c5cedb' },
    wood:     { mus: 0.50, muk: 0.30, ground: '#d9b47c' },
    concrete: { mus: 0.65, muk: 0.50, ground: '#cfcfcf' },
    rubber:   { mus: 0.90, muk: 0.70, ground: '#55555e' },
    custom:   { mus: 0.50, muk: 0.30, ground: '#e4e9ef' }
  };

  function sgn(x) { return x > 0 ? 1 : x < 0 ? -1 : 0; }
  function zero(x) { return x === 0 ? 0 : x; }                  // −0 → 0
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function decimals(step) { var s = String(step), i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; }
  function roundTo(v, step) { return Number((Math.round(v / step) * step).toFixed(decimals(step))); }
  function notRoll(inst) { return inst.params.roll; }

  // Описание элементов управления. Общий движок строит по ним ползунки, списки и переключатели.
  var DEFS = {
    F:        { type: 'range', min: -F_MAX, max: F_MAX, step: 0.1, nudge: 0.5, unit: 'N', arrow: true },
    ramp:     { type: 'select', options: [0, 1, 2, 5] },
    m:        { type: 'range', min: 0.5, max: 10, step: 0.1, unit: 'kg' },
    material: { type: 'select', options: ['ice', 'metal', 'wood', 'concrete', 'rubber', 'custom'], disabled: notRoll },
    mus:      { type: 'range', min: 0.02, max: 1, step: 0.01, unit: '', disabled: notRoll },
    muk:      { type: 'range', min: 0.01, max: 1, step: 0.01, unit: '', disabled: notRoll },
    roll:     { type: 'switch' },
    v0:       { type: 'range', min: -5, max: 5, step: 0.5, unit: 'ms', arrow: true, restart: true }
  };

  var UI = [
    { id: 'force', params: ['F', 'ramp'] },
    { id: 'body', params: ['m', 'material', 'mus', 'muk', 'roll'] },
    { id: 'start', params: ['v0'] }
  ];

  var VECTORS = ['W', 'N', 'F', 'fr', 'R'];

  var GRAPHS = [
    { id: 'v', series: [{ key: 'v', cls: 'c-v' }] },
    { id: 'a', series: [{ key: 'a', cls: 'c-a' }] },
    { id: 'x', series: [{ key: 'x', cls: 'c-x' }] },
    { id: 'f', series: [{ key: 'F', cls: 'c-F' }, { key: 'fr', cls: 'c-fr' }, { key: 'R', cls: 'c-R' }] }
  ];

  /* ---------- физическая модель ---------- */

  function create(config) {
    var g = config.g;
    var p = { F: 0, ramp: 0, m: 2, material: 'wood', mus: 0.5, muk: 0.3, roll: false, v0: 0 };
    var s = { t: 0, x: 0, v: 0, moved: false };
    var F0 = 0;   // сила, заданная учеником; автонарастание меняет только p.F

    function coeffs() {
      return p.roll ? { mus: ROLL_MU, muk: ROLL_MU } : { mus: p.mus, muk: p.muk };
    }

    function matchMaterial() {
      p.material = 'custom';
      Object.keys(MATERIALS).forEach(function (id) {
        if (id !== 'custom' && MATERIALS[id].mus === p.mus && MATERIALS[id].muk === p.muk) p.material = id;
      });
    }

    function set(id, value) {
      var d = DEFS[id];
      if (d.type === 'range') value = roundTo(clamp(Number(value), d.min, d.max), d.step);
      else if (id === 'ramp') value = Number(value);
      else if (d.type === 'switch') value = !!value;
      p[id] = value;
      if (id === 'F') F0 = value;
      if (id === 'material' && value !== 'custom') { p.mus = MATERIALS[value].mus; p.muk = MATERIALS[value].muk; }
      if (id === 'mus' || id === 'muk') {
        if (p.muk > p.mus) p.muk = p.mus;       // трение скольжения не больше трения покоя
        matchMaterial();
      }
    }

    function reset() {
      p.F = F0;
      s.t = 0; s.x = 0; s.v = p.v0; s.moved = p.v0 !== 0;
    }

    // Силы в текущем состоянии (вдоль оси: вправо — плюс).
    function forces() {
      var c = coeffs();
      var N = p.m * g;
      var fmax = c.mus * N;
      var fk = c.muk * N;
      var fr, kind;
      if (s.v === 0) {
        if (Math.abs(p.F) <= fmax + EPS) { fr = -p.F; kind = 'static'; }   // покой: трение уравновешивает силу
        else { fr = -sgn(p.F) * fk; kind = 'kinetic'; }                    // силы хватает, чтобы тронуться
      } else {
        fr = -sgn(s.v) * fk;                                               // скольжение: против скорости
        kind = 'kinetic';
      }
      var R = p.F + fr;
      return { W: N, N: N, F: p.F, fr: zero(fr), R: zero(R), a: kind === 'static' ? 0 : R / p.m,
        kind: kind, fmax: fmax, fk: fk };
    }

    function advance(a, t) {
      s.x += s.v * t + 0.5 * a * t * t;
      s.v += a * t;
      s.t += t;
    }

    // Точный шаг: остановку внутри шага находим аналитически и продолжаем с остатком времени.
    function step(dt) {
      var left = dt;
      var guard = 0;
      while (left > 1e-12 && guard++ < 8) {
        var f = forces();
        if (s.v === 0) {
          if (f.kind === 'static') { s.t += left; break; }
          advance(f.a, left); s.moved = true; left = 0;
        } else {
          var sign = sgn(s.v);
          var next = s.v + f.a * left;
          if (next * sign <= 0) {
            var ts = -s.v / f.a;
            s.x += s.v * ts + 0.5 * f.a * ts * ts;
            s.v = 0; s.t += ts; left -= ts;
          } else { advance(f.a, left); left = 0; }
        }
      }
      if (p.ramp) p.F = clamp(p.F + p.ramp * dt, -F_MAX, F_MAX);
    }

    function record() {
      var f = forces();
      return { t: s.t, x: s.x, v: s.v, a: f.a, F: p.F, fr: f.fr, R: f.R };
    }

    // Ключ сообщения о состоянии и числа для подстановки.
    function status() {
      var f = forces();
      var key;
      if (f.kind === 'static') {
        if (s.moved && s.t > 0) key = 'stopped';
        else if (p.F === 0) key = 'idle';
        else if (Math.abs(p.F) >= 0.9 * f.fmax) key = 'staticLimit';
        else key = 'static';
        if (p.roll && key !== 'idle') key = 'r_static';
      } else {
        if (s.v === 0) key = 'willStart';
        else if (Math.abs(f.R) < EPS) key = 'uniform';
        else key = sgn(f.a) === sgn(s.v) ? 'accel' : 'decel';
        if (p.roll) key = 'r_' + key;
      }
      return { key: key, values: { fmax: f.fmax, fk: f.fk } };
    }

    function readouts(view) {
      var f = forces();
      var list = [
        { k: 't', v: s.t, d: 2, u: 's', big: true },
        { k: 'x', v: s.x, d: 2, u: 'm', big: true },
        { k: 'v', v: s.v, d: 2, u: 'ms', big: true },
        { k: 'a', v: f.a, d: 2, u: 'ms2', big: true },
        { k: 'F', v: p.F, d: 1, u: 'N' },
        { k: 'fr', v: f.fr, d: 1, u: 'N' },
        { k: 'R', v: f.R, d: 1, u: 'N' },
        { k: 'N', v: f.N, d: 1, u: 'N' },
        { k: 'W', v: f.W, d: 1, u: 'N' }
      ];
      if (view.limits) {
        list.push({ k: 'fmax', v: f.fmax, d: 1, u: 'N' }, { k: 'fk', v: f.fk, d: 1, u: 'N' });
      }
      return list;
    }

    reset();
    return {
      params: p, state: s, defs: DEFS, ui: UI, vectors: VECTORS, graphs: GRAPHS,
      set: set, reset: reset, step: step, forces: forces, record: record, status: status, readouts: readouts
    };
  }

  /* ---------- сцена ---------- */

  function el(name, attrs, parent) {
    var node = document.createElementNS(NS, name);
    Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, attrs[key]); });
    if (parent) parent.appendChild(node);
    return node;
  }

  function texture(material) {
    var line = function (d, stroke, width, opacity) {
      return '<path d="' + d + '" stroke="' + stroke + '" stroke-width="' + width + '" fill="none" opacity="' + (opacity || 1) + '"/>';
    };
    switch (material) {
      case 'ice':
        return line('M8 28 l24 -9 M46 66 l24 -9 M20 96 l16 -6', '#ffffff', 3, 0.95) +
          line('M0 0 V110', '#bfe0f3', 1, 0.7);
      case 'metal':
        return line('M0 14 H80 M0 38 H80 M0 62 H80 M0 86 H80', '#9aa6b8', 1.5, 0.9) +
          '<circle cx="6" cy="6" r="2.5" fill="#7b8aa5"/><circle cx="6" cy="102" r="2.5" fill="#7b8aa5"/>' +
          line('M0 0 V110', '#7b8aa5', 2);
      case 'wood':
        return line('M0 0 V110', '#7a5524', 2.5) +
          line('M0 22 C20 16 50 28 80 20 M0 55 C25 62 55 48 80 56 M0 90 C20 84 50 96 80 88', '#8a6234', 1.6, 0.55);
      case 'concrete':
        return '<circle cx="12" cy="20" r="2.4" fill="#9a9a9a"/><circle cx="48" cy="12" r="1.8" fill="#8f8f8f"/>' +
          '<circle cx="64" cy="48" r="2.6" fill="#a3a3a3"/><circle cx="22" cy="64" r="2" fill="#8f8f8f"/>' +
          '<circle cx="40" cy="92" r="2.8" fill="#9a9a9a"/><circle cx="70" cy="98" r="1.8" fill="#8f8f8f"/>' +
          line('M0 0 V110', '#9a9a9a', 2);
      case 'rubber':
        return line('M5 0 V110 M20 0 V110 M35 0 V110 M50 0 V110 M65 0 V110', '#2c2c33', 5, 0.9);
      default:
        return '<circle cx="10" cy="18" r="2" fill="#b8c4d3"/><circle cx="40" cy="50" r="2" fill="#b8c4d3"/>' +
          '<circle cx="66" cy="84" r="2" fill="#b8c4d3"/><circle cx="20" cy="92" r="2" fill="#b8c4d3"/>';
    }
  }

  function niceForce(value) {
    var steps = [1, 2, 5, 10, 20, 50, 100, 200, 500];
    for (var i = 0; i < steps.length; i++) if (value <= steps[i]) return steps[i];
    return 500;
  }

  function mountScene(box, text) {
    box.innerHTML = '';
    var svg = el('svg', { viewBox: '0 0 800 440', role: 'img', 'aria-label': text.sceneAlt }, box);
    var defs = el('defs', {}, svg);
    var sky = el('linearGradient', { id: 'iz-sky', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: 0, 'stop-color': '#ffffff' }, sky);
    el('stop', { offset: 1, 'stop-color': '#eaf5fd' }, sky);
    var pattern = el('pattern', { id: 'iz-tex', width: 80, height: 110, y: 290, patternUnits: 'userSpaceOnUse' }, defs);

    el('rect', { x: 0, y: 0, width: 800, height: 300, fill: 'url(#iz-sky)' }, svg);
    var ground = el('rect', { x: 0, y: 290, width: 800, height: 110 }, svg);
    var tex = el('rect', { x: 0, y: 290, width: 800, height: 110, fill: 'url(#iz-tex)' }, svg);
    el('rect', { x: 0, y: 400, width: 800, height: 40, fill: '#0b2a5b' }, svg);
    el('line', { x1: 0, y1: 290, x2: 800, y2: 290, stroke: '#0b2a5b', 'stroke-width': 3 }, svg);

    var ticks = [];
    for (var i = 0; i < 15; i++) {
      var t = el('g', {}, svg);
      el('line', { y1: 400, y2: 412, stroke: '#fff', 'stroke-width': 2 }, t);
      ticks.push({ g: t, label: el('text', { y: 432, 'text-anchor': 'middle', class: 'ruler-label' }, t), k: null });
    }
    el('text', { x: 790, y: 394, 'text-anchor': 'end', class: 'ruler-unit' }, svg).textContent = text.rulerUnit;

    var flag = el('g', {}, svg);
    el('line', { x1: 0, y1: 244, x2: 0, y2: 290, stroke: '#0b2a5b', 'stroke-width': 3 }, flag);
    el('path', { d: 'M0 244 L26 252 L0 260 Z', fill: '#b3261e' }, flag);

    var rollers = el('g', {}, svg);
    var wheels = [];
    for (var r = 0; r < 3; r++) {
      var wg = el('g', {}, rollers);
      el('circle', { r: 11, fill: '#c9d4e6', stroke: '#0b2a5b', 'stroke-width': 2 }, wg);
      el('path', { d: 'M-11 0 H11 M0 -11 V11', stroke: '#0b2a5b', 'stroke-width': 2 }, wg);
      wheels.push(wg);
    }

    var block = el('g', {}, svg);
    var body = el('rect', { rx: 8, fill: '#e8bd7b', stroke: '#0b2a5b', 'stroke-width': 3 }, block);
    var planks = el('path', { fill: 'none', stroke: '#b98a47', 'stroke-width': 2, opacity: 0.8 }, block);

    var vecs = {};
    VECTORS.forEach(function (key) {
      var g = el('g', { class: 'vec vec-' + key }, svg);
      vecs[key] = { g: g, line: el('line', {}, g), head: el('polygon', {}, g) };
    });
    var labels = {};
    var labelLayer = el('g', {}, svg);
    var mass = el('text', { 'text-anchor': 'middle', class: 'block-label' }, labelLayer);
    VECTORS.forEach(function (key) {
      var node = el('text', { class: 'vlabel vlabel-' + key }, labelLayer);
      var v = text.vec[key];
      node.appendChild(document.createTextNode(v.sym));
      if (v.sub) { var sub = el('tspan', { dy: 7, 'font-size': '72%' }, node); sub.textContent = v.sub; }
      var val = el('tspan', { dy: v.sub ? -7 : 0 }, node);
      labels[key] = { node: node, val: val, shown: '' };
    });
    var scaleG = el('g', {}, svg);
    el('path', { d: 'M685 34 V26 H790 V34 M685 30 H790', fill: 'none', stroke: '#0b2a5b', 'stroke-width': 2 }, scaleG);
    var scaleText = el('text', { x: 790, y: 20, 'text-anchor': 'end', class: 'scale-label' }, scaleG);

    var cache = { material: null };

    function arrow(key, x0, y0, dx, dy, len) {
      var v = vecs[key];
      if (len < 2) { v.g.style.display = 'none'; return; }
      v.g.style.display = '';
      var head = Math.min(18, len * 0.6);
      var hw = head * 0.55;
      var bx = x0 + dx * (len - head), by = y0 + dy * (len - head);
      v.line.setAttribute('x1', x0); v.line.setAttribute('y1', y0);
      v.line.setAttribute('x2', bx); v.line.setAttribute('y2', by);
      var tx = x0 + dx * len, ty = y0 + dy * len;
      v.head.setAttribute('points', tx + ',' + ty + ' ' + (bx - dy * hw) + ',' + (by + dx * hw) + ' ' + (bx + dy * hw) + ',' + (by - dx * hw));
    }

    function put(key, x, y, anchor, value, view, unit, visible) {
      var l = labels[key];
      var show = view.vec[key] && (visible || view.numbers);
      l.node.style.display = show ? '' : 'none';
      if (!show) return;
      l.node.setAttribute('x', x.toFixed(1)); l.node.setAttribute('y', y.toFixed(1));
      l.node.setAttribute('text-anchor', anchor);
      var shown = view.numbers ? ' = ' + text.fmt(value, 1) + ' ' + unit : '';
      if (shown !== l.shown) { l.val.textContent = shown; l.shown = shown; }
    }

    function update(inst, view) {
      var p = inst.params, st = inst.state, f = inst.forces();
      var unitN = text.units.N;

      if (cache.material !== p.material) {
        pattern.innerHTML = texture(p.material);
        ground.setAttribute('fill', MATERIALS[p.material].ground);
        cache.material = p.material;
      }
      pattern.setAttribute('patternTransform', 'translate(' + (-((st.x * PPM) % 80)).toFixed(2) + ' 0)');
      tex.setAttribute('fill', 'url(#iz-tex)');

      // линейка и флажок старта
      var cx = 400;
      var k0 = Math.floor(st.x - 7);
      ticks.forEach(function (tk, i) {
        var k = k0 + i;
        var sx = cx + (k - st.x) * PPM;
        tk.g.setAttribute('transform', 'translate(' + sx.toFixed(1) + ' 0)');
        if (tk.k !== k) { tk.label.textContent = String(k); tk.k = k; }
      });
      var fx = cx - st.x * PPM;
      flag.style.display = fx > -40 && fx < 840 ? '' : 'none';
      flag.setAttribute('transform', 'translate(' + fx.toFixed(1) + ' 0)');

      // брусок
      var w = 84 + 5 * p.m, h = 64 + 3 * p.m;
      var lift = p.roll ? 22 : 0;
      var top = 290 - lift - h;
      var cy = top + h / 2;
      body.setAttribute('x', cx - w / 2); body.setAttribute('y', top);
      body.setAttribute('width', w); body.setAttribute('height', h);
      planks.setAttribute('d', 'M' + (cx - w / 2 + 8) + ' ' + (top + h * 0.5) + ' H' + (cx + w / 2 - 8) +
        ' M' + (cx - w / 2 + 8) + ' ' + (top + h * 0.78) + ' H' + (cx + w / 2 - 8));
      mass.setAttribute('x', cx); mass.setAttribute('y', top + 26);
      mass.textContent = 'm = ' + text.fmt(p.m, 1) + ' ' + text.units.kg;
      rollers.style.display = p.roll ? '' : 'none';
      if (p.roll) {
        var angle = (st.x * PPM / 11) * 57.2958 / 2;
        wheels.forEach(function (wg, i) {
          wg.setAttribute('transform', 'translate(' + (cx + (i - 1) * w / 3) + ' 279) rotate(' + angle.toFixed(1) + ')');
        });
      }

      // масштаб векторов: 105 px на ближайшее «круглое» значение
      var biggest = Math.max(f.W, Math.abs(f.F), Math.abs(f.fr), Math.abs(f.R), 1);
      var scale = niceForce(biggest);
      var pxN = 105 / scale;
      scaleText.textContent = text.scale.replace('{n}', scale + ' ' + unitN);

      VECTORS.forEach(function (key) { vecs[key].g.style.opacity = view.vec[key] ? 1 : 0; });
      function shownArrow(key, x0, y0, dx, dy, len) {
        arrow(key, x0, y0, dx, dy, view.vec[key] ? len : 0);
      }

      var lw = f.W * pxN;
      shownArrow('W', cx, cy, 0, 1, lw);
      put('W', cx - 14, Math.min(Math.max(cy + lw + 8, 352), 392), 'end', f.W, view, unitN, true);
      shownArrow('N', cx, cy, 0, -1, f.N * pxN);
      put('N', cx + 14, cy - f.N * pxN - 4, 'start', f.N, view, unitN, true);

      var sF = f.F >= 0 ? 1 : -1;
      var yF = top + h * 0.3;
      var lF = Math.abs(f.F) * pxN;
      var xF = cx + sF * w / 2;
      shownArrow('F', xF, yF, sF, 0, lF);
      put('F', xF + sF * (lF + 10), yF + 7, sF > 0 ? 'start' : 'end', f.F, view, unitN, lF >= 2);

      var sR = f.fr >= 0 ? 1 : -1;
      var lr = Math.abs(f.fr) * pxN;
      shownArrow('fr', cx, 280, sR, 0, lr);
      put('fr', cx + sR * (lr + 10), 322, sR > 0 ? 'start' : 'end', f.fr, view, unitN, lr >= 2);

      var sN = f.R >= 0 ? 1 : -1;
      var lN = Math.abs(f.R) * pxN;
      shownArrow('R', cx, 62, sN, 0, lN);
      put('R', cx + sN * (lN + 10), 68, sN > 0 ? 'start' : 'end', f.R, view, unitN, lN >= 2);
    }

    return { update: update };
  }

  IZ.models.friction = { create: create, mountScene: mountScene, defs: DEFS, ui: UI, vectors: VECTORS, graphs: GRAPHS,
    materials: MATERIALS, rollMu: ROLL_MU, forceMax: F_MAX };
})();
