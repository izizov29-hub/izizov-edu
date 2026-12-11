/*
 * Механика «Кроссворд»: сетка пересекающихся слов, буквы вводятся прямо в клетки.
 * Содержание — в game.json:
 *   rules: { hints: { letters: 3, words: 1 } }   — сколько подсказок «буква» и «слово» доступно (режим «обычные»)
 *   words: [{ answer: "ПЛОТНОСТЬ", clue: "…", x: 0, y: 2, dir: "across" | "down" }]
 *          x, y — клетка первой буквы (с 0); номера слов расставляет движок.
 * Алфавит берётся по языку страницы (русский — 32 буквы, казахский — 41); Ё вводится как Е.
 * Баллы: 1 за каждую верную букву, вписанную без подсказки; максимум — число клеток.
 * Поля ввода обновляются на месте (без перерисовки), поэтому курсор и экранная клавиатура не сбиваются.
 * Раскладка у русской и казахской версий своя, поэтому при смене языка кроссворд начинается заново.
 */
(function () {
  'use strict';

  var ALPHA = {
    ru: 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ',
    kz: 'АӘБВГҒДЕЖЗИЙКҚЛМНҢОӨПРСТУҰҮФХҺЦЧШЩЪЫІЬЭЮЯ'
  };

  function norm(text) {
    return String(text).toUpperCase().replace(/Ё/g, 'Е');
  }

  IZ.mechanics = IZ.mechanics || {};
  IZ.mechanics.crossword = {
    modes: ['student', 'demo'],
    sound: true,

    create: function (api) {
      var st = null;
      var box = null;
      var model = null;      // раскладка, вычисленная из game.json
      var modelFor = null;
      var kbPref = null;     // выбор экранной клавиатуры и режима подсказок помним до закрытия страницы
      var hintPref = null;
      var lastMode = null;

      function game() { return api.game(); }
      function alphabet() { return ALPHA[api.lang()] || ALPHA.ru; }
      function key(x, y) { return x + ',' + y; }

      function limits() {
        var h = (game().rules && game().rules.hints) || {};
        return { letters: typeof h.letters === 'number' ? h.letters : 3, words: typeof h.words === 'number' ? h.words : 1 };
      }

      // Раскладка: клетки, слова, номера; пересчитывается при смене game.json.
      function build() {
        if (modelFor === game()) return model;
        var cells = {};
        var words = game().words.map(function (w, i) {
          var letters = Array.from(norm(w.answer));
          var list = letters.map(function (ch, k) {
            var x = w.x + (w.dir === 'across' ? k : 0);
            var y = w.y + (w.dir === 'down' ? k : 0);
            var c = cells[key(x, y)] = cells[key(x, y)] || { x: x, y: y, ch: ch, num: 0, across: -1, down: -1 };
            c[w.dir] = i;
            return c;
          });
          return { i: i, dir: w.dir, clue: w.clue, len: letters.length, cells: list, num: 0 };
        });
        var maxX = 0;
        var maxY = 0;
        Object.keys(cells).forEach(function (k) { maxX = Math.max(maxX, cells[k].x); maxY = Math.max(maxY, cells[k].y); });
        var starts = words.map(function (w) { return w.cells[0]; })
          .filter(function (c, i, a) { return a.indexOf(c) === i; })
          .sort(function (p, q) { return p.y - q.y || p.x - q.x; });
        starts.forEach(function (c, n) { c.num = n + 1; });
        words.forEach(function (w) { w.num = w.cells[0].num; });
        model = { cells: cells, words: words, cols: maxX + 1, rows: maxY + 1, total: Object.keys(cells).length };
        modelFor = game();
        return model;
      }

      function sig(g) {
        return g.words.map(function (w) { return w.x + ',' + w.y + w.dir + norm(w.answer).length; }).join('|');
      }

      function start(g, mode) {
        modelFor = null;
        if (lastMode !== mode) { kbPref = null; hintPref = null; lastMode = mode; } // другой режим — настройки по умолчанию
        var coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
        st = {
          mode: mode, sel: null, dir: 'across', vals: {}, hint: {}, mark: {}, used: { letters: 0, words: 0 },
          hintMode: hintPref || (mode === 'demo' ? 'unlimited' : 'normal'), kb: kbPref !== null ? kbPref : (coarse || mode === 'demo'),
          msg: null, done: false, gaveUp: false
        };
        api.setScore(null);
      }

      /* ---------- выбор слова и клетки ---------- */

      function wordAt(c, dir) {
        var m = build();
        var idx = c[dir];
        return idx >= 0 ? m.words[idx] : null;
      }

      function curCell() { return st.sel ? build().cells[key(st.sel.x, st.sel.y)] : null; }

      function curWord() {
        var c = curCell();
        return c ? (wordAt(c, st.dir) || wordAt(c, st.dir === 'across' ? 'down' : 'across')) : null;
      }

      function dirName(dir) { return api.t(dir === 'across' ? 'across' : 'down'); }

      function select(x, y, flip) {
        var c = build().cells[key(x, y)];
        if (!c) return;
        var before = curWord();
        var same = st.sel && st.sel.x === x && st.sel.y === y;
        st.sel = { x: x, y: y };
        if (flip && same && c.across >= 0 && c.down >= 0) st.dir = st.dir === 'across' ? 'down' : 'across';
        else if (c[st.dir] < 0) st.dir = st.dir === 'across' ? 'down' : 'across';
        var word = curWord();
        paintSelection();
        if (word && word !== before) {
          api.say(api.t('wordSel', { n: word.num, dir: dirName(word.dir), len: word.len, clue: api.plain(word.clue) }));
        }
      }

      function focusCell() {
        var el = st.sel && box && box.querySelector('.cw-in[data-x="' + st.sel.x + '"][data-y="' + st.sel.y + '"]');
        if (el && document.activeElement !== el) el.focus({ preventScroll: true });
      }

      function step(delta) {
        var w = curWord();
        if (!w) return;
        var idx = w.cells.indexOf(curCell()) + delta;
        if (idx >= 0 && idx < w.cells.length) {
          st.sel = { x: w.cells[idx].x, y: w.cells[idx].y };
          paintSelection();
          focusCell();
        }
      }

      function move(dx, dy) {
        if (!st.sel) return;
        var next = build().cells[key(st.sel.x + dx, st.sel.y + dy)];
        if (!next) return;
        if (dx && next.across < 0 && next.down >= 0) st.dir = 'down';
        else if (dy && next.down < 0 && next.across >= 0) st.dir = 'across';
        else if (dx && next.across >= 0) st.dir = 'across';
        else if (dy && next.down >= 0) st.dir = 'down';
        st.sel = { x: next.x, y: next.y };
        paintSelection();
        focusCell();
      }

      /* ---------- ввод ---------- */

      function cellValue(c) { return st.vals[key(c.x, c.y)] || ''; }

      function setMsg(kind, text) {
        st.msg = text ? { kind: kind, text: text } : null;
        paintMsg();
        if (text) api.say(text);
      }

      function typeChar(raw) {
        if (st.done || !st.sel) return;
        var ch = norm(raw);
        if (alphabet().indexOf(ch) === -1) { setMsg('no', api.t('badLetter')); return; }
        var k = key(st.sel.x, st.sel.y);
        if (st.hint[k]) { step(1); return; }
        st.vals[k] = ch;
        delete st.mark[k];
        paintCell(st.sel.x, st.sel.y);
        paintClues();
        api.sfx('key');
        if (st.msg) setMsg(null, '');
        var w = curWord();
        var atEnd = w && w.cells.indexOf(curCell()) === w.cells.length - 1;
        if (!atEnd) step(1);
        afterEdit();
      }

      function erase() {
        if (st.done || !st.sel) return;
        var k = key(st.sel.x, st.sel.y);
        if (!st.vals[k] || st.hint[k]) { step(-1); k = key(st.sel.x, st.sel.y); }
        if (st.hint[k]) return;
        delete st.vals[k];
        delete st.mark[k];
        paintCell(st.sel.x, st.sel.y);
        paintClues();
      }

      function filledAll() {
        var m = build();
        return Object.keys(m.cells).every(function (k) { return st.vals[k]; });
      }

      function allRight() {
        var m = build();
        return Object.keys(m.cells).every(function (k) { return st.vals[k] === m.cells[k].ch; });
      }

      function afterEdit() {
        if (!filledAll()) return;
        if (allRight()) finish(false);
        else setMsg('info', api.t('allFilled'));
      }

      /* ---------- проверка, подсказки, конец ---------- */

      function check() {
        if (st.done) return;
        var m = build();
        var ok = 0;
        var bad = 0;
        var empty = 0;
        Object.keys(m.cells).forEach(function (k) {
          var v = st.vals[k];
          if (!v) { empty++; delete st.mark[k]; }
          else if (v === m.cells[k].ch) { ok++; st.mark[k] = 'ok'; }
          else { bad++; st.mark[k] = 'bad'; }
        });
        paintAll();
        api.sfx(bad ? 'no' : 'ok');
        if (!bad && !empty) { finish(false); return; }
        setMsg(bad ? 'no' : 'ok', api.t('checkResult', { ok: ok, bad: bad, empty: empty }));
      }

      function left(kind) {
        if (st.hintMode === 'off') return 0;
        if (st.hintMode === 'unlimited') return Infinity;
        return Math.max(0, limits()[kind] - st.used[kind]);
      }

      function giveCell(c) {
        var k = key(c.x, c.y);
        if (st.vals[k] === c.ch) return false;
        st.vals[k] = c.ch;
        st.hint[k] = true;
        delete st.mark[k];
        return true;
      }

      function hintLetter() {
        var c = curCell();
        if (st.done || !c || !left('letters')) return;
        if (giveCell(c)) { st.used.letters++; api.sfx('ok'); setMsg(null, ''); }
        paintAll();
        afterEdit();
      }

      function hintWord() {
        var w = curWord();
        if (st.done || !w || !left('words')) return;
        var changed = false;
        w.cells.forEach(function (c) { if (giveCell(c)) changed = true; });
        if (changed) { st.used.words++; api.sfx('ok'); setMsg(null, ''); }
        paintAll();
        afterEdit();
      }

      function giveUp() {
        if (st.done) return;
        var m = build();
        Object.keys(m.cells).forEach(function (k) {
          if (st.vals[k] !== m.cells[k].ch) { st.vals[k] = m.cells[k].ch; st.hint[k] = 'shown'; }
        });
        finish(true);
      }

      function score() {
        var m = build();
        var n = 0;
        Object.keys(m.cells).forEach(function (k) {
          if (st.vals[k] === m.cells[k].ch && !st.hint[k]) n++;
        });
        return n;
      }

      function finish(gaveUp) {
        st.done = true;
        st.gaveUp = gaveUp;
        var m = build();
        Object.keys(m.cells).forEach(function (k) { st.mark[k] = st.vals[k] === m.cells[k].ch ? 'ok' : 'bad'; });
        api.sfx(gaveUp ? 'flip' : 'win');
        api.refresh('result');
      }

      function solvedWords() {
        return build().words.filter(function (w) {
          return w.cells.every(function (c) { return st.vals[key(c.x, c.y)] === c.ch; });
        }).length;
      }

      /* ---------- частичная перерисовка ---------- */

      function cellEl(x, y) { return box && box.querySelector('.cw-in[data-x="' + x + '"][data-y="' + y + '"]'); }

      function paintCell(x, y) {
        var el = cellEl(x, y);
        if (!el) return;
        var k = key(x, y);
        el.value = st.vals[k] || '';
        var wrap = el.parentNode;
        wrap.classList.toggle('is-ok', st.mark[k] === 'ok');
        wrap.classList.toggle('is-bad', st.mark[k] === 'bad');
        wrap.classList.toggle('is-hint', !!st.hint[k]);
        wrap.classList.toggle('is-filled', !!st.vals[k]);
        el.readOnly = st.done || !!st.hint[k];
      }

      function paintSelection() {
        if (!box) return;
        var w = curWord();
        box.querySelectorAll('.cw-cell').forEach(function (el) { el.classList.remove('is-word', 'is-active'); });
        if (w) {
          w.cells.forEach(function (c) {
            var el = cellEl(c.x, c.y);
            if (el) el.parentNode.classList.add('is-word');
          });
        }
        if (st.sel) {
          var active = cellEl(st.sel.x, st.sel.y);
          if (active) active.parentNode.classList.add('is-active');
        }
        box.querySelectorAll('.cw-clue').forEach(function (el) {
          el.classList.toggle('is-active', !!w && Number(el.dataset.w) === w.i);
        });
        var now = box.querySelector('.cw-current');
        if (now) {
          now.innerHTML = w ? '<b>' + w.num + ' · ' + api.esc(dirName(w.dir)) + '</b> ' + api.rich(w.clue) +
            ' <em>(' + api.esc(api.t('letters', { n: w.len })) + ')</em>' : '';
        }
        paintTools();
      }

      function paintClues() {
        if (!box) return;
        build().words.forEach(function (w) {
          var el = box.querySelector('.cw-clue[data-w="' + w.i + '"]');
          if (!el) return;
          var good = w.cells.every(function (c) { return st.mark[key(c.x, c.y)] === 'ok'; });
          el.classList.toggle('is-solved', good);
        });
      }

      function paintMsg() {
        var el = box && box.querySelector('.cw-msg');
        if (!el) return;
        el.className = 'm-feedback cw-msg' + (st.msg ? ' m-' + st.msg.kind : '');
        el.textContent = st.msg ? st.msg.text : ' ';
      }

      function hintLabel(kind) {
        var n = left(kind);
        return api.t(kind === 'letters' ? 'hintLetter' : 'hintWord', { n: n === Infinity ? '∞' : n });
      }

      function paintTools() {
        if (!box) return;
        var bl = box.querySelector('[data-act="hint-letter"]');
        var bw = box.querySelector('[data-act="hint-word"]');
        if (bl) { bl.textContent = hintLabel('letters'); bl.disabled = !left('letters') || !st.sel; }
        if (bw) { bw.textContent = hintLabel('words'); bw.disabled = !left('words') || !st.sel; }
      }

      function paintAll() {
        var m = build();
        Object.keys(m.cells).forEach(function (k) { paintCell(m.cells[k].x, m.cells[k].y); });
        paintClues();
        paintSelection();
      }

      /* ---------- разметка ---------- */

      function gridHtml() {
        var m = build();
        var out = '';
        for (var y = 0; y < m.rows; y++) {
          for (var x = 0; x < m.cols; x++) {
            var c = m.cells[key(x, y)];
            if (!c) { out += '<span class="cw-block" aria-hidden="true"></span>'; continue; }
            out += '<span class="cw-cell">' + (c.num ? '<span class="cw-n" aria-hidden="true">' + c.num + '</span>' : '') +
              '<input class="cw-in" type="text" maxlength="2" inputmode="none" autocomplete="off" autocapitalize="characters" ' +
              'autocorrect="off" spellcheck="false" enterkeyhint="next" data-x="' + x + '" data-y="' + y + '" aria-label="' +
              api.esc(api.t('cell', { r: y + 1, c: x + 1 }) + (c.num ? ', ' + api.t('number', { n: c.num }) : '')) + '"></span>';
          }
        }
        return '<div class="cw-grid" style="--cw-cols:' + m.cols + '">' + out + '</div>';
      }

      function cluesHtml() {
        var m = build();
        function list(dir) {
          return '<section class="cw-list"><h3>' + api.esc(dirName(dir)) + '</h3><ol>' + m.words.filter(function (w) { return w.dir === dir; })
            .sort(function (a, b) { return a.num - b.num; }).map(function (w) {
              return '<li><button type="button" class="cw-clue" data-w="' + w.i + '"><b>' + w.num + '</b><span>' + api.rich(w.clue) +
                ' <em>(' + api.esc(api.t('letters', { n: w.len })) + ')</em></span><i class="cw-tick" aria-hidden="true">✓</i></button></li>';
            }).join('') + '</ol></section>';
        }
        return '<div class="cw-clues">' + list('across') + list('down') + '</div>';
      }

      function keyboardHtml() {
        if (!st.kb || st.done) return '';
        return '<div class="cw-kb" role="group" aria-label="' + api.esc(api.t('keyboard')) + '">' +
          Array.from(alphabet()).map(function (ch) { return '<button type="button" class="cw-key" data-k="' + ch + '">' + ch + '</button>'; }).join('') +
          '<button type="button" class="cw-key cw-key-wide" data-k="back" aria-label="' + api.esc(api.t('erase')) + '">⌫</button></div>';
      }

      function toolsHtml() {
        if (st.done) return '';
        var modes = ['off', 'normal', 'unlimited'].map(function (m) {
          return '<button type="button" class="g-mode" data-hm="' + m + '" aria-pressed="' + (st.hintMode === m) + '">' +
            api.esc(api.t('hints' + m.charAt(0).toUpperCase() + m.slice(1))) + '</button>';
        }).join('');
        return '<div class="cw-tools"><button type="button" class="btn btn-primary" data-act="check" data-focus="check">' + api.esc(api.t('check')) + '</button>' +
          '<button type="button" class="btn" data-act="hint-letter"></button><button type="button" class="btn" data-act="hint-word"></button>' +
          '<button type="button" class="btn" data-act="kb" aria-pressed="' + st.kb + '">' + api.esc(api.t('keyboard')) + '</button>' +
          '<button type="button" class="btn" data-act="giveup">' + api.esc(api.t('giveUp')) + '</button></div>' +
          '<div class="cw-hintmode" role="group" aria-label="' + api.esc(api.t('hintsTitle')) + '"><span>' + api.esc(api.t('hintsTitle')) + ':</span>' + modes + '</div>';
      }

      function resultHtml() {
        var m = build();
        var extra = '<table class="g-table"><tbody>' +
          '<tr><th scope="row">' + api.esc(api.t('wordsSolved')) + '</th><td>' + solvedWords() + ' / ' + m.words.length + '</td></tr>' +
          '<tr><th scope="row">' + api.esc(api.t('hintsUsed')) + '</th><td>' + api.esc(api.t('hintsUsedValue', { a: st.used.letters, b: st.used.words })) + '</td></tr>' +
          '</tbody></table>' + (st.gaveUp ? '<p class="m-feedback m-info">' + api.esc(api.t('shown')) + '</p>' : '');
        return api.resultHtml(score(), m.total, extra);
      }

      function render(target) {
        box = target;
        var m = build();
        if (!st.sel && m.words.length) {
          // сразу выбрано первое слово: подсказки и экранная клавиатура работают без лишнего касания
          st.sel = { x: m.words[0].cells[0].x, y: m.words[0].cells[0].y };
          st.dir = m.words[0].dir;
        }
        target.innerHTML =
          (st.done ? resultHtml() : '') +
          '<p class="m-feedback cw-msg">&nbsp;</p>' +
          '<div class="cw-layout"><div class="cw-main"><p class="cw-current" aria-hidden="true"></p><div class="cw-scroll">' + gridHtml() + '</div>' +
          toolsHtml() + keyboardHtml() + '</div>' + cluesHtml() + '</div>';
        paintAll();
        paintMsg();
      }

      function attach(target) {
        box = target;
        var wasSelected = false;

        target.addEventListener('mousedown', function (event) {
          var el = event.target.closest('.cw-in');
          wasSelected = !!(el && st.sel && Number(el.dataset.x) === st.sel.x && Number(el.dataset.y) === st.sel.y);
          if (event.target.closest('.cw-kb')) event.preventDefault(); // фокус остаётся в клетке
        });

        target.addEventListener('click', function (event) {
          var cell = event.target.closest('.cw-in');
          if (cell) { select(Number(cell.dataset.x), Number(cell.dataset.y), wasSelected); focusCell(); return; }
          var b = event.target.closest('button');
          if (!b || !target.contains(b)) return;
          var d = b.dataset;
          if (d.k) { if (d.k === 'back') erase(); else typeChar(d.k); focusCell(); }
          else if (d.w !== undefined) {
            var w = build().words[Number(d.w)];
            st.dir = w.dir;
            select(w.cells[0].x, w.cells[0].y, false);
            focusCell();
          } else if (d.hm) { st.hintMode = hintPref = d.hm; api.refresh(); focusCell(); }
          else if (d.act === 'check') check();
          else if (d.act === 'hint-letter') { hintLetter(); focusCell(); }
          else if (d.act === 'hint-word') { hintWord(); focusCell(); }
          else if (d.act === 'kb') { st.kb = kbPref = !st.kb; api.refresh(); }
          else if (d.act === 'giveup') giveUp();
        });

        target.addEventListener('focusin', function (event) {
          var cell = event.target.closest('.cw-in');
          if (!cell) return;
          var x = Number(cell.dataset.x);
          var y = Number(cell.dataset.y);
          if (!st.sel || st.sel.x !== x || st.sel.y !== y) select(x, y, false);
        });

        // Ввод буквы: берём последний введённый символ и сразу показываем в клетке только принятую букву.
        target.addEventListener('input', function (event) {
          var el = event.target.closest('.cw-in');
          if (!el) return;
          var typed = Array.from(el.value).pop();
          var x = Number(el.dataset.x);
          var y = Number(el.dataset.y);
          el.value = st.vals[key(x, y)] || '';
          if (!st.sel || st.sel.x !== x || st.sel.y !== y) select(x, y, false);
          if (typed) typeChar(typed);
          focusCell();
        });

        target.addEventListener('keydown', function (event) {
          var el = event.target.closest('.cw-in');
          if (!el || event.ctrlKey || event.metaKey || event.altKey) return;
          var k = event.key;
          if (k === 'Backspace' || k === 'Delete') { event.preventDefault(); erase(); focusCell(); }
          else if (k === 'ArrowLeft') { event.preventDefault(); move(-1, 0); }
          else if (k === 'ArrowRight') { event.preventDefault(); move(1, 0); }
          else if (k === 'ArrowUp') { event.preventDefault(); move(0, -1); }
          else if (k === 'ArrowDown') { event.preventDefault(); move(0, 1); }
          else if (k === ' ' || k === 'Spacebar') {
            event.preventDefault();
            var c = curCell();
            if (c && c.across >= 0 && c.down >= 0) { st.dir = st.dir === 'across' ? 'down' : 'across'; paintSelection(); }
          } else if (k === 'Enter') { event.preventDefault(); check(); }
        });
      }

      return {
        start: start, sig: sig, render: render, attach: attach,
        rebind: function () { st.msg = null; modelFor = null; },
        rules: function () { return api.t('rules'); },
        state: function () { return st; }
      };
    }
  };
})();
