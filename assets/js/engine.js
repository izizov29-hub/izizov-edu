/*
 * Универсальный движок интерактивных заданий.
 * Страница задания лежит рядом с task.json: tasks/…/<язык>/<задание>/
 * Состояние хранится только в памяти вкладки и не зависит от языка,
 * поэтому переключение RU/KZ не сбрасывает прохождение.
 */
(function () {
  'use strict';

  var SITE_ROOT = new URL('../../', document.currentScript.src).href;
  var LANGS = ['ru', 'kz'];
  var root = document.getElementById('task');

  var task = null;   // содержимое task.json текущего языка
  var lang = 'ru';
  var state = null;  // { screen, index, items: [] }
  var message = '';

  /* ---------- тексты и формулы ---------- */

  function ui(key, params) {
    var text = IZ.i18n[lang].engine[key];
    Object.keys(params || {}).forEach(function (name) {
      text = text.replace('{' + name + '}', params[name]);
    });
    return text;
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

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

  // Подмножество TeX: \frac{a}{b}, _{индекс}, ^{степень}, \cdot, \Delta.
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
      } else if (source.startsWith('\\cdot', i)) {
        out += '·'; i += 5;
      } else if (source.startsWith('\\Delta', i)) {
        out += 'Δ'; i += 6;
        if (source[i] === ' ') i++;
      } else if (source[i] === '_' || source[i] === '^') {
        var tag = source[i] === '_' ? 'sub' : 'sup';
        var group = readGroup(source, i + 1);
        out += '<' + tag + '>' + formula(group.body) + '</' + tag + '>';
        i = group.next;
      } else {
        out += source[i] === '-' ? '−' : esc(source[i]); i++;
      }
    }
    return out;
  }

  // Обычный текст с формулами между знаками $…$.
  function rich(text) {
    return String(text).split('$').map(function (part, i) {
      return i % 2 ? '<span class="formula">' + formula(part) + '</span>' : esc(part);
    }).join('');
  }

  function formatNumber(value) {
    return String(value).replace('.', ',');
  }

  /* ---------- проверка ответов ---------- */

  function parseNumber(value) {
    var text = String(value).replace(/\s/g, '').replace(',', '.');
    return /^[-+]?(\d+(\.\d*)?|\.\d+)$/.test(text) ? Number(text) : NaN;
  }

  function normalize(text) {
    return String(text).trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').replace(/[.!]$/, '');
  }

  function isAnswered(question, answer) {
    switch (question.type) {
      case 'single': return answer !== null;
      case 'truefalse': return answer !== null;
      case 'multiple': return answer.length > 0;
      case 'numeric': return !isNaN(parseNumber(answer));
      case 'gaps': return answer.every(function (a) { return a !== null && String(a).trim() !== ''; });
      case 'match': return answer.every(function (a) { return a !== null; });
      case 'order': return true;
    }
    return false;
  }

  /*
   * Возвращает { score, status, parts }.
   * gaps и match: балл пропорционален числу верных частей (с округлением вниз).
   * multiple: так же, но любой лишний вариант даёт 0.
   */
  function grade(question, answer) {
    var points = question.points;
    var parts = [];
    var share = 0;

    if (question.type === 'single' || question.type === 'truefalse') {
      share = answer === question.answer ? 1 : 0;
    } else if (question.type === 'numeric') {
      var tolerance = question.tolerance || 1e-9;
      share = Math.abs(parseNumber(answer) - question.answer) <= tolerance ? 1 : 0;
    } else if (question.type === 'multiple') {
      var wrong = answer.some(function (a) { return question.answer.indexOf(a) === -1; });
      share = wrong ? 0 : answer.length / question.answer.length;
    } else if (question.type === 'order') {
      share = answer.every(function (a, i) { return a === i; }) ? 1 : 0;
    } else {
      if (question.type === 'gaps') {
        parts = question.gaps.map(function (gap, i) {
          if (gap.options) return answer[i] === gap.answer;
          return gap.accept.map(normalize).indexOf(normalize(answer[i])) !== -1;
        });
      } else {
        parts = answer.map(function (a, i) { return a === i; });
      }
      share = parts.filter(Boolean).length / parts.length;
    }

    var score = Math.floor(points * share + 1e-9);
    var status = share === 1 ? 'right' : score > 0 ? 'partial' : 'wrong';
    return { score: score, status: status, parts: parts };
  }

  /* ---------- состояние ---------- */

  function shuffle(length, forbidSorted) {
    var list = [];
    for (var i = 0; i < length; i++) list.push(i);
    do {
      for (var k = list.length - 1; k > 0; k--) {
        var j = Math.floor(Math.random() * (k + 1));
        var tmp = list[k]; list[k] = list[j]; list[j] = tmp;
      }
    } while (forbidSorted && length > 1 && list.every(function (v, n) { return v === n; }));
    return list;
  }

  function newItem(q) {
    var item = { result: null, answer: null, perm: [] };
    if (q.type === 'single' || q.type === 'multiple') item.perm = shuffle(q.options.length);
    if (q.type === 'multiple') item.answer = [];
    if (q.type === 'numeric') item.answer = '';
    if (q.type === 'gaps') {
      item.answer = q.gaps.map(function (g) { return g.options ? null : ''; });
      item.perm = q.gaps.map(function (g) { return g.options ? shuffle(g.options.length) : []; });
    }
    if (q.type === 'match') {
      item.answer = q.pairs.map(function () { return null; });
      item.perm = shuffle(q.pairs.length, true);
    }
    if (q.type === 'order') item.answer = shuffle(q.items.length, true);
    return item;
  }

  function reset(screen) {
    state = { screen: screen, index: 0, items: task.questions.map(newItem) };
    message = '';
  }

  function totals() {
    var score = 0;
    var max = 0;
    task.questions.forEach(function (q, i) {
      max += q.points;
      if (state.items[i].result) score += state.items[i].result.score;
    });
    return { score: score, max: max, percent: Math.round(100 * score / max) };
  }

  /* ---------- график ---------- */

  function graphSvg(g) {
    var W = 480, H = 360, L = 52, R = 24, T = 36, B = 52;
    function x(v) { return L + v / g.xMax * (W - L - R); }
    function y(v) { return H - B - v / g.yMax * (H - T - B); }
    var svg = '';
    var v;
    for (v = 0; v <= g.xMax; v += g.xStep) {
      svg += '<line class="g-grid" x1="' + x(v) + '" y1="' + y(0) + '" x2="' + x(v) + '" y2="' + y(g.yMax) + '"/>' +
        '<text x="' + x(v) + '" y="' + (y(0) + 20) + '" text-anchor="middle">' + v + '</text>';
    }
    for (v = 0; v <= g.yMax; v += g.yStep) {
      svg += '<line class="g-grid" x1="' + x(0) + '" y1="' + y(v) + '" x2="' + x(g.xMax) + '" y2="' + y(v) + '"/>';
      if (v) svg += '<text x="' + (x(0) - 10) + '" y="' + (y(v) + 5) + '" text-anchor="end">' + v + '</text>';
    }
    svg += '<line class="g-axis" x1="' + x(0) + '" y1="' + y(0) + '" x2="' + x(g.xMax) + '" y2="' + y(0) + '"/>' +
      '<line class="g-axis" x1="' + x(0) + '" y1="' + y(0) + '" x2="' + x(0) + '" y2="' + y(g.yMax) + '"/>' +
      '<text class="g-label" x="' + x(g.xMax) + '" y="' + (H - 8) + '" text-anchor="end">' + esc(g.xLabel) + '</text>' +
      '<text class="g-label" x="8" y="20">' + esc(g.yLabel).replace(/_([^\s,]+)/,
        '<tspan dy="4" font-size="11">$1</tspan><tspan dy="-4">&#8203;</tspan>') + '</text>';
    g.series.forEach(function (series, n) {
      var points = series.points.map(function (p) { return x(p[0]) + ',' + y(p[1]); }).join(' ');
      var last = series.points[series.points.length - 1];
      svg += '<polyline class="g-line g-line-' + (n + 1) + '" points="' + points + '"/>' +
        '<text class="g-label" x="' + (x(last[0]) + 6) + '" y="' + (y(last[1]) - 8) + '">' + esc(series.label) + '</text>';
    });
    return '<figure class="graph"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(g.alt) + '">' +
      svg + '</svg></figure>';
  }

  /* ---------- поля ответа ---------- */

  function mark(ok) {
    return '<span class="mark ' + (ok ? 'mark-right' : 'mark-wrong') + '">' +
      '<span aria-hidden="true">' + (ok ? '✓' : '✗') + '</span>' +
      '<span class="visually-hidden">' + ui(ok ? 'right' : 'wrong') + '</span></span>';
  }

  function choice(type, value, label, checked, locked, verdict) {
    return '<label class="choice' + (verdict === undefined ? '' : verdict ? ' is-right' : ' is-wrong') + '">' +
      '<input type="' + type + '" name="choice" value="' + value + '"' +
      (checked ? ' checked' : '') + (locked ? ' disabled' : '') + '>' +
      '<span>' + label + '</span>' + (verdict === undefined ? '' : mark(verdict)) + '</label>';
  }

  function selectBox(attrs, options, order, selected, locked) {
    return '<select ' + attrs + (locked ? ' disabled' : '') + '>' +
      '<option value="">' + esc(ui('choose')) + '</option>' +
      order.map(function (i) {
        return '<option value="' + i + '"' + (selected === i ? ' selected' : '') + '>' + esc(options[i]) + '</option>';
      }).join('') + '</select>';
  }

  var fields = {
    single: function (q, item, locked) {
      return item.perm.map(function (i) {
        var picked = item.answer === i;
        var verdict = locked && (picked || q.answer === i) ? q.answer === i : undefined;
        return choice('radio', i, rich(q.options[i]), picked, locked, verdict);
      }).join('');
    },
    multiple: function (q, item, locked) {
      return item.perm.map(function (i) {
        var picked = item.answer.indexOf(i) !== -1;
        var correct = q.answer.indexOf(i) !== -1;
        return choice('checkbox', i, rich(q.options[i]), picked, locked,
          locked && (picked || correct) ? correct : undefined);
      }).join('');
    },
    truefalse: function (q, item, locked) {
      return [true, false].map(function (value) {
        var picked = item.answer === value;
        var verdict = locked && (picked || q.answer === value) ? q.answer === value : undefined;
        return choice('radio', value, esc(ui(value ? 'yes' : 'no')), picked, locked, verdict);
      }).join('');
    },
    numeric: function (q, item, locked) {
      return '<label class="number-row"><span>' + esc(ui('answerLabel')) + '</span>' +
        '<input type="text" inputmode="decimal" autocomplete="off" name="number" value="' + esc(item.answer) + '"' +
        (locked ? ' disabled' : '') + '>' +
        (q.unit ? '<span class="unit">' + rich(q.unit) + '</span>' : '') +
        (locked ? mark(item.result.status === 'right') : '') + '</label>';
    },
    gaps: function (q, item, locked) {
      var html = rich(q.template).replace(/\{(\d+)\}/g, function (_, n) {
        var i = n - 1;
        var gap = q.gaps[i];
        var attrs = 'data-gap="' + i + '" aria-label="' + esc(ui('gapN', { n: n })) + '"';
        var field = gap.options
          ? selectBox(attrs, gap.options, item.perm[i], item.answer[i], locked)
          : '<input type="text" autocomplete="off" autocapitalize="off" ' + attrs +
            ' value="' + esc(item.answer[i]) + '"' + (locked ? ' disabled' : '') + '>';
        return '<span class="gap">' + field + (locked ? mark(item.result.parts[i]) : '') + '</span>';
      });
      return '<p class="gap-text">' + html + '</p>';
    },
    match: function (q, item, locked) {
      var rights = q.pairs.map(function (p) { return p[1]; });
      return q.pairs.map(function (pair, i) {
        return '<label class="match-row"><span>' + rich(pair[0]) + '</span>' +
          selectBox('data-match="' + i + '"', rights, item.perm, item.answer[i], locked) +
          (locked ? mark(item.result.parts[i]) : '') + '</label>';
      }).join('');
    },
    order: function (q, item, locked) {
      return '<ol class="order">' + item.answer.map(function (original, position) {
        function arrow(step, symbol, key) {
          var off = locked || position + step < 0 || position + step >= item.answer.length;
          return '<button type="button" class="arrow" data-move="' + step + '" data-position="' + position + '"' +
            (off ? ' disabled' : '') + ' aria-label="' + esc(ui(key) + ': ' + q.items[original]) + '">' + symbol + '</button>';
        }
        return '<li><span class="order-text">' + rich(q.items[original]) + '</span>' +
          (locked ? mark(original === position) : arrow(-1, '▲', 'moveUp') + arrow(1, '▼', 'moveDown')) + '</li>';
      }).join('') + '</ol>';
    }
  };

  function correctAnswer(q) {
    switch (q.type) {
      case 'single': return rich(q.options[q.answer]);
      case 'multiple': return '<ul>' + q.answer.map(function (i) { return '<li>' + rich(q.options[i]) + '</li>'; }).join('') + '</ul>';
      case 'truefalse': return esc(ui(q.answer ? 'yes' : 'no'));
      case 'numeric': return esc(formatNumber(q.answer)) + (q.unit ? ' ' + rich(q.unit) : '');
      case 'gaps': return q.gaps.map(function (g) { return esc(g.options ? g.options[g.answer] : g.accept[0]); }).join('; ');
      case 'match': return '<ul>' + q.pairs.map(function (p) { return '<li>' + rich(p[0]) + ' — ' + rich(p[1]) + '</li>'; }).join('') + '</ul>';
      case 'order': return '<ol>' + q.items.map(function (t) { return '<li>' + rich(t) + '</li>'; }).join('') + '</ol>';
    }
    return '';
  }

  /* ---------- экраны ---------- */

  function header() {
    var subject = IZ.subjects.filter(function (s) { return s.id === task.subject; })[0];
    var back = SITE_ROOT + '#/' + lang + '/' + task.subject + '/' + task.cls;
    var classText = IZ.i18n[lang].classN.replace('{n}', parseInt(task.cls, 10));
    return '<a class="back-link" href="' + back + '">← ' + esc(subject.name[lang] + '. ' + classText) + '</a>';
  }

  function startView() {
    var t = totals();
    return '<section class="panel"><p class="eyebrow">' + esc(IZ.i18n[lang].lessonN.replace('{n}', task.lesson)) + '</p>' +
      '<h1>' + esc(task.title) + '</h1>' +
      '<p>' + esc(ui('summary', { n: task.questions.length, max: t.max })) + '</p>' +
      (task.objectives ? '<h2 class="small">' + esc(ui('objectives')) + '</h2><ul>' +
        task.objectives.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join('') + '</ul>' : '') +
      '<p class="note">' + esc(ui('privacy')) + '</p>' +
      '<button type="button" class="btn btn-primary" data-action="start">' + esc(ui('start')) + '</button></section>';
  }

  function questionView() {
    var q = task.questions[state.index];
    var item = state.items[state.index];
    var locked = !!item.result;
    var total = task.questions.length;
    var done = state.index + (locked ? 1 : 0);
    var last = state.index === total - 1;
    var hint = { single: 'hintSingle', multiple: 'hintMultiple', truefalse: 'hintTrueFalse', numeric: 'hintNumeric',
      gaps: 'hintGaps', match: 'hintMatch', order: 'hintOrder' }[q.type];

    var feedback = '';
    if (locked) {
      var r = item.result;
      feedback = '<div class="feedback feedback-' + r.status + '">' +
        '<p class="verdict">' + esc(ui(r.status)) + ' · ' + esc(ui('points', { n: r.score, max: q.points })) + '</p>' +
        (r.status === 'right' ? '' : '<div><b>' + esc(ui('correctAnswer')) + ':</b> ' + correctAnswer(q) + '</div>') +
        '<p><b>' + esc(ui('explanation')) + ':</b> ' + rich(q.explanation) + '</p></div>';
    }

    return '<section class="panel">' +
      '<div class="progress-row"><span>' + esc(ui('questionN', { n: state.index + 1, total: total })) + '</span>' +
      '<span>' + esc(ui('score', { n: totals().score })) + '</span></div>' +
      '<progress max="' + total + '" value="' + done + '" aria-label="' + esc(ui('progress')) + '"></progress>' +
      '<form novalidate>' +
        '<h1 class="question" id="question" tabindex="-1">' + rich(q.text) + '</h1>' +
        '<p class="note">' + esc(ui(hint)) + ' ' + esc(ui('worth', { n: q.points })) + '</p>' +
        (q.graph ? graphSvg(q.graph) : '') +
        '<fieldset aria-labelledby="question">' + fields[q.type](q, item, locked) + '</fieldset>' +
        '<p class="warning" role="alert">' + esc(message ? ui(message) : '') + '</p>' +
        '<div role="status">' + feedback + '</div>' +
        '<button type="submit" class="btn btn-primary" id="primary">' +
          esc(ui(!locked ? 'check' : last ? 'finish' : 'next')) + '</button>' +
      '</form></section>';
  }

  function resultView() {
    var t = totals();
    var level = t.percent >= 85 ? 'great' : t.percent >= 65 ? 'good' : t.percent >= 40 ? 'fair' : 'low';
    return '<section class="panel"><h1 id="result" tabindex="-1">' + esc(ui('result')) + '</h1>' +
      '<p class="big-score">' + t.score + ' / ' + t.max + ' <span>' + t.percent + '%</span></p>' +
      '<p>' + esc(ui(level)) + '</p>' +
      '<ol class="summary">' + task.questions.map(function (q, i) {
        var r = state.items[i].result;
        return '<li class="feedback-' + r.status + '"><details><summary>' +
          '<span>' + (i + 1) + '. ' + esc(ui(r.status)) + '</span><span>' + r.score + ' / ' + q.points + '</span></summary>' +
          '<p>' + rich(q.text) + '</p>' + (q.graph ? graphSvg(q.graph) : '') +
          '<div><b>' + esc(ui('correctAnswer')) + ':</b> ' + correctAnswer(q) + '</div>' +
          '<p>' + rich(q.explanation) + '</p></details></li>';
      }).join('') + '</ol>' +
      '<button type="button" class="btn btn-primary" data-action="restart">' + esc(ui('restart')) + '</button></section>';
  }

  function render(focusId) {
    document.documentElement.lang = IZ.i18n[lang].htmlLang;
    document.title = task.title + ' — IZIZOV EDU';
    document.getElementById('logo').href = SITE_ROOT + '#/' + lang;
    document.querySelectorAll('.lang-switch button').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    });
    var view = state.screen === 'start' ? startView() : state.screen === 'question' ? questionView() : resultView();
    root.innerHTML = header() + view;
    var target = focusId && document.getElementById(focusId);
    if (target) target.focus({ preventScroll: focusId === 'primary' });
  }

  /* ---------- события ---------- */

  function current() {
    return { q: task.questions[state.index], item: state.items[state.index] };
  }

  root.addEventListener('input', function (event) {
    if (!state || state.screen !== 'question' || current().item.result) return;
    var el = event.target;
    var c = current();
    var value = el.value === '' ? null : el.value;
    if (el.name === 'choice') {
      if (c.q.type === 'single') c.item.answer = Number(value);
      if (c.q.type === 'truefalse') c.item.answer = value === 'true';
      if (c.q.type === 'multiple') {
        c.item.answer = Array.prototype.map.call(
          root.querySelectorAll('input[name="choice"]:checked'), function (box) { return Number(box.value); });
      }
    } else if (el.name === 'number') {
      c.item.answer = el.value;
    } else if (el.dataset.gap !== undefined) {
      var gap = c.q.gaps[el.dataset.gap];
      c.item.answer[el.dataset.gap] = gap.options ? (value === null ? null : Number(value)) : el.value;
    } else if (el.dataset.match !== undefined) {
      c.item.answer[el.dataset.match] = value === null ? null : Number(value);
    }
    message = '';
    root.querySelector('.warning').textContent = '';
  });

  root.addEventListener('submit', function (event) {
    event.preventDefault();
    var c = current();
    if (!c.item.result) {
      if (!isAnswered(c.q, c.item.answer)) {
        message = c.q.type === 'numeric' ? 'needNumber' : 'needAnswer';
        root.querySelector('.warning').textContent = ui(message);
        return;
      }
      c.item.result = grade(c.q, c.item.answer);
      message = '';
      render('primary');
      return;
    }
    if (state.index < task.questions.length - 1) {
      state.index++;
      render('question');
    } else {
      state.screen = 'result';
      render('result');
    }
    window.scrollTo(0, 0);
  });

  document.addEventListener('click', function (event) {
    if (!state) return;
    var langButton = event.target.closest('button[data-lang]');
    if (langButton) { switchLang(langButton.dataset.lang); return; }

    var action = event.target.closest('[data-action]');
    if (action) {
      reset('question');
      render('question');
      window.scrollTo(0, 0);
      return;
    }

    var arrow = event.target.closest('[data-move]');
    if (arrow) {
      var order = current().item.answer;
      var from = Number(arrow.dataset.position);
      var step = Number(arrow.dataset.move);
      var moved = order.splice(from, 1)[0];
      order.splice(from + step, 0, moved);
      render();
      // Фокус остаётся на передвинутой строке.
      var buttons = root.querySelectorAll('[data-position="' + (from + step) + '"]');
      var next = root.querySelector('[data-position="' + (from + step) + '"][data-move="' + step + '"]');
      var focus = next && !next.disabled ? next : buttons[step < 0 ? 1 : 0];
      if (focus) focus.focus();
    }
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
    // translations нужен, когда номера уроков по КТП и КТЖ различаются.
    var relative = (task.translations && task.translations[next]) || '../../' + next + '/' + task.slug + '/';
    var page = new URL(relative, location.href);
    load(new URL('task.json', page).href).then(function (data) {
      task = data;
      lang = data.lang;
      try { localStorage.setItem('iz-lang', lang); } catch (e) { /* не критично */ }
      history.replaceState(null, '', page.href);
      render();
    }).catch(function () {
      root.insertAdjacentHTML('afterbegin', '<p class="warning" role="alert">' + esc(ui('noTranslation')) + '</p>');
    });
  }

  IZ.engine = { grade: grade, parseNumber: parseNumber, formula: formula };

  load('task.json').then(function (data) {
    task = data;
    lang = LANGS.indexOf(data.lang) !== -1 ? data.lang : 'ru';
    reset('start');
    render();
  }).catch(function () {
    lang = document.documentElement.lang === 'kk' ? 'kz' : 'ru';
    root.innerHTML = '<div class="empty"><p>' + esc(ui('loadError')) + '</p>' +
      '<button type="button" class="btn btn-primary" onclick="location.reload()">' + esc(ui('retry')) + '</button></div>';
  });
})();
