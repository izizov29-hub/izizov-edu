/*
 * IZIZOV EDU Lab — общий движок виртуальных лабораторных работ.
 * Страница лежит рядом с lab.json: tasks/…/<язык>/lab-NN/
 * Установка (приборы и измерения) подключается отдельным файлом из assets/js/labs/
 * и регистрируется в IZ.apparatus. Здесь — всё общее: теория, этапы, таблица,
 * график, проверка, баллы, вывод и режимы.
 * Данные ученика живут только в памяти вкладки: никуда не отправляются и не сохраняются.
 */
(function () {
  'use strict';

  var SITE_ROOT = new URL('../../', document.currentScript.src).href;
  var root = document.getElementById('lab');
  var MAX_ROWS = 6;
  var PLOT = { w: 640, h: 440, left: 62, right: 22, top: 34, bottom: 56 };

  var lab = null;   // содержимое lab.json текущего языка
  var lang = 'ru';
  var state = null; // не зависит от языка
  var rig = null;   // смонтированная установка
  var scale = null; // масштаб последнего построенного графика

  /* ---------- тексты и числа ---------- */

  function fill(text, params) {
    Object.keys(params || {}).forEach(function (name) {
      text = text.replace('{' + name + '}', params[name]);
    });
    return text;
  }

  function ui(key, params) { return fill(IZ.i18n[lang].lab[key], params); }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Нижние индексы: F_{упр}
  function rich(text) {
    return esc(text).replace(/_\{([^}]*)\}/g, '<sub>$1</sub>');
  }

  function parseNumber(value) {
    var text = String(value).replace(/\s/g, '').replace(',', '.');
    return /^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(text) ? Number(text) : NaN;
  }

  function format(value, digits) {
    return String(Number(value.toFixed(digits === undefined ? 4 : digits))).replace('.', ',');
  }

  function close(value, expected, tolerance) {
    return !isNaN(value) && Math.abs(value - expected) <= tolerance + 1e-9;
  }

  function shuffle(length) {
    var list = [];
    for (var i = 0; i < length; i++) list.push(i);
    for (var k = list.length - 1; k > 0; k--) {
      var j = Math.floor(Math.random() * (k + 1));
      var tmp = list[k]; list[k] = list[j]; list[j] = tmp;
    }
    return list;
  }

  function apparatus() { return IZ.apparatus[lab.apparatus]; }

  /* ---------- состояние ---------- */

  function newState(mode) {
    return {
      mode: mode || 'student',
      app: apparatus().create(lab.config),
      safety: [], safetyPerm: shuffle(lab.safety.options.length),
      plan: lab.plan.map(function () { return null; }),
      planPerm: lab.plan.map(function (p) { return shuffle(p.options.length); }),
      fields: {}, returned: null,
      rows: [],
      graph: { built: false, line: 100, point: 25, f: '', x: '', k: '' },
      answers: lab.questions.map(function (q) { return q.type === 'numeric' ? '' : null; }),
      answerPerm: lab.questions.map(function (q) { return q.options ? shuffle(q.options.length) : []; }),
      conclusion: '',
      marks: {},  // результат последней проверки этапа
      first: {},  // баллы за первую проверку этапа
      demo: { rows: [], values: false, line: false }
    };
  }

  /* ---------- проверка этапов ---------- */

  function filled(value) { return String(value === undefined ? '' : value).trim() !== ''; }

  var checks = {
    // Этап 1: техника безопасности и план опыта (по 1 баллу).
    safety: function () {
      if (!state.safety.length || state.plan.indexOf(null) !== -1) return { error: 'needAll' };
      var right = state.safety.every(function (i) { return lab.safety.correct.indexOf(i) !== -1; });
      var rules = right && state.safety.length >= lab.safety.minimum;
      var plan = state.plan.map(function (a, i) { return a === lab.plan[i].answer; });
      return { score: (rules ? 1 : 0) + (plan.every(Boolean) ? 1 : 0), rules: rules, plan: plan };
    },

    // Этап 2: измерения. 1 балл — основная величина, 1 балл — отсчёты и перевод единиц.
    measure: function () {
      var A = apparatus();
      var groups = A.columns.filter(function (c) { return c.group; });
      var complete = state.rows.length >= lab.config.minTrials &&
        A.fields.every(function (f) { return filled(state.fields[f.id]); }) &&
        state.rows.every(function (row) {
          return groups.every(function (c) { return filled(row.values[c.id]); });
        });
      if (!complete) return { error: 'needRows' };

      var ok = { 1: true, 2: true };
      var fields = {};
      A.fields.forEach(function (f) {
        var e = f.expected(state.app, lab.config);
        fields[f.id] = close(parseNumber(state.fields[f.id]), e.value, e.tolerance);
        if (!fields[f.id]) ok[2] = false;
      });
      var rows = state.rows.map(function (row) {
        var marks = {};
        groups.forEach(function (c) {
          var e = c.expected(row, lab.config);
          marks[c.id] = close(parseNumber(row.values[c.id]), e.value, e.tolerance);
          if (!marks[c.id]) ok[c.group] = false;
        });
        return marks;
      });
      return { score: (ok[1] ? 1 : 0) + (ok[2] ? 1 : 0), rows: rows, fields: fields };
    },

    // Этап 3: прямая на графике (1 балл) и коэффициент по ней и по таблице (1 балл).
    graph: function () {
      var A = apparatus();
      var g = state.graph;
      var points = graphPoints(state.rows);
      if (!g.built || points.length < lab.config.minTrials) return { error: 'needGraph' };
      if (![g.f, g.x, g.k].every(filled) ||
        !state.rows.every(function (row) { return filled(row.values[A.coefficient.column]); })) {
        return { error: 'needK' };
      }

      var fit = bestSlope(points);
      var slope = lineSlope();
      var line = close(slope, fit, 0.07 * fit);

      var rows = state.rows.map(function (row) {
        var y = parseNumber(row.values[A.graph.y]);
        var x = parseNumber(row.values[A.graph.x]);
        return x > 0 && close(parseNumber(row.values[A.coefficient.column]), y / x, 0.03 * y / x + 0.5);
      });

      var f = parseNumber(g.f);
      var x = parseNumber(g.x);
      var k = parseNumber(g.k);
      var truth = A.coefficient.expected(state.app, lab.config);
      // Точка лежит на проведённой прямой и взята не у самого начала координат.
      var onLine = x >= 0.3 * scale.xMax && close(f, slope * x, Math.max(0.04 * f, scale.yMinor));
      var value = x > 0 && close(k, f / x, 0.03 * f / x + 0.5) && close(k, truth, 0.08 * truth);

      return {
        score: (line ? 1 : 0) + (value && onLine && rows.every(Boolean) ? 1 : 0),
        line: line, point: onLine, k: value, rows: rows
      };
    },

    // Этап 4: контрольные вопросы, балл пропорционален числу верных ответов.
    questions: function () {
      var complete = state.answers.every(function (a, i) {
        return lab.questions[i].type === 'numeric' ? !isNaN(parseNumber(a)) : a !== null;
      });
      if (!complete) return { error: 'needAll' };
      var parts = state.answers.map(function (a, i) {
        var q = lab.questions[i];
        return q.type === 'numeric' ? close(parseNumber(a), q.answer, q.tolerance || 0) : a === q.answer;
      });
      var right = parts.filter(Boolean).length;
      return { score: Math.floor(2 * right / parts.length + 1e-9), parts: parts };
    }
  };

  var STEPS = ['safety', 'measure', 'graph', 'questions'];

  /* ---------- график ---------- */

  function graphPoints(rows) {
    var g = apparatus().graph;
    return rows.map(function (row) {
      return { x: parseNumber(row.values[g.x]), y: parseNumber(row.values[g.y]) };
    }).filter(function (p) { return p.x > 0 && p.y > 0; });
  }

  function bestSlope(points) {
    var xy = 0;
    var xx = 0;
    points.forEach(function (p) { xy += p.x * p.y; xx += p.x * p.x; });
    return xy / xx;
  }

  function niceStep(value) {
    var power = Math.pow(10, Math.floor(Math.log10(value)));
    var n = value / power;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * power;
  }

  function makeScale(points) {
    var xTop = Math.max.apply(null, points.map(function (p) { return p.x; })) * 1.15;
    var yTop = Math.max.apply(null, points.map(function (p) { return p.y; })) * 1.15;
    var xMajor = niceStep(xTop / 5);
    var yMajor = niceStep(yTop / 5);
    var s = {
      xMajor: xMajor, yMajor: yMajor, xMinor: xMajor / 5, yMinor: yMajor / 5,
      xMax: Math.ceil(xTop / xMajor - 1e-9) * xMajor,
      yMax: Math.ceil(yTop / yMajor - 1e-9) * yMajor,
      width: PLOT.w - PLOT.left - PLOT.right,
      height: PLOT.h - PLOT.top - PLOT.bottom
    };
    s.x = function (v) { return PLOT.left + v / s.xMax * s.width; };
    s.y = function (v) { return PLOT.h - PLOT.bottom - v / s.yMax * s.height; };
    return s;
  }

  // Наклон прямой ученика в единицах величин (ползунок задаёт угол на экране).
  function lineSlope() {
    var angle = state.graph.line / 1000 * Math.PI / 2;
    return Math.tan(angle) * (scale.yMax / scale.height) / (scale.xMax / scale.width);
  }

  function gridSvg(s) {
    var out = '';
    var i, v;
    var xCount = Math.round(s.xMax / s.xMinor);
    var yCount = Math.round(s.yMax / s.yMinor);
    for (i = 0; i <= xCount; i++) {
      v = i * s.xMinor;
      out += '<line class="' + (i % 5 ? 'g-minor' : 'g-grid') + '" x1="' + s.x(v) + '" y1="' + s.y(0) +
        '" x2="' + s.x(v) + '" y2="' + s.y(s.yMax) + '"/>';
      if (i % 5 === 0) out += '<text x="' + s.x(v) + '" y="' + (s.y(0) + 20) + '" text-anchor="middle">' + format(v, 6) + '</text>';
    }
    for (i = 0; i <= yCount; i++) {
      v = i * s.yMinor;
      out += '<line class="' + (i % 5 ? 'g-minor' : 'g-grid') + '" x1="' + s.x(0) + '" y1="' + s.y(v) +
        '" x2="' + s.x(s.xMax) + '" y2="' + s.y(v) + '"/>';
      if (i && i % 5 === 0) out += '<text x="' + (s.x(0) - 8) + '" y="' + (s.y(v) + 5) + '" text-anchor="end">' + format(v, 6) + '</text>';
    }
    return out +
      '<line class="g-axis" x1="' + s.x(0) + '" y1="' + s.y(0) + '" x2="' + s.x(s.xMax) + '" y2="' + s.y(0) + '"/>' +
      '<line class="g-axis" x1="' + s.x(0) + '" y1="' + s.y(0) + '" x2="' + s.x(0) + '" y2="' + s.y(s.yMax) + '"/>' +
      '<text class="g-label" x="' + s.x(s.xMax) + '" y="' + (PLOT.h - 10) + '" text-anchor="end">' + esc(lab.graph.xLabel) + '</text>' +
      '<text class="g-label" x="10" y="20">' + esc(lab.graph.yLabel) + '</text>';
  }

  function lineEnd(s, slope) {
    var x = Math.min(s.xMax, s.yMax / slope);
    return { x: x, y: slope * x };
  }

  function lineSvg(s, slope, series) {
    var end = lineEnd(s, slope);
    return '<line class="g-line g-line-' + series + '" x1="' + s.x(0) + '" y1="' + s.y(0) +
      '" x2="' + s.x(end.x) + '" y2="' + s.y(end.y) + '"/>';
  }

  function dotsSvg(s, points, series) {
    return points.map(function (p) {
      return '<circle class="g-dot g-dot-' + series + '" cx="' + s.x(p.x) + '" cy="' + s.y(p.y) + '" r="7"/>';
    }).join('');
  }

  function svgBox(content, label) {
    return '<svg viewBox="0 0 ' + PLOT.w + ' ' + PLOT.h + '" role="img" aria-label="' + esc(label) + '">' + content + '</svg>';
  }

  function drawGraph() {
    var box = root.querySelector('#plot');
    if (!box) return;
    var points = graphPoints(state.rows);
    scale = makeScale(points);
    var slope = lineSlope();
    var x = state.graph.point / 100 * lineEnd(scale, slope).x;
    var y = slope * x;
    box.innerHTML = svgBox(gridSvg(scale) + lineSvg(scale, slope, 1) + dotsSvg(scale, points, 1) +
      '<path class="g-guide" d="M' + scale.x(x) + ' ' + scale.y(0) + 'V' + scale.y(y) + 'H' + scale.x(0) + '"/>' +
      '<circle class="g-cursor" cx="' + scale.x(x) + '" cy="' + scale.y(y) + '" r="8"/>', lab.graph.alt);
  }

  /* ---------- разметка ---------- */

  function list(tag, items) {
    return '<' + tag + '>' + items.map(function (t) { return '<li>' + rich(t) + '</li>'; }).join('') + '</' + tag + '>';
  }

  function details(title, body, open) {
    return '<details class="info"' + (open ? ' open' : '') + '><summary>' + esc(title) + '</summary><div>' + body + '</div></details>';
  }

  function infoView() {
    var criteria = lab.criteria.map(function (c) {
      return '<h3>' + rich(c.title) + ' — ' + c.points + ' ' + esc(ui('pointsShort')) + '</h3>' + list('ul', c.descriptors);
    }).join('') + '<p><b>' + esc(ui('gradeScale')) + '</b> ' + esc(lab.gradeScale) + '</p>';

    return '<div class="infos">' +
      details(ui('goal'), '<p>' + rich(lab.goal) + '</p><h3>' + esc(ui('objectives')) + '</h3>' + list('ul', lab.objectives), true) +
      details(ui('equipment'), list('ul', lab.equipment)) +
      details(ui('theory'), lab.theory.map(function (p) { return '<p>' + rich(p) + '</p>'; }).join('')) +
      details(ui('procedure'), list('ol', lab.procedure)) +
      details(ui('criteria'), criteria) +
      '</div>';
  }

  function stepStart(number, id) {
    return '<section class="step" id="step-' + id + '"><h2><span class="step-number">' + number + '</span> ' +
      esc(lab.steps[id]) + '</h2>';
  }

  function checkRow(id) {
    return '<div class="check-row"><button type="button" class="btn btn-primary" data-check="' + id + '">' +
      esc(ui('check')) + '</button><p class="step-score" data-score="' + id + '" role="status"></p></div>' +
      '<p class="warning" data-warn="' + id + '" role="alert"></p>';
  }

  function safetyView() {
    return stepStart(1, 'safety') +
      '<fieldset><legend>' + rich(lab.safety.question) + '</legend>' +
      state.safetyPerm.map(function (i) {
        return '<label class="choice"><input type="checkbox" data-safety="' + i + '"' +
          (state.safety.indexOf(i) !== -1 ? ' checked' : '') + '><span>' + rich(lab.safety.options[i]) + '</span></label>';
      }).join('') + '</fieldset>' +
      '<div class="plan">' + lab.plan.map(function (p, n) {
        return '<label><span>' + esc(p.label) + '</span><select data-plan="' + n + '">' +
          '<option value="">' + esc(ui('choose')) + '</option>' +
          state.planPerm[n].map(function (i) {
            return '<option value="' + i + '"' + (state.plan[n] === i ? ' selected' : '') + '>' + esc(p.options[i]) + '</option>';
          }).join('') + '</select></label>';
      }).join('') + '</div>' + checkRow('safety') + '</section>';
  }

  function input(attrs, value, label) {
    return '<input type="text" inputmode="decimal" autocomplete="off" ' + attrs + ' value="' + esc(value || '') +
      '" aria-label="' + esc(label) + '">';
  }

  function tableView() {
    var A = apparatus();
    var head = '<tr><th>' + esc(ui('trial')) + '</th>' + A.columns.map(function (c) {
      return '<th>' + rich(lab.columns[c.id]) + '</th>';
    }).join('') + '<th><span class="visually-hidden">' + esc(ui('remove')) + '</span></th></tr>';

    var body = state.rows.map(function (row, n) {
      return '<tr><th scope="row">' + (n + 1) + '</th>' + A.columns.map(function (c) {
        var name = lab.columns[c.id];
        var cell = c.auto ? '<output>' + format(c.auto(row)) + '</output>'
          : input('data-row="' + n + '" data-col="' + c.id + '"', row.values[c.id], name + ', ' + ui('trial') + ' ' + (n + 1));
        return '<td data-label="' + esc(name.replace(/_\{|\}/g, '')) + '">' + cell + '</td>';
      }).join('') + '<td class="cell-remove"><button type="button" class="remove" data-remove="' + n + '" aria-label="' +
        esc(ui('remove') + ' ' + (n + 1)) + '">✕</button></td></tr>';
    }).join('');

    if (!state.rows.length) {
      return '<p class="empty-table">' + esc(ui('noRows')) + '</p>';
    }
    return '<div class="table-wrap"><table class="data"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
  }

  function measureView() {
    var A = apparatus();
    return stepStart(2, 'measure') +
      '<div id="rig"></div>' +
      '<div class="record-row"><button type="button" class="btn btn-primary" data-action="record">' + esc(ui('record')) +
      '</button><p class="note" id="record-note" role="status"></p></div>' +
      '<div class="fields">' + A.fields.map(function (f) {
        return '<label><span>' + rich(lab.fields[f.id]) + '</span>' +
          input('data-field="' + f.id + '"', state.fields[f.id], lab.fields[f.id].replace(/_\{|\}/g, '')) + '</label>';
      }).join('') + '</div>' +
      '<div id="table">' + tableView() + '</div>' +
      '<fieldset class="returned"><legend>' + rich(lab.returnedQuestion) + '</legend>' +
      ['yes', 'no'].map(function (v) {
        return '<label class="choice"><input type="radio" name="returned" value="' + v + '"' +
          (state.returned === v ? ' checked' : '') + '><span>' + esc(ui(v)) + '</span></label>';
      }).join('') + '</fieldset>' +
      checkRow('measure') + '</section>';
  }

  function graphView() {
    var g = state.graph;
    var ready = graphPoints(state.rows).length >= lab.config.minTrials;
    var body = '<p>' + rich(lab.graph.instruction) + '</p>';

    if (!g.built || !ready) {
      body += '<button type="button" class="btn" data-action="build"' + (ready ? '' : ' disabled') + '>' + esc(ui('buildGraph')) + '</button>' +
        (ready ? '' : '<p class="note">' + esc(ui('needGraph', { n: lab.config.minTrials })) + '</p>');
    } else {
      body += '<div class="graph" id="plot"></div>' +
        '<div class="slider"><label for="line">' + esc(ui('lineSlider')) + '</label><div>' +
        '<button type="button" class="nudge" data-nudge="-3" aria-label="' + esc(ui('lineDown')) + '">−</button>' +
        '<input type="range" id="line" min="10" max="990" value="' + g.line + '">' +
        '<button type="button" class="nudge" data-nudge="3" aria-label="' + esc(ui('lineUp')) + '">+</button></div></div>' +
        '<div class="slider"><label for="point">' + esc(ui('pointSlider')) + '</label><div>' +
        '<input type="range" id="point" min="5" max="100" value="' + g.point + '"></div></div>';
    }

    body += '<div class="fields">' +
      ['f', 'x', 'k'].map(function (id) {
        return '<label><span>' + rich(lab.graph.fields[id]) + '</span>' +
          input('data-graph="' + id + '"', g[id], lab.graph.fields[id].replace(/_\{|\}/g, '')) + '</label>';
      }).join('') + '</div>';

    return stepStart(3, 'graph') + body + checkRow('graph') + '</section>';
  }

  function questionsView() {
    return stepStart(4, 'questions') + lab.questions.map(function (q, n) {
      var field = q.type === 'numeric'
        ? '<label class="number-row">' + input('data-answer="' + n + '"', state.answers[n], ui('answer')) +
          '<span class="unit">' + rich(q.unit) + '</span></label>'
        : state.answerPerm[n].map(function (i) {
          return '<label class="choice"><input type="radio" name="q' + n + '" data-answer="' + n + '" value="' + i + '"' +
            (state.answers[n] === i ? ' checked' : '') + '><span>' + rich(q.options[i]) + '</span></label>';
        }).join('');
      return '<fieldset data-question="' + n + '"><legend>' + (n + 1) + '. ' + rich(q.text) + '</legend>' + field +
        '<p class="explanation" hidden></p></fieldset>';
    }).join('') + checkRow('questions') + '</section>';
  }

  function conclusionView() {
    return stepStart(5, 'conclusion') +
      '<p>' + rich(lab.conclusion.task) + '</p>' + list('ul', lab.conclusion.hints) +
      '<textarea id="conclusion" rows="5" maxlength="1500" aria-label="' + esc(lab.steps.conclusion) + '">' +
      esc(state.conclusion) + '</textarea>' +
      '<p class="note">' + esc(ui('conclusionNote')) + '</p></section>';
  }

  function totalView() {
    return '<section class="step total"><h2>' + esc(ui('total')) + '</h2><div id="total"></div>' +
      '<button type="button" class="btn" data-action="restart">' + esc(ui('restart')) + '</button></section>';
  }

  function demoView() {
    return '<div class="demo" id="demo"><div class="demo-bar"><p>' + esc(ui('demoNote')) + '</p>' +
      '<button type="button" class="btn" data-action="fullscreen">' + esc(ui('fullscreen')) + '</button></div>' +
      '<div id="rig"></div>' +
      '<div class="demo-actions">' +
      '<button type="button" class="btn btn-primary" data-action="demo-record">' + esc(ui('demoRecord')) + '</button>' +
      '<button type="button" class="btn" data-action="demo-values" aria-pressed="' + state.demo.values + '">' + esc(ui('demoValues')) + '</button>' +
      '<button type="button" class="btn" data-action="demo-line" aria-pressed="' + state.demo.line + '">' + esc(ui('demoLine')) + '</button>' +
      '<button type="button" class="btn" data-action="demo-clear">' + esc(ui('demoClear')) + '</button></div>' +
      '<p class="demo-values" id="demo-values" role="status"></p>' +
      '<div id="demo-data"></div></div>';
  }

  /* Точки демонстрации группируются по жёсткости: прямые разных пружин можно сравнить. */
  function drawDemo() {
    var box = root.querySelector('#demo-data');
    if (!box) return;
    var A = apparatus();
    var values = root.querySelector('#demo-values');
    values.textContent = state.demo.values ? A.demoValues(state.app, lab.config, lang) : '';

    var rows = state.demo.rows;
    if (!rows.length) { box.innerHTML = '<p class="empty-table">' + esc(ui('demoEmpty')) + '</p>'; return; }

    var groups = [];
    rows.forEach(function (row) {
      var k = A.coefficient.demo(row);
      var group = groups.filter(function (g) { return g.k === k; })[0];
      if (!group) { group = { k: k, points: [] }; groups.push(group); }
      group.points.push(A.demoPoint(row, lab.config));
    });

    var s = makeScale(rows.map(function (row) { return A.demoPoint(row, lab.config); }));
    var plot = gridSvg(s);
    var legend = '';
    groups.forEach(function (group, i) {
      var series = i % 3 + 1;
      if (state.demo.line) plot += lineSvg(s, bestSlope(group.points), series);
      plot += dotsSvg(s, group.points, series);
      if (state.demo.line) {
        legend += '<li class="legend-' + series + '">k = ' + format(bestSlope(group.points), 1) + ' ' + esc(ui('unitK')) + '</li>';
      }
    });

    var table = '<div class="table-wrap"><table class="data"><thead><tr>' + A.demoColumns.map(function (id) {
      return '<th>' + rich(lab.columns[id]) + '</th>';
    }).join('') + '</tr></thead><tbody>' + rows.map(function (row) {
      var cells = A.demoCells(row, lab.config);
      return '<tr>' + A.demoColumns.map(function (id) {
        return '<td data-label="' + esc(lab.columns[id].replace(/_\{|\}/g, '')) + '">' +
          (id === A.coefficient.column && !state.demo.line ? '?' : format(cells[id])) + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>';

    box.innerHTML = '<div class="graph">' + svgBox(plot, lab.graph.alt) + '</div><ul class="legend">' + legend + '</ul>' + table;
  }

  /* ---------- обновление частей страницы ---------- */

  function setMark(element, ok) {
    if (!element) return;
    element.classList.toggle('is-right', ok === true);
    element.classList.toggle('is-wrong', ok === false);
    if (ok === undefined) element.removeAttribute('aria-invalid');
    else if (element.matches('input, select')) element.setAttribute('aria-invalid', String(!ok));
  }

  // Показывает отметки проверки. Правильные значения не раскрываются.
  function showMarks() {
    var m = state.marks;
    var A = apparatus();
    function all(selector, fn) { root.querySelectorAll(selector).forEach(fn); }

    all('[data-safety]', function (el) {
      var i = Number(el.dataset.safety);
      var picked = state.safety.indexOf(i) !== -1;
      setMark(el.closest('.choice'), m.safety && picked ? lab.safety.correct.indexOf(i) !== -1 : undefined);
    });
    all('[data-plan]', function (el) { setMark(el, m.safety && m.safety.plan[el.dataset.plan]); });
    all('[data-field]', function (el) { setMark(el, m.measure && m.measure.fields[el.dataset.field]); });
    all('[data-row]', function (el) {
      var col = el.dataset.col;
      var source = col === A.coefficient.column ? m.graph && m.graph.rows : m.measure && m.measure.rows;
      var ok;
      if (source) ok = col === A.coefficient.column ? source[el.dataset.row] : source[el.dataset.row][col];
      setMark(el, ok);
    });
    all('[data-graph]', function (el) {
      var id = el.dataset.graph;
      setMark(el, m.graph ? (id === 'k' ? m.graph.k : m.graph.point) : undefined);
    });
    all('[data-question]', function (el) {
      var n = Number(el.dataset.question);
      setMark(el, m.questions && m.questions.parts[n]);
      var note = el.querySelector('.explanation');
      note.hidden = !m.questions;
      note.innerHTML = m.questions
        ? '<b>' + esc(ui(m.questions.parts[n] ? 'right' : 'wrong')) + '.</b> ' + rich(lab.questions[n].explanation) : '';
    });

    STEPS.forEach(function (id) {
      var el = root.querySelector('[data-score="' + id + '"]');
      if (!el) return;
      var parts = [];
      if (m[id]) {
        parts.push(ui('nowScore', { n: m[id].score }));
        if (id === 'graph') parts.push(ui(m[id].line ? 'lineRight' : 'lineWrong'));
        if (id === 'safety' && !m[id].rules) parts.push(ui('rulesWrong', { n: lab.safety.minimum }));
      }
      if (state.first[id] !== undefined) parts.push(ui('firstScore', { n: state.first[id] }));
      el.textContent = parts.join(' · ');
    });

    showTotal();
  }

  function showTotal() {
    var box = root.querySelector('#total');
    if (!box) return;
    var done = STEPS.filter(function (id) { return state.first[id] !== undefined; });
    var sum = done.reduce(function (s, id) { return s + state.first[id]; }, 0);
    box.innerHTML = '<ul class="score-list">' + STEPS.map(function (id) {
      return '<li><span>' + esc(lab.steps[id]) + '</span><b>' +
        (state.first[id] === undefined ? '—' : state.first[id]) + ' / 2</b></li>';
    }).join('') + '<li><span>' + esc(lab.steps.conclusion) + ' (' + esc(ui('byTeacher')) + ')</span><b>— / 2</b></li></ul>' +
      '<p class="big-score">' + (done.length ? sum : '—') + ' / ' + STEPS.length * 2 + '</p>' +
      '<p>' + esc(ui('totalNote')) + '</p><p class="note">' + esc(ui('privacy')) + '</p>';
  }

  function updateRecord() {
    var button = root.querySelector('[data-action="record"], [data-action="demo-record"]');
    if (!button || !rig) return;
    var demo = state.mode === 'demo';
    var rows = demo ? state.demo.rows : state.rows;
    var reason = apparatus().blocked(state.app, lab.config, rows, rig, demo);
    if (!reason && !demo && rows.length >= MAX_ROWS) reason = 'maxRows';
    button.disabled = !!reason;
    var note = root.querySelector('#record-note');
    if (note) note.textContent = reason ? ui(reason) : ui('readNow');
  }

  function updateTable() {
    root.querySelector('#table').innerHTML = tableView();
    if (rig) rig.update();
    updateRecord();
    showMarks();
  }

  function updateGraphSection() {
    var section = root.querySelector('#step-graph');
    var holder = document.createElement('div');
    holder.innerHTML = graphView();
    section.replaceWith(holder.firstChild);
    drawGraph();
    showMarks();
  }

  function render() {
    document.documentElement.lang = IZ.i18n[lang].htmlLang;
    document.title = lab.title + ' — IZIZOV EDU';
    document.getElementById('logo').href = SITE_ROOT + '#/' + lang;
    document.querySelectorAll('.lang-switch button').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    });

    var subject = IZ.subjects.filter(function (s) { return s.id === lab.subject; })[0];
    var classText = IZ.i18n[lang].classN.replace('{n}', parseInt(lab.cls, 10));
    var demo = state.mode === 'demo';

    root.innerHTML =
      '<a class="back-link" href="' + SITE_ROOT + '#/' + lang + '/' + lab.subject + '/' + lab.cls + '">← ' +
        esc(subject.name[lang] + '. ' + classText) + '</a>' +
      '<p class="eyebrow">IZIZOV EDU Lab · ' + esc(IZ.i18n[lang].lessonN.replace('{n}', lab.lesson)) + '</p>' +
      '<h1>' + esc(lab.title) + '</h1>' +
      '<p class="constant">' + rich(lab.constant) + '</p>' +
      '<div class="modes" role="group" aria-label="' + esc(ui('mode')) + '">' +
        ['student', 'demo'].map(function (mode) {
          return '<button type="button" class="mode" data-mode="' + mode + '" aria-pressed="' + (state.mode === mode) + '">' +
            esc(ui(mode === 'demo' ? 'modeDemo' : 'modeStudent')) + '</button>';
        }).join('') + '</div>' +
      infoView() +
      (demo ? demoView() : safetyView() + measureView() + graphView() + questionsView() + conclusionView() + totalView()) +
      '<p class="teacher">' + esc(ui('teacher')) + '</p>';

    rig = apparatus().mount(root.querySelector('#rig'), {
      app: state.app, config: lab.config, lang: lang, demo: demo,
      locked: function () { return !demo && state.rows.length > 0; },
      changed: function () { updateRecord(); if (demo) drawDemo(); }
    });

    updateRecord();
    if (demo) { drawDemo(); return; }
    if (state.graph.built) drawGraph();
    showMarks();
  }

  /* ---------- события ---------- */

  // Изменение ответа снимает отметки этапа; баллы первой проверки сохраняются.
  function touched(step) {
    var warn = root.querySelector('[data-warn="' + step + '"]');
    if (warn) warn.textContent = '';
    if (state.marks[step]) { delete state.marks[step]; showMarks(); }
  }

  root.addEventListener('input', function (event) {
    if (!state) return;
    var el = event.target;
    var d = el.dataset;
    if (d.safety !== undefined) {
      state.safety = Array.prototype.map.call(root.querySelectorAll('[data-safety]:checked'),
        function (box) { return Number(box.dataset.safety); });
      touched('safety');
    } else if (d.plan !== undefined) {
      state.plan[d.plan] = el.value === '' ? null : Number(el.value);
      touched('safety');
    } else if (d.field !== undefined) {
      state.fields[d.field] = el.value;
      touched('measure');
    } else if (d.row !== undefined) {
      state.rows[d.row].values[d.col] = el.value;
      var A = apparatus();
      if (d.col === A.coefficient.column) { touched('graph'); return; }
      touched('measure');
      if (d.col === A.graph.x || d.col === A.graph.y) {
        touched('graph');
        updateGraphSection();
      }
    } else if (el.id === 'line' || el.id === 'point') {
      state.graph[el.id] = Number(el.value);
      touched('graph');
      drawGraph();
    } else if (d.graph !== undefined) {
      state.graph[d.graph] = el.value;
      touched('graph');
    } else if (d.answer !== undefined) {
      state.answers[d.answer] = lab.questions[d.answer].type === 'numeric' ? el.value : Number(el.value);
      touched('questions');
    } else if (el.name === 'returned') {
      state.returned = el.value;
    } else if (el.id === 'conclusion') {
      state.conclusion = el.value;
    }
  });

  var confirmTimer = null;

  var actions = {
    record: function () {
      state.rows.push(apparatus().snapshot(state.app, lab.config));
      delete state.marks.measure;
      delete state.marks.graph;
      updateTable();
      updateGraphSection();
    },
    build: function () {
      state.graph.built = true;
      updateGraphSection();
    },
    restart: function (button) {
      // Второе нажатие подтверждает очистку.
      if (!button.dataset.sure) {
        button.dataset.sure = '1';
        button.textContent = ui('restartSure');
        confirmTimer = setTimeout(function () {
          delete button.dataset.sure;
          button.textContent = ui('restart');
        }, 5000);
        return;
      }
      clearTimeout(confirmTimer);
      state = newState(state.mode);
      render();
      window.scrollTo(0, 0);
    },
    'demo-record': function () {
      state.demo.rows.push(apparatus().demoRow(state.app, lab.config));
      updateRecord();
      drawDemo();
    },
    'demo-values': function (button) {
      state.demo.values = !state.demo.values;
      button.setAttribute('aria-pressed', String(state.demo.values));
      drawDemo();
    },
    'demo-line': function (button) {
      state.demo.line = !state.demo.line;
      button.setAttribute('aria-pressed', String(state.demo.line));
      drawDemo();
    },
    'demo-clear': function () {
      state.demo.rows = [];
      updateRecord();
      drawDemo();
    },
    fullscreen: function () {
      var box = root.querySelector('#demo');
      if (document.fullscreenElement) document.exitFullscreen();
      else if (box.requestFullscreen) box.requestFullscreen();
    }
  };

  document.addEventListener('click', function (event) {
    if (!state) return;
    var langButton = event.target.closest('button[data-lang]');
    if (langButton) { switchLang(langButton.dataset.lang); return; }

    var mode = event.target.closest('[data-mode]');
    if (mode) {
      state.mode = mode.dataset.mode;
      // В двух режимах разные пружины, грузы переносить не нужно.
      apparatus().unload(state.app);
      render();
      return;
    }

    var action = event.target.closest('[data-action]');
    if (action) { actions[action.dataset.action](action); return; }

    var remove = event.target.closest('[data-remove]');
    if (remove) {
      state.rows.splice(Number(remove.dataset.remove), 1);
      delete state.marks.measure;
      delete state.marks.graph;
      updateTable();
      updateGraphSection();
      return;
    }

    var nudge = event.target.closest('[data-nudge]');
    if (nudge) {
      state.graph.line = Math.min(990, Math.max(10, state.graph.line + Number(nudge.dataset.nudge)));
      root.querySelector('#line').value = state.graph.line;
      touched('graph');
      drawGraph();
      return;
    }

    var check = event.target.closest('[data-check]');
    if (check) {
      var step = check.dataset.check;
      var result = checks[step]();
      var warn = root.querySelector('[data-warn="' + step + '"]');
      if (result.error) {
        warn.textContent = ui(result.error, { n: lab.config.minTrials });
        return;
      }
      warn.textContent = '';
      state.marks[step] = result;
      if (state.first[step] === undefined) state.first[step] = result.score;
      showMarks();
    }
  });

  window.addEventListener('beforeunload', function (event) {
    if (state && (state.rows.length || state.conclusion)) { event.preventDefault(); event.returnValue = ''; }
  });

  /* ---------- загрузка ---------- */

  function load(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (response) {
      if (!response.ok) throw new Error(response.status);
      return response.json();
    });
  }

  function switchLang(next) {
    if (next === lang) return;
    var relative = (lab.translations && lab.translations[next]) || '../../' + next + '/' + lab.slug + '/';
    var page = new URL(relative, location.href);
    load(new URL('lab.json', page).href).then(function (data) {
      lab = data;
      lang = data.lang;
      try { localStorage.setItem('iz-lang', lang); } catch (e) { /* не критично */ }
      history.replaceState(null, '', page.href);
      render();
    }).catch(function () {
      root.insertAdjacentHTML('afterbegin', '<p class="warning" role="alert">' + esc(IZ.i18n[lang].engine.noTranslation) + '</p>');
    });
  }

  // Подключается после файла установки, поэтому IZ.apparatus уже заполнен.
  load('lab.json').then(function (data) {
    lab = data;
    lang = data.lang === 'kz' ? 'kz' : 'ru';
    state = newState();
    render();
  }).catch(function () {
    lang = document.documentElement.lang === 'kk' ? 'kz' : 'ru';
    root.innerHTML = '<div class="empty"><p>' + esc(IZ.i18n[lang].engine.loadError) + '</p>' +
      '<button type="button" class="btn btn-primary" onclick="location.reload()">' + esc(IZ.i18n[lang].engine.retry) + '</button></div>';
  });
})();
