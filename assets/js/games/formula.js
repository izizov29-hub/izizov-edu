/*
 * Механика «Собери формулу»: составление физических формул, единиц и обозначений из символов.
 * Универсальна: подходит для любого предмета и класса (физика, математика, химия …).
 * Содержание — в game.json:
 *   tasks: [{
 *     kind:   "formula" | "unit" | "quantity"      — подпись типа задания
 *     prompt: "Составьте формулу давления"         — формулировка (поддерживает $…$ и F_{тр})
 *     target: ["p", "=", "F", "/", "S"]            — верная последовательность символов (одна ячейка на символ)
 *     alts:   [["…"]]                              — другие верные записи (необязательно; та же длина)
 *     bank:   ["m", "V"]                           — лишние символы-«ловушки» (необязательно)
 *     traps:  [{ seq: ["p","=","S","/","F"], why: "объяснение типичной ошибки" }]   (необязательно)
 *     why:    "объяснение, которое видит ученик после задания"
 *   }]
 * Управление: перетаскивание символа в ячейку (мышь, палец, перо) либо «коснуться символа — коснуться ячейки».
 * Проверка автоматическая. Баллы: верно с первой попытки — 2, со второй — 1; после двух ошибок показывается
 * правильный ответ (0 баллов). Ключ ответа не показывается, пока не исчерпаны попытки.
 */
(function () {
  'use strict';

  var PER_TASK = 2;
  var MAX_TRIES = 2;
  var DRAG_START = 8;

  IZ.mechanics = IZ.mechanics || {};
  IZ.mechanics.formula = {
    modes: ['student', 'demo'],
    sound: true,

    create: function (api) {
      var st = null;
      var keyboard = false;
      var justDragged = false;

      function tokensOf(task) { return task.target.concat(task.bank || []); }

      function sig(game) {
        return game.tasks.map(function (t) {
          return t.target.length + '.' + (t.bank || []).length;
        }).join(',');
      }

      function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }

      function start(game) {
        st = {
          cur: 0,
          tasks: game.tasks.map(function (task) {
            var n = tokensOf(task).length;
            return {
              order: api.shuffle(range(n)),
              slots: task.target.map(function () { return null; }),
              tries: 0, earned: 0, state: 'open', marks: null, sel: null, msg: null
            };
          })
        };
        updateScore();
      }

      function score() { return st.tasks.reduce(function (a, t) { return a + t.earned; }, 0); }
      function updateScore() { api.setScore(score(), api.game().tasks.length * PER_TASK); }

      function task() { return api.game().tasks[st.cur]; }
      function ts() { return st.tasks[st.cur]; }
      function text(tok) { return tokensOf(task())[tok]; }
      function seqText(slots, game, index) {
        var list = tokensOf(game.tasks[index]);
        return slots.map(function (tok) { return tok === null ? null : list[tok]; });
      }
      function equal(a, b) {
        if (a.length !== b.length) return false;
        for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
        return true;
      }
      function variants(t) { return [t.target].concat(t.alts || []); }

      /* ---------- действия ---------- */

      function clearFeedback(s) { s.marks = null; s.msg = null; }

      function place(tok, pos) {
        var s = ts();
        if (s.state !== 'open') return;
        var from = s.slots.indexOf(tok);
        var occupant = s.slots[pos];
        if (from === pos) { s.sel = null; api.refresh(); return; }
        s.slots[pos] = tok;
        if (from !== -1) s.slots[from] = occupant === tok ? null : occupant;
        s.sel = null;
        clearFeedback(s);
        api.sfx('key');
        api.refresh(keyboard ? 's' + pos : null);
      }

      function unplace(pos) {
        var s = ts();
        if (s.state !== 'open' || s.slots[pos] === null) return;
        s.slots[pos] = null;
        s.sel = null;
        clearFeedback(s);
        api.refresh(keyboard ? 's' + pos : null);
      }

      function select(tok) {
        var s = ts();
        if (s.state !== 'open') return;
        s.sel = s.sel === tok ? null : tok;
        s.msg = s.sel === null ? null : { kind: 'info', text: api.t('picked', { text: api.plain(text(tok)) }) };
        if (s.msg) api.say(s.msg.text);
        api.refresh(keyboard ? 't' + tok : null);
      }

      function clear() {
        var s = ts();
        if (s.state !== 'open') return;
        s.slots = s.slots.map(function () { return null; });
        s.sel = null;
        clearFeedback(s);
        api.refresh();
      }

      function bestVariant(t, seq) {
        var best = variants(t)[0], bestHits = -1;
        variants(t).forEach(function (v) {
          var hits = 0;
          for (var i = 0; i < v.length; i++) if (seq[i] === v[i]) hits++;
          if (hits > bestHits) { best = v; bestHits = hits; }
        });
        return { variant: best, hits: bestHits };
      }

      function reveal(index) {
        var game = api.game();
        var t = game.tasks[index];
        var s = st.tasks[index];
        var list = tokensOf(t);
        var used = {};
        s.slots = t.target.map(function (want) {
          for (var k = 0; k < list.length; k++) if (!used[k] && list[k] === want) { used[k] = true; return k; }
          return null;
        });
      }

      function check() {
        var game = api.game();
        var t = task();
        var s = ts();
        if (s.state !== 'open') return;
        if (s.slots.indexOf(null) !== -1) {
          s.msg = { kind: 'info', text: api.t('fill') };
          api.say(s.msg.text);
          api.refresh();
          return;
        }
        var seq = seqText(s.slots, game, st.cur);
        var right = variants(t).some(function (v) { return equal(seq, v); });
        if (right) {
          s.earned = Math.max(0, PER_TASK - s.tries);
          s.state = 'done';
          s.marks = seq.map(function () { return true; });
          s.msg = { kind: 'ok', text: api.t('ok') };
          api.sfx('ok');
        } else {
          s.tries++;
          var best = bestVariant(t, seq);
          s.marks = seq.map(function (x, i) { return x === best.variant[i]; });
          var trap = (t.traps || []).filter(function (tr) { return equal(seq, tr.seq); })[0];
          var parts = [api.t('no'), api.t('partial', { k: best.hits, n: seq.length })];
          if (trap) parts.push(trap.why);
          if (s.tries >= MAX_TRIES) {
            s.state = 'failed';
            s.earned = 0;
            reveal(st.cur);
            s.marks = s.slots.map(function () { return true; });
            parts.push(api.t('revealed'));
          } else {
            parts.push(api.t('left', { n: MAX_TRIES - s.tries }));
          }
          s.msg = { kind: 'no', text: parts.join(' ') };
          api.sfx('no');
        }
        updateScore();
        api.say(s.msg.text);
        api.refresh('next');
      }

      function next() {
        if (ts().state === 'open') return;
        if (st.cur < api.game().tasks.length - 1) {
          st.cur++;
          api.refresh('c');
        } else {
          st.cur = api.game().tasks.length;
          api.sfx('win');
          api.refresh('result');
        }
      }

      /* ---------- рисование ---------- */

      function render(box) {
        var game = api.game();
        if (st.cur >= game.tasks.length) { box.innerHTML = finalView(); return; }
        var t = task();
        var s = ts();
        var list = tokensOf(t);
        var placed = {};
        s.slots.forEach(function (tok) { if (tok !== null) placed[tok] = true; });
        var open = s.state === 'open';

        var dots = '<ol class="f-dots" aria-hidden="true">' + st.tasks.map(function (x, i) {
          var cls = i === st.cur ? 'is-cur' : x.state === 'done' ? 'is-ok' : x.state === 'failed' ? 'is-bad' : '';
          return '<li class="' + cls + '"></li>';
        }).join('') + '</ol>';

        var head = '<div class="c-head"><p class="m-stat">' + api.esc(api.t('task', { n: st.cur + 1, m: game.tasks.length })) +
          ' · ' + api.esc(api.t('kind_' + (t.kind || 'formula'))) + '</p>' + dots + '</div>';

        var prompt = '<h2 class="f-prompt">' + api.rich(t.prompt) + '</h2>';

        var slots = '<section class="f-answer" aria-label="' + api.esc(api.t('slotsTitle')) + '"><div class="f-slots">' +
          s.slots.map(function (tok, pos) {
            var mark = s.marks ? (s.marks[pos] ? ' is-ok' : ' is-bad') : '';
            var label = tok === null ? api.t('slotEmpty', { n: pos + 1 }) : api.plain(list[tok]);
            return '<button type="button" class="fslot' + (tok === null ? ' is-empty' : '') + mark + (s.sel !== null && open ? ' is-target' : '') +
              '" data-pos="' + pos + '"' + (tok !== null ? ' data-tok="' + tok + '"' : '') + ' data-focus="s' + pos + '" aria-label="' +
              api.esc(label) + '"' + (open ? '' : ' disabled') + '>' + (tok === null ? '' : api.rich(list[tok])) + '</button>';
          }).join('') + '</div></section>';

        var pool = '<section class="f-bank" aria-label="' + api.esc(api.t('poolTitle')) + '"><ul>' +
          s.order.filter(function (tok) { return !placed[tok]; }).map(function (tok) {
            return '<li><button type="button" class="ftok' + (s.sel === tok ? ' is-selected' : '') + '" data-tok="' + tok + '" data-focus="t' + tok +
              '" aria-pressed="' + (s.sel === tok) + '"' + (open ? '' : ' disabled') + '>' + api.rich(list[tok]) + '</button></li>';
          }).join('') + '</ul></section>';

        var controls = '<div class="g-actions f-actions">' + (open
          ? '<button type="button" class="btn btn-primary" data-act="f-check" data-focus="c">' + api.esc(api.t('check')) + '</button>' +
            '<button type="button" class="btn" data-act="f-clear">' + api.esc(api.t('clear')) + '</button>'
          : '<button type="button" class="btn btn-primary" data-act="f-next" data-focus="next">' +
            api.esc(api.t(st.cur === game.tasks.length - 1 ? 'finish' : 'next')) + '</button>') + '</div>';

        var feedback = '<p class="m-feedback' + (s.msg ? ' m-' + s.msg.kind : '') + '">' + (s.msg ? api.rich(s.msg.text) : '&nbsp;') + '</p>';
        var explain = !open && t.why ? '<p class="f-why"><b>' + api.esc(api.t('why')) + '</b> ' + api.rich(t.why) + '</p>' : '';
        var answer = s.state === 'failed'
          ? '<p class="f-answer-line"><b>' + api.esc(api.t('revealedTitle')) + '</b> <span class="f-line">' +
            t.target.map(function (x) { return api.rich(x); }).join(' ') + '</span></p>'
          : '';

        box.innerHTML = head + prompt + slots + feedback + pool + controls + explain + answer;
      }

      function finalView() {
        var game = api.game();
        var wrong = st.tasks.map(function (x, i) { return i; }).filter(function (i) { return st.tasks[i].tries > 0; });
        var extra = '<h3>' + api.esc(api.t('review')) + '</h3>' + (wrong.length
          ? '<ul class="g-review">' + wrong.map(function (i) {
            var t = game.tasks[i];
            return '<li><b>' + api.rich(t.prompt) + '</b> → <span class="f-line">' + t.target.map(function (x) { return api.rich(x); }).join(' ') +
              '</span>' + (t.why ? '. ' + api.rich(t.why) : '') + '</li>';
          }).join('') + '</ul>'
          : '<p>' + api.esc(api.t('noMistakes')) + '</p>');
        return api.resultHtml(score(), game.tasks.length * PER_TASK, extra);
      }

      /* ---------- события ---------- */

      function dropAt(x, y) {
        var el = document.elementFromPoint(x, y);
        if (!el) return null;
        var slot = el.closest('.fslot');
        if (slot) return { slot: Number(slot.dataset.pos) };
        return el.closest('.f-bank') ? { bank: true } : null;
      }

      function attach(box) {
        var drag = null;

        function cleanup() {
          document.removeEventListener('pointermove', onMove);
          document.removeEventListener('pointerup', onUp);
          document.removeEventListener('pointercancel', onCancel);
          if (drag) {
            if (drag.ghost) drag.ghost.remove();
            drag.el.classList.remove('is-dragging');
            box.querySelectorAll('.is-over').forEach(function (b) { b.classList.remove('is-over'); });
          }
          drag = null;
        }

        function onMove(event) {
          if (!drag || event.pointerId !== drag.pointerId) return;
          if (!drag.ghost) {
            if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < DRAG_START) return;
            var ghost = drag.el.cloneNode(true);
            ghost.classList.add('is-ghost');
            ghost.removeAttribute('data-focus');
            ghost.style.minWidth = drag.el.offsetWidth + 'px';
            document.body.appendChild(ghost);
            drag.ghost = ghost;
            drag.el.classList.add('is-dragging');
          }
          drag.ghost.style.left = event.clientX + 'px';
          drag.ghost.style.top = event.clientY + 'px';
          var over = dropAt(event.clientX, event.clientY);
          box.querySelectorAll('.fslot, .f-bank').forEach(function (b) { b.classList.remove('is-over'); });
          if (over && over.slot !== undefined) box.querySelector('.fslot[data-pos="' + over.slot + '"]').classList.add('is-over');
          if (over && over.bank) box.querySelector('.f-bank').classList.add('is-over');
          event.preventDefault();
        }

        function onUp(event) {
          if (!drag || event.pointerId !== drag.pointerId) return;
          var tok = drag.tok;
          var moved = !!drag.ghost;
          var target = moved ? dropAt(event.clientX, event.clientY) : null;
          cleanup();
          if (!moved) return;
          justDragged = true;
          window.setTimeout(function () { justDragged = false; }, 0);
          keyboard = false;
          if (target && target.slot !== undefined) place(tok, target.slot);
          else if (target && target.bank) { var at = ts().slots.indexOf(tok); if (at !== -1) unplace(at); else api.refresh(); }
          else api.refresh();
        }

        function onCancel() { cleanup(); }

        box.addEventListener('pointerdown', function (event) {
          var el = event.target.closest('.ftok, .fslot[data-tok]');
          if (!el || el.disabled || (event.pointerType === 'mouse' && event.button !== 0)) return;
          cleanup();
          drag = { el: el, tok: Number(el.dataset.tok), x: event.clientX, y: event.clientY, ghost: null, pointerId: event.pointerId };
          document.addEventListener('pointermove', onMove, { passive: false });
          document.addEventListener('pointerup', onUp);
          document.addEventListener('pointercancel', onCancel);
        });

        box.addEventListener('click', function (event) {
          if (justDragged) { justDragged = false; return; }
          keyboard = event.detail === 0;
          var act = event.target.closest('[data-act]');
          if (act && box.contains(act)) {
            if (act.dataset.act === 'f-check') check();
            else if (act.dataset.act === 'f-clear') clear();
            else if (act.dataset.act === 'f-next') next();
            return;
          }
          if (st.cur >= api.game().tasks.length) return;
          var s = ts();
          var slot = event.target.closest('.fslot');
          if (slot && box.contains(slot)) {
            var pos = Number(slot.dataset.pos);
            if (s.sel !== null) place(s.sel, pos);
            else unplace(pos);
            return;
          }
          var tokEl = event.target.closest('.ftok');
          if (tokEl && box.contains(tokEl)) { select(Number(tokEl.dataset.tok)); return; }
          if (event.target.closest('.f-bank') && s.sel !== null) { s.sel = null; api.refresh(); }
        });
      }

      return {
        start: start, sig: sig, render: render, attach: attach,
        rebind: function () { st.tasks.forEach(function (s) { s.msg = null; }); },
        state: function () { return st; }
      };
    }
  };
})();
