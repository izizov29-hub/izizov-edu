/*
 * IZIZOV EDU Simulator — общий движок интерактивных симуляций.
 * Страница лежит рядом с sim.json: tasks/…/<язык>/sim-NN/
 * Модель явления подключается отдельным файлом из assets/js/sims/ и регистрируется в IZ.models.
 * Здесь — всё общее: цикл анимации (фиксированный шаг, не зависит от частоты кадров),
 * кнопки «Запуск / Пауза / Сброс», элементы управления, переключатели отображения, показания,
 * графики от времени, методические блоки, режимы «самостоятельно» и «демонстрация».
 * Ничего не сохраняется и не отправляется: состояние живёт только в памяти вкладки.
 */
(function () {
  'use strict';

  var SITE_ROOT = new URL('../../', document.currentScript.src).href;
  var root = document.getElementById('sim');
  var DT = 1 / 240;        // шаг физики, с
  var SAMPLE = 0.02;       // шаг записи для графиков, с
  var TMAX = 60;           // симуляция останавливается на 60-й секунде
  var PLOT = { w: 640, h: 330, left: 66, right: 20, top: 30, bottom: 52 };

  var sim = null;          // содержимое sim.json текущего языка
  var lang = 'ru';
  var mode = 'student';
  var model = null;        // IZ.models[sim.model]
  var inst = null;         // экземпляр модели; не зависит от языка
  var hist = null;
  var nextSample = 0;
  var run = { playing: false, speed: 1, last: 0, acc: 0, raf: 0, lastGraph: 0, lastSync: 0 };
  var view = { vec: {}, numbers: true, limits: false };
  var dom = {};
  var scene = null;
  var statusText = '';
  var graphTab = 'v';

  /* ---------- тексты и числа ---------- */

  function S() { return IZ.i18n[lang].sim; }
  function M() { return S()[sim.model]; }

  function fill(text, params) {
    Object.keys(params || {}).forEach(function (name) { text = text.split('{' + name + '}').join(params[name]); });
    return text;
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Нижние индексы: F_{тр}
  function rich(text) { return esc(text).replace(/_\{([^}]*)\}/g, '<sub>$1</sub>'); }

  // Число с запятой и настоящим минусом; «−0» не бывает.
  function fmt(value, digits) {
    var n = Number(Number(value).toFixed(digits === undefined ? 2 : digits));
    if (n === 0) n = 0;
    return String(n).replace('-', '−').replace('.', ',');
  }

  // Значения на сцене и в показаниях: малые числа (0,15 Н) не округляются до одного знака.
  function fmtV(value, digits) {
    var a = Math.abs(value);
    return fmt(value, a > 0 && a < 1 ? Math.max(digits, 2) : digits);
  }

  function decimals(step) { var s = String(step), i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; }

  function niceStep(value) {
    var pow = Math.pow(10, Math.floor(Math.log(value) / Math.LN10));
    var f = value / pow;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * pow;
  }

  /* ---------- состояние и цикл ---------- */

  function newInstance() {
    inst = model.create(sim.config);
    model.vectors.forEach(function (key) { view.vec[key] = true; });
    resetSim();
  }

  function record() {
    var row = inst.record();
    Object.keys(row).forEach(function (key) { (hist[key] = hist[key] || []).push(row[key]); });
  }

  function resetSim() {
    pause();
    inst.reset();
    hist = {};
    record();
    nextSample = SAMPLE;
    run.acc = 0;
    if (dom.scene) { draw(); drawGraphs(); syncControls(); }
  }

  function play() {
    if (inst.state.t >= TMAX) resetSim();
    run.playing = true; run.last = 0;
    cancelAnimationFrame(run.raf);
    run.raf = requestAnimationFrame(frame);
    updateBar();
  }

  function pause() {
    run.playing = false;
    cancelAnimationFrame(run.raf);
    updateBar();
  }

  function frame(ts) {
    if (!run.playing) return;
    run.raf = requestAnimationFrame(frame);
    var real = run.last ? Math.min((ts - run.last) / 1000, 0.1) : 0;
    run.last = ts;
    run.acc += real * run.speed;
    while (run.acc >= DT) {
      inst.step(DT);
      run.acc -= DT;
      if (inst.state.t >= nextSample) { record(); nextSample += SAMPLE; }
      if (inst.state.t >= TMAX) { record(); pause(); break; }
    }
    draw();
    if (ts - run.lastGraph > 90 || !run.playing) { drawGraphs(); run.lastGraph = ts; }
    if (inst.params.ramp && ts - run.lastSync > 100) { syncControls(); run.lastSync = ts; }
  }

  /* ---------- рисование ---------- */

  function draw() {
    scene.update(inst, view);

    var st = inst.status();
    var text = st.key === 'idle' && inst.state.t >= TMAX ? '' : fill(M().status[st.key], {
      fmax: fmtV(st.values.fmax, 1), fk: fmtV(st.values.fk, 1)
    });
    if (inst.state.t >= TMAX) text = S().ended + ' ' + text;
    if (text !== statusText) { dom.status.innerHTML = rich(text); statusText = text; }

    dom.readouts.hidden = !view.numbers;
    if (view.numbers) {
      var shown = {};
      inst.readouts(view).forEach(function (r) {
        shown[r.k] = true;
        var cell = dom.readouts.querySelector('[data-readout="' + r.k + '"]');
        if (!cell) return;
        var value = fmtV(r.v, r.d) + ' ' + S().units[r.u];
        if (cell.textContent !== value) cell.textContent = value;
      });
      dom.readouts.querySelectorAll('[data-card]').forEach(function (card) { card.hidden = !shown[card.dataset.card]; });
    }
  }

  function plotSvg(def) {
    var labels = M().graphs[def.id];
    var n = hist.t.length;
    var tMax = [10, 20, 30, 60].filter(function (t) { return t >= hist.t[n - 1] - 1e-9; })[0] || 60;
    var lo = 0, hi = 0;
    def.series.forEach(function (s) {
      var data = hist[s.key];
      for (var i = 0; i < n; i++) { if (data[i] < lo) lo = data[i]; if (data[i] > hi) hi = data[i]; }
    });
    if (hi - lo < 1e-9) { lo = -1; hi = 1; }
    var yStep = niceStep((hi - lo) / 5);
    lo = Math.floor(lo / yStep - 1e-9) * yStep;
    hi = Math.ceil(hi / yStep + 1e-9) * yStep;
    var width = PLOT.w - PLOT.left - PLOT.right;
    var height = PLOT.h - PLOT.top - PLOT.bottom;
    function sx(t) { return PLOT.left + t / tMax * width; }
    function sy(y) { return PLOT.top + (hi - y) / (hi - lo) * height; }

    var out = '';
    var digits = yStep < 1 ? decimals(yStep) : 0;
    for (var y = lo; y <= hi + yStep / 2; y += yStep) {
      out += '<line class="g-grid" x1="' + PLOT.left + '" x2="' + (PLOT.w - PLOT.right) + '" y1="' + sy(y).toFixed(1) + '" y2="' + sy(y).toFixed(1) + '"/>' +
        '<text x="' + (PLOT.left - 8) + '" y="' + (sy(y) + 5).toFixed(1) + '" text-anchor="end">' + fmt(y, digits) + '</text>';
    }
    var xStep = niceStep(tMax / 5);
    for (var t = 0; t <= tMax + 1e-9; t += xStep) {
      out += '<line class="g-grid" y1="' + PLOT.top + '" y2="' + (PLOT.h - PLOT.bottom) + '" x1="' + sx(t).toFixed(1) + '" x2="' + sx(t).toFixed(1) + '"/>' +
        '<text x="' + sx(t).toFixed(1) + '" y="' + (PLOT.h - PLOT.bottom + 22) + '" text-anchor="middle">' + fmt(t, 0) + '</text>';
    }
    out += '<line class="g-axis" x1="' + PLOT.left + '" x2="' + (PLOT.w - PLOT.right) + '" y1="' + sy(0).toFixed(1) + '" y2="' + sy(0).toFixed(1) + '"/>' +
      '<line class="g-axis" x1="' + PLOT.left + '" x2="' + PLOT.left + '" y1="' + PLOT.top + '" y2="' + (PLOT.h - PLOT.bottom) + '"/>' +
      '<text class="g-label" x="' + PLOT.left + '" y="18">' + rich(labels.axis) + '</text>' +
      '<text class="g-label" x="' + (PLOT.w - PLOT.right) + '" y="' + (PLOT.h - 8) + '" text-anchor="end">' + esc(S().timeAxis) + '</text>';

    var stride = Math.max(1, Math.ceil(n / 600));
    def.series.forEach(function (s) {
      var data = hist[s.key];
      var pts = [];
      for (var i = 0; i < n; i += stride) pts.push(sx(hist.t[i]).toFixed(1) + ',' + sy(data[i]).toFixed(1));
      if ((n - 1) % stride) pts.push(sx(hist.t[n - 1]).toFixed(1) + ',' + sy(data[n - 1]).toFixed(1));
      out += '<polyline class="g-series ' + s.cls + '" points="' + pts.join(' ') + '"/>' +
        '<circle class="g-now ' + s.cls + '" r="6" cx="' + sx(hist.t[n - 1]).toFixed(1) + '" cy="' + sy(data[n - 1]).toFixed(1) + '"/>';
    });
    return '<svg viewBox="0 0 ' + PLOT.w + ' ' + PLOT.h + '" role="img" aria-label="' + esc(labels.title) + '">' + out + '</svg>';
  }

  function drawGraphs() {
    model.graphs.forEach(function (def) {
      var holder = dom.graphs.querySelector('[data-plot="' + def.id + '"]');
      if (holder) holder.innerHTML = plotSvg(def);
    });
  }

  /* ---------- разметка ---------- */

  function list(tag, items) {
    return '<' + tag + '>' + items.map(function (i) { return '<li>' + rich(i) + '</li>'; }).join('') + '</' + tag + '>';
  }

  function panel(title, body, open) {
    return '<details class="info"' + (open ? ' open' : '') + '><summary>' + esc(title) + '</summary>' + body + '</details>';
  }

  function infoViews(demo) {
    var s = S();
    var goal = '<p>' + rich(sim.goal) + '</p><h3>' + esc(s.objectives) + '</h3>' + list('ul', sim.objectives);
    var theory = sim.theory.map(function (t) { return '<p>' + rich(t) + '</p>'; }).join('') +
      '<h3>' + esc(s.formulas) + '</h3><ul class="formulas">' + sim.formulas.map(function (f) {
        return '<li><span class="formula">' + rich(f.f) + '</span> — ' + rich(f.d) + '</li>';
      }).join('') + '</ul>';
    var how = list('ul', sim.howto);
    return panel(s.goal, goal, !demo) + panel(s.theory, theory, false) + panel(s.howto, how, false);
  }

  function controlHtml(id) {
    var d = inst.defs[id];
    var m = M();
    var label = m.params[id];
    if (d.type === 'range') {
      return '<div class="ctl" data-ctl="' + id + '"><div class="ctl-head"><label for="p-' + id + '">' + rich(label) + '</label>' +
        '<output id="o-' + id + '" for="p-' + id + '"></output></div>' +
        '<div class="ctl-row"><button type="button" class="nudge" data-nudge="' + id + '" data-dir="-1" aria-label="' + esc(S().less + ': ' + label.replace(/_\{([^}]*)\}/g, '$1')) + '">−</button>' +
        '<input type="range" id="p-' + id + '" data-param="' + id + '" min="' + d.min + '" max="' + d.max + '" step="' + d.step + '">' +
        '<button type="button" class="nudge" data-nudge="' + id + '" data-dir="1" aria-label="' + esc(S().more + ': ' + label.replace(/_\{([^}]*)\}/g, '$1')) + '">+</button></div></div>';
    }
    if (d.type === 'select') {
      return '<div class="ctl" data-ctl="' + id + '"><label for="p-' + id + '">' + rich(label) + '</label>' +
        '<select id="p-' + id + '" data-param="' + id + '">' + d.options.map(function (o) {
          return '<option value="' + o + '">' + esc(m.options[id][o]) + '</option>';
        }).join('') + '</select></div>';
    }
    return '<div class="ctl" data-ctl="' + id + '"><button type="button" class="toggle ctl-switch" data-switch="' + id + '" aria-pressed="false">' + esc(label) + '</button></div>';
  }

  function controlsView() {
    var m = M();
    return '<aside class="sim-controls" aria-label="' + esc(S().controls) + '"><h2>' + esc(S().controls) + '</h2>' +
      inst.ui.map(function (group) {
        return '<fieldset class="ctl-group"><legend>' + esc(m.groups[group.id]) + '</legend>' +
          group.params.map(controlHtml).join('') + '</fieldset>';
      }).join('') + '</aside>';
  }

  function toggleView() {
    var m = M();
    return '<div class="sim-toggles" role="group" aria-label="' + esc(S().display) + '">' +
      inst.vectors.map(function (key) {
        return '<button type="button" class="chip chip-' + key + '" data-vec="' + key + '" aria-pressed="' + view.vec[key] + '" title="' + esc(m.vec[key].name) + '">' +
          '<i></i><span>' + rich(m.vec[key].sym + (m.vec[key].sub ? '_{' + m.vec[key].sub + '}' : '')) + '</span><span class="chip-name">' + esc(m.vec[key].name) + '</span></button>';
      }).join('') +
      '<button type="button" class="chip chip-plain" data-view="numbers" aria-pressed="' + view.numbers + '">' + esc(S().numbers) + '</button>' +
      '<button type="button" class="chip chip-plain" data-view="limits" aria-pressed="' + view.limits + '">' + esc(S().limits) + '</button></div>';
  }

  function readoutsView() {
    var m = M();
    var items = inst.readouts({ limits: true });
    return '<dl class="sim-readouts" id="readouts">' + items.map(function (r) {
      return '<div class="' + (r.big ? 'big' : '') + '" data-card="' + r.k + '"><dt>' + rich(m.readout[r.k]) + '</dt><dd data-readout="' + r.k + '"></dd></div>';
    }).join('') + '</dl>';
  }

  function graphsView() {
    var m = M();
    return '<section class="sim-graphs" aria-label="' + esc(S().graphs) + '"><h2>' + esc(S().graphs) + '</h2>' +
      '<div class="tabs" role="group" aria-label="' + esc(S().graphs) + '">' + model.graphs.map(function (def) {
        return '<button type="button" class="toggle" data-tab="' + def.id + '" aria-pressed="' + (graphTab === def.id) + '">' + rich(m.graphs[def.id].tab) + '</button>';
      }).join('') + '</div>' +
      '<div class="plots">' + model.graphs.map(function (def) {
        var legend = def.series.length > 1 ? '<ul class="plot-legend">' + def.series.map(function (s) {
          return '<li class="' + s.cls + '">' + rich(m.graphs[def.id].series[s.key]) + '</li>';
        }).join('') + '</ul>' : '';
        return '<figure class="plot' + (graphTab === def.id ? ' is-active' : '') + '" data-fig="' + def.id + '"><figcaption>' + rich(m.graphs[def.id].title) + '</figcaption>' + legend +
          '<div class="graph" data-plot="' + def.id + '"></div></figure>';
      }).join('') + '</div></section>';
  }

  function barView(demo) {
    var s = S();
    return '<div class="sim-bar">' +
      '<button type="button" class="btn btn-primary" id="play"></button>' +
      '<button type="button" class="btn" id="reset">' + esc(s.reset) + '</button>' +
      '<label class="sim-speed"><span>' + esc(s.speed) + '</span><select id="speed">' + [0.25, 0.5, 1, 2].map(function (v) {
        return '<option value="' + v + '"' + (run.speed === v ? ' selected' : '') + '>' + fmt(v, 2).replace(/,?0+$/, '') + '×</option>';
      }).join('') + '</select></label>' +
      (demo && document.fullscreenEnabled ? '<button type="button" class="btn" id="full">' + esc(s.fullscreen) + '</button>' : '') + '</div>';
  }

  function tasksView() {
    var s = S();
    return '<section class="sim-block"><h2>' + esc(s.tasks) + '</h2><p class="note">' + esc(s.tasksNote) + '</p><ol class="tasks">' +
      sim.tasks.map(function (t, i) {
        return '<li><h3>' + rich(t.title) + '</h3><p>' + rich(t.text) + '</p>' +
          '<button type="button" class="btn" data-preset="' + i + '">' + esc(s.setUp) + '</button></li>';
      }).join('') + '</ol></section>';
  }

  function scenesView() {
    var s = S();
    return '<div class="sim-scenes" role="group" aria-label="' + esc(s.scenes) + '"><span>' + esc(s.scenes) + ':</span>' +
      sim.tasks.map(function (t, i) {
        return '<button type="button" class="btn" data-preset="' + i + '">' + rich(t.short) + '</button>';
      }).join('') + '</div>';
  }

  function questionsView() {
    var s = S();
    return '<section class="sim-block"><h2>' + esc(demoTitle()) + '</h2>' + list('ul', sim.questions) + '</section>';
  }

  function demoTitle() { return mode === 'demo' ? S().discussion : S().questions; }

  function render() {
    var s = S();
    var demo = mode === 'demo';
    document.documentElement.lang = IZ.i18n[lang].htmlLang;
    document.title = sim.title + ' — IZIZOV EDU';
    document.getElementById('logo').href = SITE_ROOT + '#/' + lang;
    document.querySelectorAll('.lang-switch button').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    });
    root.classList.toggle('sim-demo', demo);

    var subject = IZ.subjects.filter(function (x) { return x.id === sim.subject; })[0];
    var classText = IZ.i18n[lang].classN.replace('{n}', parseInt(sim.cls, 10));

    root.innerHTML =
      '<a class="back-link" href="' + SITE_ROOT + '#/' + lang + '/' + sim.subject + '/' + sim.cls + '">← ' + esc(subject.name[lang] + '. ' + classText) + '</a>' +
      '<p class="eyebrow">IZIZOV EDU Simulator · ' + esc(IZ.i18n[lang].lessonN.replace('{n}', sim.lesson)) + '</p>' +
      '<h1>' + esc(sim.title) + '</h1>' +
      '<p class="constant">' + rich(sim.constant) + '</p>' +
      '<div class="modes" role="group" aria-label="' + esc(s.mode) + '">' + ['student', 'demo'].map(function (m) {
        return '<button type="button" class="mode" data-mode="' + m + '" aria-pressed="' + (mode === m) + '">' + esc(m === 'demo' ? s.modeDemo : s.modeStudent) + '</button>';
      }).join('') + '</div>' +
      infoViews(demo) +
      (demo ? scenesView() : '') +
      '<div class="sim-work" id="work">' +
        '<div class="sim-main"><div class="sim-top"><figure class="sim-scene" id="scene"></figure>' + barView(demo) + '</div>' +
          '<p class="sim-status" id="status" role="status"></p>' + toggleView() + readoutsView() + '</div>' +
        controlsView() + graphsView() +
      '</div>' +
      (demo ? '' : tasksView()) + questionsView() +
      panel(s.assumptions, list('ul', sim.assumptions), false) +
      '<p class="privacy note">' + esc(s.privacy) + '</p>' +
      '<p class="teacher">' + esc(s.teacher) + '</p>';

    dom = {
      work: root.querySelector('#work'), scene: root.querySelector('#scene'), status: root.querySelector('#status'),
      readouts: root.querySelector('#readouts'), graphs: root.querySelector('.sim-graphs'), play: root.querySelector('#play')
    };
    var text = Object.create(M());
    text.fmt = fmtV; text.units = s.units; text.scale = s.scale; text.rulerUnit = s.units.m;
    scene = model.mountScene(dom.scene, text);
    statusText = '';
    syncControls();
    updateBar();
    draw();
    drawGraphs();
  }

  /* ---------- элементы управления ---------- */

  function updateBar() {
    if (!dom.play) return;
    var s = S();
    dom.play.textContent = run.playing ? '⏸ ' + s.pause : '▶ ' + s.play;
    dom.play.setAttribute('aria-pressed', String(run.playing));
  }

  function outputText(id, value) {
    var d = inst.defs[id];
    var out = fmt(value, decimals(d.step));
    if (d.unit) out += ' ' + S().units[d.unit];
    if (d.arrow && value !== 0) out += value > 0 ? ' →' : ' ←';
    return out;
  }

  function syncControls() {
    if (!dom.work) return;
    Object.keys(inst.defs).forEach(function (id) {
      var d = inst.defs[id];
      var value = inst.params[id];
      var disabled = d.disabled ? d.disabled(inst) : false;
      var input = dom.work.querySelector('[data-param="' + id + '"]');
      if (input) {
        if (document.activeElement !== input || d.type === 'select') input.value = value;
        input.disabled = disabled;
        var out = dom.work.querySelector('#o-' + id);
        if (out) out.textContent = outputText(id, value);
        dom.work.querySelectorAll('[data-nudge="' + id + '"]').forEach(function (b) { b.disabled = disabled; });
      }
      var sw = dom.work.querySelector('[data-switch="' + id + '"]');
      if (sw) sw.setAttribute('aria-pressed', String(!!value));
    });
  }

  function changeParam(id, value) {
    inst.set(id, value);
    syncControls();
    if (inst.defs[id].restart) resetSim(); else draw();
  }

  function applyPreset(index) {
    var preset = sim.tasks[index].preset;
    Object.keys(preset).forEach(function (id) { inst.set(id, preset[id]); });
    resetSim();
    dom.work.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  root.addEventListener('input', function (event) {
    var el = event.target;
    if (el.dataset && el.dataset.param && el.type === 'range') changeParam(el.dataset.param, el.value);
  });

  root.addEventListener('change', function (event) {
    var el = event.target;
    if (el.dataset && el.dataset.param && el.tagName === 'SELECT') changeParam(el.dataset.param, el.value);
    else if (el.id === 'speed') run.speed = Number(el.value);
  });

  document.addEventListener('click', function (event) {
    var lb = event.target.closest('.lang-switch button');
    if (lb) { switchLang(lb.dataset.lang); return; }
    var target = event.target.closest('button');
    if (!target || !root.contains(target) || !sim) return;
    var d = target.dataset;
    if (d.mode) { mode = d.mode; render(); return; }
    if (target.id === 'play') { run.playing ? pause() : play(); return; }
    if (target.id === 'reset') { resetSim(); return; }
    if (target.id === 'full') {
      if (document.fullscreenElement) document.exitFullscreen(); else dom.work.requestFullscreen();
      return;
    }
    if (d.vec) { view.vec[d.vec] = !view.vec[d.vec]; target.setAttribute('aria-pressed', String(view.vec[d.vec])); draw(); return; }
    if (d.view) { view[d.view] = !view[d.view]; target.setAttribute('aria-pressed', String(view[d.view])); draw(); return; }
    if (d.tab) {
      graphTab = d.tab;
      root.querySelectorAll('[data-tab]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.tab === graphTab)); });
      root.querySelectorAll('[data-fig]').forEach(function (f) { f.classList.toggle('is-active', f.dataset.fig === graphTab); });
      return;
    }
    if (d.nudge) {
      var def = inst.defs[d.nudge];
      changeParam(d.nudge, inst.params[d.nudge] + Number(d.dir) * (def.nudge || def.step));
      return;
    }
    if (d.switch) { changeParam(d.switch, !inst.params[d.switch]); return; }
    if (d.preset !== undefined) applyPreset(Number(d.preset));
  });

  document.addEventListener('fullscreenchange', function () {
    if (dom.work) dom.work.classList.toggle('is-full', document.fullscreenElement === dom.work);
  });

  /* ---------- загрузка и язык ---------- */

  function load(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (response) {
      if (!response.ok) throw new Error(response.status);
      return response.json();
    });
  }

  function switchLang(next) {
    if (!sim || next === lang) return;
    var relative = (sim.translations && sim.translations[next]) || '../../' + next + '/' + sim.slug + '/';
    var page = new URL(relative, location.href);
    load(new URL('sim.json', page).href).then(function (data) {
      sim = data;
      lang = data.lang;
      try { localStorage.setItem('iz-lang', lang); } catch (e) { /* не критично */ }
      history.replaceState(null, '', page.href);
      render();
    }).catch(function () {
      root.insertAdjacentHTML('afterbegin', '<p class="warning" role="alert">' + esc(IZ.i18n[lang].engine.noTranslation) + '</p>');
    });
  }

  // Подключается после файла модели, поэтому IZ.models уже заполнен.
  load('sim.json').then(function (data) {
    sim = data;
    lang = data.lang === 'kz' ? 'kz' : 'ru';
    model = IZ.models[sim.model];
    newInstance();
    render();
  }).catch(function () {
    lang = document.documentElement.lang === 'kk' ? 'kz' : 'ru';
    root.innerHTML = '<div class="empty"><p>' + esc(IZ.i18n[lang].engine.loadError) + '</p>' +
      '<button type="button" class="btn btn-primary" onclick="location.reload()">' + esc(IZ.i18n[lang].engine.retry) + '</button></div>';
  });
})();
