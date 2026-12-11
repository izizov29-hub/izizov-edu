/*
 * Механика «Найди пару»: сопоставление понятий, формул и единиц измерения.
 * Содержание — в game.json:
 *   rounds: [{ title, leftLabel, rightLabel, pairs: [{ a, b }], distractors: ["лишняя карточка"] }]
 * Баллы: пара с первой попытки — 2, со второй — 1, дальше — 0. Состояние не зависит от языка:
 * пары определяются номерами, поэтому переключение RU/KZ не сбрасывает игру.
 */
(function () {
  'use strict';

  var PER_PAIR = 2;

  IZ.mechanics = IZ.mechanics || {};
  IZ.mechanics.match = {
    modes: ['student', 'demo'],

    create: function (api) {
      var st = null;
      var keyboard = false;

      function indexes(n) {
        var list = [];
        for (var i = 0; i < n; i++) list.push(i);
        return list;
      }

      // Порядок правого столбца не должен совпадать с левым, иначе пары стоят «в ряд».
      function arrange(round) {
        var left = [];
        var right = [];
        for (var tries = 0; tries < 12; tries++) {
          left = api.shuffle(indexes(round.pairs.length));
          right = api.shuffle(indexes(round.pairs.length).map(function (i) { return 'p' + i; })
            .concat((round.distractors || []).map(function (_, j) { return 'd' + j; })));
          var order = right.filter(function (id) { return id[0] === 'p'; });
          var same = round.pairs.length > 2 && left.every(function (id, k) { return 'p' + id === order[k]; });
          if (!same) break;
        }
        return { left: left, right: right };
      }

      function sig(game) {
        return game.rounds.map(function (r) { return r.pairs.length + ':' + (r.distractors || []).length; }).join('|');
      }

      function start(game) {
        st = {
          round: 0,
          rounds: game.rounds.map(function (round) {
            var order = arrange(round);
            return {
              left: order.left, right: order.right,
              found: [],
              tries: round.pairs.map(function () { return 0; }),
              earned: round.pairs.map(function () { return 0; }),
              mistakes: 0, sel: null, msg: null, flash: null, finished: false
            };
          })
        };
        updateScore();
      }

      function total() {
        var score = 0;
        var max = 0;
        st.rounds.forEach(function (r, k) {
          max += api.game().rounds[k].pairs.length * PER_PAIR;
          r.earned.forEach(function (e) { score += e; });
        });
        return { score: score, max: max };
      }

      function updateScore() {
        var sum = total();
        api.setScore(sum.score, sum.max);
      }

      function textOf(round, side, id) {
        return side === 'l' ? round.pairs[id].a
          : id[0] === 'p' ? round.pairs[Number(id.slice(1))].b : round.distractors[Number(id.slice(1))];
      }

      /* ---------- действия ---------- */

      function pick(side, id) {
        var r = st.rounds[st.round];
        if (r.finished) return;
        if (r.sel && r.sel.side === side) {
          r.sel = (r.sel.id === id) ? null : { side: side, id: id };
        } else if (r.sel) {
          check(r, side === 'l' ? id : r.sel.id, side === 'r' ? id : r.sel.id);
          return;
        } else {
          r.sel = { side: side, id: id };
        }
        var round = api.game().rounds[st.round];
        r.msg = r.sel ? { kind: 'info', text: api.t('picked', { text: api.plain(textOf(round, r.sel.side, r.sel.id)) }) } : null;
        if (r.msg) api.say(r.msg.text);
        api.refresh();
      }

      function check(r, leftId, rightId) {
        var round = api.game().rounds[st.round];
        r.sel = null;
        if (rightId === 'p' + leftId) {
          r.earned[leftId] = Math.max(0, PER_PAIR - r.tries[leftId]);
          r.found.push(leftId);
          r.msg = { kind: 'ok', text: api.t('ok') };
          r.flash = null;
          if (r.found.length === round.pairs.length) r.finished = true;
        } else {
          r.tries[leftId]++;
          r.mistakes++;
          r.msg = { kind: 'no', text: api.t('no') };
          r.flash = { l: leftId, r: rightId };
        }
        updateScore();
        api.say(r.msg.text);
        api.refresh(keyboard ? (r.finished ? 'next' : firstKey(r)) : null);
        if (r.flash) {
          window.setTimeout(function () {
            r.flash = null;
            document.querySelectorAll('.mcard.is-wrong').forEach(function (el) { el.classList.remove('is-wrong'); });
          }, 800);
        }
      }

      function firstKey(r) {
        var rest = r.left.filter(function (id) { return r.found.indexOf(id) === -1; });
        return rest.length ? 'l' + rest[0] : null;
      }

      function nextRound() {
        if (st.round < st.rounds.length - 1) { st.round++; api.refresh('round'); } else { st.round = st.rounds.length; api.refresh('result'); }
      }

      /* ---------- рисование ---------- */

      function card(side, id, text, r) {
        var chosen = r.sel && r.sel.side === side && r.sel.id === id;
        var wrong = r.flash && ((side === 'l' && r.flash.l === id) || (side === 'r' && r.flash.r === id));
        return '<li><button type="button" class="mcard' + (chosen ? ' is-selected' : '') + (wrong ? ' is-wrong' : '') +
          '" data-side="' + side + '" data-id="' + id + '" data-focus="' + side + id + '" aria-pressed="' + !!chosen + '">' +
          api.rich(text) + '</button></li>';
      }

      function roundView() {
        var data = api.game().rounds[st.round];
        var r = st.rounds[st.round];
        var found = r.found.length ? '<section class="m-found" aria-label="' + api.esc(api.t('foundTitle')) + '"><h3>' +
          api.esc(api.t('foundTitle')) + '</h3><ul>' + r.found.map(function (i) {
            return '<li><span class="m-tick" aria-hidden="true">✓</span><span>' + api.rich(data.pairs[i].a) +
              '</span><span class="m-link" aria-hidden="true">↔</span><span>' + api.rich(data.pairs[i].b) + '</span></li>';
          }).join('') + '</ul></section>' : '';

        var roundScore = r.earned.reduce(function (a, b) { return a + b; }, 0);
        var board = r.finished
          ? '<div class="m-done"><p class="m-feedback m-ok">' + api.esc(api.t('roundDone', { s: roundScore, m: data.pairs.length * PER_PAIR })) + '</p>' +
            '<button type="button" class="btn btn-primary" data-act="next" data-focus="next">' +
            api.esc(api.t(st.round < st.rounds.length - 1 ? 'next' : 'finish')) + '</button></div>'
          : '<div class="m-board">' +
            '<div class="m-col"><h3>' + api.rich(data.leftLabel || api.t('leftDefault')) + '</h3><ul>' +
              r.left.filter(function (i) { return r.found.indexOf(i) === -1; }).map(function (i) { return card('l', i, data.pairs[i].a, r); }).join('') + '</ul></div>' +
            '<div class="m-col"><h3>' + api.rich(data.rightLabel || api.t('rightDefault')) + '</h3><ul>' +
              r.right.filter(function (id) { return id[0] !== 'p' || r.found.indexOf(Number(id.slice(1))) === -1; })
                .map(function (id) { return card('r', id, textOf(data, 'r', id), r); }).join('') + '</ul></div></div>' +
            '<p class="m-feedback' + (r.msg ? ' m-' + r.msg.kind : '') + '">' + (r.msg ? api.esc(r.msg.text) : '&nbsp;') + '</p>';

        return '<div class="m-head"><h2 tabindex="-1" data-focus="round">' + api.esc(api.t('round', { n: st.round + 1, m: st.rounds.length })) +
          (data.title ? ' · ' + api.rich(data.title) : '') + '</h2>' +
          '<p class="m-stat">' + api.esc(api.t('found', { a: r.found.length, b: data.pairs.length })) + ' · ' +
          api.esc(api.t('mistakes', { n: r.mistakes })) + '</p></div>' + found + board;
      }

      function finalView() {
        var sum = total();
        var rows = '';
        var repeat = '';
        st.rounds.forEach(function (r, k) {
          var data = api.game().rounds[k];
          rows += '<tr><th scope="row">' + (data.title ? api.rich(data.title) : api.esc(api.t('round', { n: k + 1, m: st.rounds.length }))) +
            '</th><td>' + r.earned.reduce(function (a, b) { return a + b; }, 0) + ' / ' + data.pairs.length * PER_PAIR +
            '</td><td>' + api.esc(api.t('mistakes', { n: r.mistakes })) + '</td></tr>';
          data.pairs.forEach(function (p, i) {
            if (r.tries[i] > 0) repeat += '<li>' + api.rich(p.a) + ' ↔ ' + api.rich(p.b) + '</li>';
          });
        });
        var extra = '<table class="g-table"><tbody>' + rows + '</tbody></table>' +
          '<h3>' + api.esc(api.t('review')) + '</h3>' +
          (repeat ? '<p>' + api.esc(api.t('toRepeat')) + '</p><ul class="g-review">' + repeat + '</ul>' : '<p>' + api.esc(api.t('noMistakes')) + '</p>');
        return api.resultHtml(sum.score, sum.max, extra);
      }

      function render(box) {
        box.innerHTML = st.round >= st.rounds.length ? finalView() : roundView();
      }

      function attach(box) {
        box.addEventListener('click', function (event) {
          var b = event.target.closest('button');
          if (!b || !box.contains(b)) return;
          keyboard = event.detail === 0;
          if (b.dataset.side) pick(b.dataset.side, b.dataset.side === 'l' ? Number(b.dataset.id) : b.dataset.id);
          else if (b.dataset.act === 'next') nextRound();
        });
      }

      return {
        start: start, sig: sig, render: render, attach: attach,
        // Язык сменился: подсказка осталась бы на прежнем языке, поэтому её сбрасываем.
        rebind: function () { st.rounds.forEach(function (r) { r.msg = null; }); },
        state: function () { return st; }
      };
    }
  };
})();
