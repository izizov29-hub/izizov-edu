/*
 * Механика «Мемори»: карточки лежат рубашкой вверх; нужно находить пары «понятие — его пара».
 * Содержание — в game.json:
 *   rules: { levels: [6, 8, 12], level: 6 }    — уровни сложности (число пар) и уровень по умолчанию
 *   images: { "ключ": { svg: "<svg…>", alt: "описание" } }   — рисунки (необязательно)
 *   pairs: [{ a, b }]   — запас пар (не меньше самого большого уровня); в партию попадают случайные.
 *                         Сторона карточки — текст, формула $…$ или рисунок: "@ключ".
 * Баллов нет: считаются попытки (две открытые карточки — одна попытка) и время; результат — от 1 до 3 звёзд.
 * Карточки переворачиваются на месте (без перерисовки), поэтому работает анимация.
 */
(function () {
  'use strict';

  var MISS_MS = 1000;

  IZ.mechanics = IZ.mechanics || {};
  IZ.mechanics.memory = {
    modes: ['student', 'demo'],
    sound: true,

    create: function (api) {
      var st = null;
      var box = null;
      var level = null;      // выбранный уровень; хранится между партиями
      var timerId = 0;
      var closeId = 0;
      var doneId = 0;
      var best = {};         // лучшие результаты этой сессии по уровням (только в памяти страницы)

      function game() { return api.game(); }
      function pool() { return game().pairs; }

      function levels() {
        var list = (game().rules && game().rules.levels) || [6, 8, 12];
        return list.filter(function (n) { return n <= pool().length; });
      }

      function stop() {
        window.clearInterval(timerId);
        window.clearTimeout(closeId);
        window.clearTimeout(doneId);
        timerId = closeId = doneId = 0;
      }

      function sig(g) {
        return g.pairs.length + ':' + ((g.rules && g.rules.levels) || []).join(',');
      }

      function start(g) {
        stop();
        var allowed = levels();
        if (level === null || allowed.indexOf(level) === -1) {
          level = (g.rules && allowed.indexOf(g.rules.level) !== -1) ? g.rules.level : allowed[0];
        }
        var ids = api.shuffle(g.pairs.map(function (_, i) { return i; })).slice(0, level);
        var deck = [];
        ids.forEach(function (p) { deck.push({ p: p, s: 'a' }, { p: p, s: 'b' }); });
        st = {
          level: level, deck: api.shuffle(deck), open: [], matched: {}, found: 0, attempts: 0,
          t0: 0, elapsed: 0, lock: false, done: false, showResult: false, msg: null, isBest: false
        };
        api.setScore(null);
      }

      function now() { return st.t0 ? Math.floor((Date.now() - st.t0) / 1000) : 0; }

      function clock(sec) {
        var m = Math.floor(sec / 60);
        var s = sec % 60;
        return m + ':' + (s < 10 ? '0' : '') + s;
      }

      function stars() {
        var n = st.level;
        return st.attempts <= Math.ceil(n * 1.8) ? 3 : st.attempts <= Math.ceil(n * 2.7) ? 2 : 1;
      }

      /* ---------- карточки ---------- */

      function faceHtml(card) {
        var text = pool()[card.p][card.s];
        if (text.charAt(0) === '@') {
          var img = (game().images || {})[text.slice(1)] || { svg: '', alt: '' };
          return '<span class="mem-img" role="img" aria-label="' + api.esc(img.alt) + '">' + img.svg + '</span>';
        }
        var size = api.plain(text).length;
        return '<span class="mem-text' + (size > 26 ? ' is-long' : size > 15 ? ' is-mid' : '') + '">' + api.rich(text) + '</span>';
      }

      function labelOf(i) {
        var card = st.deck[i];
        var text = pool()[card.p][card.s];
        if (st.open.indexOf(i) === -1 && !st.matched[i]) return api.t('closed', { n: i + 1 });
        if (text.charAt(0) === '@') return api.t('opened', { n: i + 1, text: ((game().images || {})[text.slice(1)] || {}).alt || '' });
        return api.t('opened', { n: i + 1, text: api.plain(text) });
      }

      function cardEl(i) { return box && box.querySelector('.mem-card[data-i="' + i + '"]'); }

      function paintCard(i) {
        var el = cardEl(i);
        if (!el) return;
        var open = st.open.indexOf(i) !== -1;
        var matched = !!st.matched[i];
        el.classList.toggle('is-open', open || matched);
        el.classList.toggle('is-matched', matched);
        el.setAttribute('aria-label', labelOf(i));
        el.setAttribute('aria-pressed', String(open || matched));
        el.disabled = matched;
      }

      function paintStats() {
        if (!box) return;
        var set = function (sel, text) { var el = box.querySelector(sel); if (el) el.textContent = text; };
        set('.mem-att', api.t('attempts', { n: st.attempts }));
        set('.mem-time', api.t('time', { t: clock(st.done ? st.elapsed : now()) }));
        set('.mem-found', api.t('found', { a: st.found, b: st.level }));
        var msg = box.querySelector('.mem-msg');
        if (msg) {
          msg.className = 'm-feedback mem-msg' + (st.msg ? ' m-' + st.msg.kind : '');
          msg.textContent = st.msg ? st.msg.text : ' ';
        }
      }

      /* ---------- ход игры ---------- */

      function flip(i) {
        if (st.lock || st.done || st.matched[i] || st.open.indexOf(i) !== -1) return;
        if (!st.t0) {
          st.t0 = Date.now();
          timerId = window.setInterval(paintStats, 500);
        }
        st.open.push(i);
        paintCard(i);
        api.sfx('flip');
        if (st.open.length < 2) { st.msg = null; paintStats(); return; }

        st.attempts++;
        var a = st.open[0];
        var b = st.open[1];
        if (st.deck[a].p === st.deck[b].p) {
          st.matched[a] = st.matched[b] = true;
          st.open = [];
          st.found++;
          st.msg = { kind: 'ok', text: api.t('pairFound') };
          paintCard(a);
          paintCard(b);
          api.sfx('pair');
          api.say(st.msg.text);
          if (st.found === st.level) finish();
        } else {
          st.lock = true;
          st.msg = { kind: 'no', text: api.t('miss') };
          [a, b].forEach(function (n) { var el = cardEl(n); if (el) el.classList.add('is-miss'); });
          api.sfx('no');
          api.say(st.msg.text);
          closeId = window.setTimeout(function () {
            var shut = st.open.slice();
            st.open = [];
            st.lock = false;
            shut.forEach(function (n) { var el = cardEl(n); if (el) el.classList.remove('is-miss'); paintCard(n); });
          }, MISS_MS);
        }
        paintStats();
      }

      function finish() {
        window.clearInterval(timerId);
        st.done = true;
        st.elapsed = now();
        var prev = best[st.level];
        st.isBest = !prev || st.attempts < prev.attempts || (st.attempts === prev.attempts && st.elapsed < prev.time);
        if (st.isBest) best[st.level] = { attempts: st.attempts, time: st.elapsed };
        window.setTimeout(function () { api.sfx('win'); }, 350);
        doneId = window.setTimeout(function () {
          st.showResult = true;
          api.say(api.t('doneSay', { a: st.attempts, t: clock(st.elapsed) }));
          api.refresh('result');
        }, 1300);
      }

      function setLevel(n) {
        if (n === level && !st.done && !st.t0) return;
        level = n;
        start(game());
        api.refresh('grid');
      }

      /* ---------- рисование ---------- */

      function levelButtons() {
        return '<div class="mem-levels" role="group" aria-label="' + api.esc(api.t('level')) + '"><span>' + api.esc(api.t('level')) + ':</span>' +
          levels().map(function (n) {
            return '<button type="button" class="g-mode" data-level="' + n + '" data-focus="lv' + n + '" aria-pressed="' + (level === n) + '">' +
              api.esc(api.t('levelPairs', { n: n })) + '</button>';
          }).join('') + '</div>';
      }

      function resultView() {
        var total = '★★★'.slice(0, stars()) + '☆☆☆'.slice(0, 3 - stars());
        var accuracy = Math.round(st.level / st.attempts * 100);
        var record = best[st.level];
        return '<section class="g-result mem-result" tabindex="-1" data-focus="result" aria-labelledby="g-result-title">' +
          '<h2 id="g-result-title">' + api.esc(api.t('doneTitle')) + '</h2>' +
          '<p class="mem-stars" role="img" aria-label="' + api.esc(api.t('starsLabel', { n: stars() })) + '">' + total + '</p>' +
          '<table class="g-table"><tbody>' +
          '<tr><th scope="row">' + api.esc(api.t('levelName')) + '</th><td>' + api.esc(api.t('levelPairs', { n: st.level })) + '</td></tr>' +
          '<tr><th scope="row">' + api.esc(api.t('attemptsName')) + '</th><td>' + st.attempts + '</td></tr>' +
          '<tr><th scope="row">' + api.esc(api.t('timeName')) + '</th><td>' + clock(st.elapsed) + '</td></tr>' +
          '<tr><th scope="row">' + api.esc(api.t('accuracy')) + '</th><td>' + accuracy + '%</td></tr>' +
          '</tbody></table>' +
          '<p class="g-level ' + (st.isBest ? 'g-level-high' : 'g-level-mid') + '">' +
          api.esc(st.isBest ? api.t('newBest') : api.t('bestWas', { a: record.attempts, t: clock(record.time) })) + '</p>' +
          '<p>' + api.esc(api.t('starsRule', { a: Math.ceil(st.level * 1.8), b: Math.ceil(st.level * 2.7) })) + '</p>' +
          '<div class="g-actions"><button type="button" class="btn btn-primary" data-act="restart">' + api.esc(api.t('again')) + '</button></div>' +
          levelButtons() + '</section>';
      }

      function gridView() {
        var cards = st.deck.map(function (card, i) {
          var open = st.open.indexOf(i) !== -1;
          var matched = !!st.matched[i];
          return '<li><button type="button" class="mem-card' + (open || matched ? ' is-open' : '') + (matched ? ' is-matched' : '') +
            '" data-i="' + i + '" data-focus="c' + i + '" aria-pressed="' + (open || matched) + '" aria-label="' + api.esc(labelOf(i)) + '"' +
            (matched ? ' disabled' : '') + '><span class="mem-inner">' +
            '<span class="mem-face mem-front" aria-hidden="true"><i>IZ</i></span>' +
            '<span class="mem-face mem-back">' + faceHtml(card) + '</span></span></button></li>';
        }).join('');
        return '<div class="mem-top">' + levelButtons() +
          '<p class="m-stat"><span class="mem-found"></span> · <span class="mem-att"></span> · <span class="mem-time"></span></p></div>' +
          '<p class="m-feedback mem-msg">&nbsp;</p>' +
          '<ul class="mem-grid" data-n="' + st.deck.length + '" data-focus="grid" tabindex="-1">' + cards + '</ul>';
      }

      function render(target) {
        box = target;
        target.innerHTML = st.showResult ? resultView() : gridView();
        if (!st.showResult) paintStats();
      }

      function attach(target) {
        box = target;
        target.addEventListener('click', function (event) {
          var b = event.target.closest('button');
          if (!b || !target.contains(b)) return;
          if (b.dataset.i !== undefined) flip(Number(b.dataset.i));
          else if (b.dataset.level) setLevel(Number(b.dataset.level));
        });
      }

      return {
        start: start, sig: sig, render: render, attach: attach,
        rebind: function () { st.msg = null; },
        rules: function () { return api.t('rules'); },
        state: function () { return st; }
      };
    }
  };
})();
