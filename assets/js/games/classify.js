/*
 * Механика «Классификация»: распределение объектов по категориям.
 * Содержание — в game.json:
 *   categories: [{ id, title }]
 *   items: [{ text, cat: "<id категории>", why: "пояснение к верному ответу" }]
 * Управление: перетаскивание (мышь, палец, перо) либо «коснуться карточки — коснуться группы»
 * (работает и с клавиатуры). Баллы: карточка с первой попытки — 2, со второй — 1, дальше — 0.
 */
(function () {
  'use strict';

  var PER_ITEM = 2;
  var DRAG_START = 8;   // px: меньше — это касание, а не перетаскивание

  IZ.mechanics = IZ.mechanics || {};
  IZ.mechanics.classify = {
    modes: ['student', 'demo'],

    create: function (api) {
      var st = null;
      var keyboard = false;
      var justDragged = false;

      function sig(game) { return game.categories.length + ':' + game.items.length; }

      function start(game) {
        st = {
          order: api.shuffle(game.items.map(function (_, i) { return i; })),
          placed: {},            // карточка → номер категории (только верные размещения)
          tries: game.items.map(function () { return 0; }),
          earned: game.items.map(function () { return 0; }),
          mistakes: 0, sel: null, msg: null, flash: null
        };
        updateScore();
      }

      function catIndex(item) {
        var game = api.game();
        var id = game.items[item].cat;
        for (var k = 0; k < game.categories.length; k++) if (game.categories[k].id === id) return k;
        return -1;
      }

      function remaining() {
        return st.order.filter(function (i) { return st.placed[i] === undefined; });
      }

      function updateScore() {
        var score = st.earned.reduce(function (a, b) { return a + b; }, 0);
        api.setScore(score, api.game().items.length * PER_ITEM);
      }

      /* ---------- действия ---------- */

      function select(item) {
        if (st.placed[item] !== undefined) return;
        st.sel = st.sel === item ? null : item;
        st.msg = st.sel === null ? null : { kind: 'info', text: api.t('picked', { text: api.plain(api.game().items[item].text) }) };
        if (st.msg) api.say(st.msg.text);
        api.refresh();
      }

      function place(item, cat) {
        if (st.placed[item] !== undefined) return;
        var game = api.game();
        st.sel = null;
        if (catIndex(item) === cat) {
          st.placed[item] = cat;
          st.earned[item] = Math.max(0, PER_ITEM - st.tries[item]);
          st.msg = { kind: 'ok', text: api.t('ok') + ' ' + (game.items[item].why || '') };
          st.flash = null;
        } else {
          st.tries[item]++;
          st.mistakes++;
          st.msg = { kind: 'no', text: api.t('no') };
          st.flash = item;
        }
        updateScore();
        api.say(st.msg.text);
        var rest = remaining();
        api.refresh(keyboard ? (rest.length ? 'i' + rest[0] : 'result') : (rest.length ? null : 'result'));
        if (st.flash !== null) {
          window.setTimeout(function () {
            st.flash = null;
            document.querySelectorAll('.ccard.is-wrong').forEach(function (el) { el.classList.remove('is-wrong'); });
          }, 800);
        }
      }

      /* ---------- рисование ---------- */

      function render(box) {
        var game = api.game();
        var rest = remaining();
        var done = rest.length === 0;

        var pool = done ? '' :
          '<section class="c-pool" aria-label="' + api.esc(api.t('poolTitle')) + '"><ul>' + rest.map(function (i) {
            return '<li><button type="button" class="ccard' + (st.sel === i ? ' is-selected' : '') + (st.flash === i ? ' is-wrong' : '') +
              '" data-item="' + i + '" data-focus="i' + i + '" aria-pressed="' + (st.sel === i) + '">' + api.rich(game.items[i].text) + '</button></li>';
          }).join('') + '</ul></section>';

        var bins = '<div class="c-bins c-cols-' + game.categories.length + '">' + game.categories.map(function (c, k) {
          var inside = st.order.filter(function (i) { return st.placed[i] === k; });
          return '<div class="bin" data-cat="' + k + '"><button type="button" class="bin-head" data-cat="' + k + '" data-focus="b' + k + '">' +
            api.rich(c.title) + '</button><ul class="bin-items">' +
            (inside.length ? inside.map(function (i) { return '<li class="chip">' + api.rich(game.items[i].text) + '</li>'; }).join('')
              : '<li class="bin-empty">' + api.esc(api.t('empty')) + '</li>') + '</ul></div>';
        }).join('') + '</div>';

        var head = '<div class="c-head"><p class="m-stat">' + api.esc(api.t('left', { n: rest.length })) + ' · ' +
          api.esc(api.t('mistakes', { n: st.mistakes })) + '</p></div>';
        var feedback = '<p class="m-feedback' + (st.msg ? ' m-' + st.msg.kind : '') + '">' +
          (st.msg ? api.rich(st.msg.text) : '&nbsp;') + '</p>';

        box.innerHTML = head + pool + (done ? '' : feedback) + bins + (done ? finalView() : '');
      }

      function finalView() {
        var game = api.game();
        var score = st.earned.reduce(function (a, b) { return a + b; }, 0);
        var wrong = st.order.filter(function (i) { return st.tries[i] > 0; });
        var extra = '<h3>' + api.esc(api.t('review')) + '</h3>' + (wrong.length
          ? '<ul class="g-review">' + wrong.map(function (i) {
            return '<li><b>' + api.rich(game.items[i].text) + '</b> → ' + api.rich(game.categories[catIndex(i)].title) +
              (game.items[i].why ? '. ' + api.rich(game.items[i].why) : '') + '</li>';
          }).join('') + '</ul>'
          : '<p>' + api.esc(api.t('noMistakes')) + '</p>');
        return api.resultHtml(score, game.items.length * PER_ITEM, extra);
      }

      /* ---------- события: касание и перетаскивание ---------- */

      function binAt(x, y) {
        var el = document.elementFromPoint(x, y);
        return el ? el.closest('.bin') : null;
      }

      function attach(box) {
        var drag = null;

        function cleanup() {
          document.removeEventListener('pointermove', onMove);
          document.removeEventListener('pointerup', onUp);
          document.removeEventListener('pointercancel', onCancel);
          if (drag) {
            if (drag.ghost) drag.ghost.remove();
            drag.card.classList.remove('is-dragging');
            box.querySelectorAll('.bin.is-over').forEach(function (b) { b.classList.remove('is-over'); });
          }
          drag = null;
        }

        function onMove(event) {
          if (!drag || event.pointerId !== drag.pointerId) return;
          if (!drag.ghost) {
            if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < DRAG_START) return;
            var ghost = drag.card.cloneNode(true);
            ghost.classList.add('is-ghost');
            ghost.removeAttribute('data-focus');
            ghost.style.width = drag.card.offsetWidth + 'px';
            document.body.appendChild(ghost);
            drag.ghost = ghost;
            drag.card.classList.add('is-dragging');
          }
          drag.ghost.style.left = event.clientX + 'px';
          drag.ghost.style.top = event.clientY + 'px';
          var over = binAt(event.clientX, event.clientY);
          box.querySelectorAll('.bin').forEach(function (b) { b.classList.toggle('is-over', b === over); });
          event.preventDefault();
        }

        function onUp(event) {
          if (!drag || event.pointerId !== drag.pointerId) return;
          var item = drag.item;
          var moved = !!drag.ghost;
          var bin = moved ? binAt(event.clientX, event.clientY) : null;
          cleanup();
          if (!moved) return;
          justDragged = true;                       // следующий click после перетаскивания игнорируем
          window.setTimeout(function () { justDragged = false; }, 0);
          keyboard = false;
          if (bin) place(item, Number(bin.dataset.cat)); else api.refresh();
        }

        function onCancel() { cleanup(); }

        box.addEventListener('pointerdown', function (event) {
          var card = event.target.closest('.ccard');
          if (!card || (event.pointerType === 'mouse' && event.button !== 0)) return;
          cleanup();
          drag = { card: card, item: Number(card.dataset.item), x: event.clientX, y: event.clientY, ghost: null, pointerId: event.pointerId };
          document.addEventListener('pointermove', onMove, { passive: false });
          document.addEventListener('pointerup', onUp);
          document.addEventListener('pointercancel', onCancel);
        });

        box.addEventListener('click', function (event) {
          if (justDragged) { justDragged = false; return; }
          keyboard = event.detail === 0;
          var card = event.target.closest('.ccard');
          if (card && box.contains(card)) { select(Number(card.dataset.item)); return; }
          var bin = event.target.closest('.bin');
          if (bin && box.contains(bin) && st.sel !== null) place(st.sel, Number(bin.dataset.cat));
        });
      }

      return {
        start: start, sig: sig, render: render, attach: attach,
        // Язык сменился: сообщение осталось бы на прежнем языке, поэтому его сбрасываем.
        rebind: function () { st.msg = null; },
        state: function () { return st; }
      };
    }
  };
})();
