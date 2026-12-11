/*
 * Механика «Колесо знаний»: колесо случайно выбирает сектор, из сектора — ещё не заданный вопрос.
 * Содержание — в game.json:
 *   rules: { timer: 30, timers: [0, 15, 30, 60, 90], points: 10 }
 *          timer — время на вопрос по умолчанию (0 — без таймера); timers — варианты выбора;
 *          points — баллы за вопрос по умолчанию.
 *   sectors: [{ title, short, questions: [{ text, options: [..], answer: <номер с 0>, explanation, points }] }]
 * Режимы:
 *   «играю сам»   — ученик сам выбирает вариант; время вышло — ответ не засчитан;
 *   «демонстрация» и «команды» — варианты обсуждают вслух; учитель нажимает «Показать ответ»
 *                   и отмечает, верно ли ответил класс или команда (2–4 команды ходят по очереди).
 * Вопросы не повторяются; сектор без вопросов гаснет. Состояние хранится номерами и не зависит от языка.
 */
(function () {
  'use strict';

  var COLORS = ['#0b5ed7', '#0f766e', '#b45309', '#be123c', '#6d28d9', '#15803d', '#c2410c', '#0369a1'];
  var LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
  var SPIN_SECONDS = 4.2;

  function polar(r, deg) {
    var rad = (deg - 90) * Math.PI / 180;
    return [(200 + r * Math.cos(rad)).toFixed(2), (200 + r * Math.sin(rad)).toFixed(2)];
  }

  IZ.mechanics = IZ.mechanics || {};
  IZ.mechanics.wheel = {
    modes: ['student', 'demo', 'teams'],
    sound: true,

    create: function (api) {
      var st = null;
      var box = null;
      var timerId = 0;
      var landId = 0;
      var timerSetting = null; // секунд на вопрос; хранится между партиями, пока открыта страница

      function game() { return api.game(); }
      function rules() { return game().rules || {}; }
      function defaultPoints() { return rules().points || 10; }
      function pointsOf(q) { return q.points || defaultPoints(); }
      function timers() { return rules().timers || [0, 15, 30, 60, 90]; }
      function colorOf(i) { return COLORS[i % COLORS.length]; }

      function stop() {
        window.clearInterval(timerId);
        window.clearTimeout(landId);
        timerId = 0;
        landId = 0;
      }

      function sig(g) {
        return g.sectors.map(function (s) {
          return s.questions.map(function (q) { return q.options.length; }).join(',');
        }).join('|');
      }

      function maxScore() {
        var sum = 0;
        game().sectors.forEach(function (s) { s.questions.forEach(function (q) { sum += pointsOf(q); }); });
        return sum;
      }

      function totalQuestions() {
        return game().sectors.reduce(function (n, s) { return n + s.questions.length; }, 0);
      }

      function newTeams(count) {
        var list = [];
        for (var i = 0; i < count; i++) list.push({ name: '', score: 0 });
        return list;
      }

      function start(g, mode) {
        stop();
        if (timerSetting === null) timerSetting = typeof (g.rules || {}).timer === 'number' ? g.rules.timer : 30;
        st = {
          mode: mode, phase: mode === 'teams' ? 'setup' : 'wheel', turn: 0, rot: 0, spinTo: null,
          teams: newTeams(mode === 'teams' ? 3 : 1),
          queues: g.sectors.map(function (s) {
            return api.shuffle(s.questions.map(function (_, i) { return i; }));
          }),
          usedCount: 0, cur: null, missed: []
        };
        updateScore();
      }

      function teamName(i) {
        var team = st.teams[i];
        if (team.name.trim()) return team.name.trim();
        if (st.mode === 'teams') return api.t('team', { n: i + 1 });
        return st.mode === 'demo' ? api.t('classTeam') : api.t('you');
      }

      function updateScore() {
        if (st.mode === 'teams') api.setScore(null);
        else api.setScore(st.teams[0].score, maxScore());
      }

      function available() {
        var list = [];
        st.queues.forEach(function (q, i) { if (q.length) list.push(i); });
        return list;
      }

      function reduced() {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      }

      /* ---------- действия ---------- */

      function spin() {
        if (st.phase !== 'wheel') return;
        var open = available();
        if (!open.length) return;
        var pick = open[Math.floor(Math.random() * open.length)];
        var n = game().sectors.length;
        var width = 360 / n;
        var under = (pick + 0.5) * width + (Math.random() - 0.5) * width * 0.7; // точка диска под стрелкой
        var need = (((-under - st.rot) % 360) + 360) % 360;
        var seconds = reduced() ? 0.5 : SPIN_SECONDS;
        st.rot = st.rot + 360 * (4 + Math.floor(Math.random() * 3)) + need;
        st.phase = 'spinning';
        st.spinTo = pick;

        var disc = box.querySelector('.w-disc');
        var button = box.querySelector('[data-act="spin"]');
        if (button) { button.disabled = true; button.textContent = api.t('spinning'); }
        box.querySelectorAll('[data-timer]').forEach(function (b) { b.disabled = true; });
        if (disc) {
          disc.style.transition = 'transform ' + seconds + 's cubic-bezier(.12,.6,.1,1)';
          void disc.getBoundingClientRect();
          disc.style.transform = 'rotate(' + st.rot + 'deg)';
        }
        api.sfx('spin', seconds);
        api.say(api.t('spinning'));
        landId = window.setTimeout(land, seconds * 1000 + 150);
      }

      function land() {
        if (!st || st.phase !== 'spinning') return;
        var s = st.spinTo;
        var q = st.queues[s].shift();
        var data = game().sectors[s].questions[q];
        st.cur = {
          s: s, q: q, order: api.shuffle(data.options.map(function (_, i) { return i; })),
          picked: null, revealed: false, answered: false, ok: false, up: false,
          total: timerSetting, left: timerSetting
        };
        st.phase = 'question';
        st.spinTo = null;
        api.sfx('flip');
        api.say(api.t('sector', { title: api.plain(game().sectors[s].title) }));
        api.refresh('q');
        if (timerSetting > 0) timerId = window.setInterval(tick, 1000);
      }

      function tick() {
        var cur = st && st.cur;
        if (!cur || cur.answered || cur.revealed) { window.clearInterval(timerId); return; }
        cur.left--;
        paintTimer();
        if (cur.left > 0 && cur.left <= 5) api.sfx('tick');
        if (cur.left <= 0) timeUp();
      }

      function paintTimer() {
        var cur = st.cur;
        var num = box && box.querySelector('.w-time-num');
        var bar = box && box.querySelector('.w-bar i');
        if (num) num.textContent = cur.left;
        if (bar) bar.style.width = Math.max(0, cur.left / cur.total * 100) + '%';
        var wrap = box && box.querySelector('.w-timer');
        if (wrap) wrap.classList.toggle('is-low', cur.left <= 5);
      }

      function timeUp() {
        window.clearInterval(timerId);
        var cur = st.cur;
        cur.left = 0;
        cur.up = true;
        api.sfx('time');
        api.say(api.t('timeUp'));
        if (st.mode === 'student') settle(false, null);
        else api.refresh();
      }

      // Итог вопроса: ok — засчитан ли ответ; picked — выбранный вариант (для режима «сам»).
      function settle(ok, picked) {
        var cur = st.cur;
        if (cur.answered) return;
        window.clearInterval(timerId);
        var data = game().sectors[cur.s].questions[cur.q];
        cur.answered = true;
        cur.revealed = true;
        cur.ok = ok;
        cur.picked = picked;
        if (ok) st.teams[st.turn].score += pointsOf(data);
        else st.missed.push({ s: cur.s, q: cur.q });
        st.usedCount++;
        updateScore();
        api.sfx(ok ? 'ok' : 'no');
        api.say(resultText());
        api.refresh('cont');
      }

      function reveal() {
        var cur = st.cur;
        if (!cur || cur.revealed) return;
        window.clearInterval(timerId);
        cur.revealed = true;
        api.sfx('flip');
        api.say(api.t('correctAns', { ans: api.plain(game().sectors[cur.s].questions[cur.q].options[game().sectors[cur.s].questions[cur.q].answer]) }));
        api.refresh('judge');
      }

      function resultText() {
        var cur = st.cur;
        var data = game().sectors[cur.s].questions[cur.q];
        if (cur.ok) return api.t('correct', { name: teamName(st.turn), p: pointsOf(data) });
        return api.t(cur.up && st.mode === 'student' ? 'wrongTime' : 'wrong', { ans: api.plain(data.options[data.answer]) });
      }

      function proceed() {
        stop();
        st.cur = null;
        if (st.usedCount >= totalQuestions()) {
          st.phase = 'final';
          api.sfx('win');
          api.refresh('result');
          return;
        }
        st.phase = 'wheel';
        st.turn = (st.turn + 1) % st.teams.length;
        if (st.teams.length > 1) api.say(api.t('turn', { name: teamName(st.turn) }));
        api.refresh('spin');
      }

      function setCount(n) {
        var old = st.teams;
        st.teams = newTeams(n).map(function (t, i) { return old[i] || t; });
        api.refresh();
      }

      function begin() {
        st.phase = 'wheel';
        st.turn = 0;
        api.say(api.t('turn', { name: teamName(0) }));
        api.refresh('spin');
      }

      /* ---------- рисование ---------- */

      function wheelSvg() {
        var sectors = game().sectors;
        var n = sectors.length;
        var width = 360 / n;
        var parts = sectors.map(function (s, i) {
          var a0 = i * width;
          var a1 = (i + 1) * width;
          var p0 = polar(190, a0);
          var p1 = polar(190, a1);
          var dead = !st.queues[i].length;
          var label = s.short || s.title;
          var mid = (a0 + a1) / 2;
          return '<g class="w-sector' + (dead ? ' is-dead' : '') + '">' +
            '<path d="M200 200 L' + p0[0] + ' ' + p0[1] + ' A190 190 0 0 1 ' + p1[0] + ' ' + p1[1] + ' Z" fill="' + (dead ? '#cbd5e1' : colorOf(i)) +
            '" stroke="#fff" stroke-width="3"/>' +
            '<g transform="translate(200 200) rotate(' + (mid - 90).toFixed(2) + ')">' +
            '<text class="w-label" x="62" y="6" fill="' + (dead ? '#64748b' : '#fff') + '">' + api.esc(api.plain(label)) + '</text>' +
            '<text class="w-num" x="168" y="7" text-anchor="middle" fill="' + (dead ? '#64748b' : '#fff') + '">' + (i + 1) + '</text></g></g>';
        }).join('');
        return '<svg class="w-disc" viewBox="0 0 400 400" role="img" aria-label="' + api.esc(api.t('wheelLabel')) +
          '" style="transform:rotate(' + st.rot + 'deg)">' + parts +
          '<circle cx="200" cy="200" r="34" fill="#fff" stroke="#0b2a5b" stroke-width="6"/>' +
          '<text x="200" y="207" text-anchor="middle" font-size="20" font-weight="800" fill="#0b2a5b">IZ</text></svg>';
      }

      function teamsBar() {
        if (st.teams.length < 2 && st.mode !== 'teams') return '';
        return '<ul class="j-teams">' + st.teams.map(function (team, i) {
          var active = st.phase !== 'final' && i === st.turn;
          return '<li class="j-team t' + i + (active ? ' is-active' : '') + '"' + (active ? ' aria-current="true"' : '') + '>' +
            '<span class="j-name">' + api.esc(teamName(i)) + '</span><span class="j-pts">' + team.score + '</span></li>';
        }).join('') + '</ul>';
      }

      function setupView() {
        return '<section class="j-setup"><h2 tabindex="-1" data-focus="setup">' + api.esc(api.t('setupTitle')) + '</h2>' +
          '<p>' + api.esc(api.t('teamsCount')) + '</p>' +
          '<div class="j-counts" role="group" aria-label="' + api.esc(api.t('teamsCount')) + '">' + [2, 3, 4].map(function (n) {
            return '<button type="button" class="g-mode" data-count="' + n + '" data-focus="n' + n + '" aria-pressed="' + (st.teams.length === n) + '">' + n + '</button>';
          }).join('') + '</div>' +
          '<div class="j-names">' + st.teams.map(function (team, i) {
            return '<label class="j-field t' + i + '"><span>' + api.esc(api.t('teamName', { n: i + 1 })) + '</span>' +
              '<input type="text" maxlength="24" autocomplete="off" data-team="' + i + '" value="' + api.esc(team.name) +
              '" placeholder="' + api.esc(api.t('team', { n: i + 1 })) + '"></label>';
          }).join('') + '</div>' +
          '<button type="button" class="btn btn-primary" data-act="begin" data-focus="begin">' + api.esc(api.t('start')) + '</button></section>';
      }

      function wheelView() {
        var spinning = st.phase === 'spinning';
        var turn = st.teams.length > 1 ? api.esc(api.t('turn', { name: teamName(st.turn) })) + ' — ' : '';
        var settings = '<div class="w-settings"><span id="w-timer-label">' + api.esc(api.t('timer')) + ':</span>' +
          '<div class="w-timers" role="group" aria-labelledby="w-timer-label">' + timers().map(function (sec) {
            return '<button type="button" class="g-mode" data-timer="' + sec + '" aria-pressed="' + (timerSetting === sec) + '"' +
              (spinning ? ' disabled' : '') + '>' + api.esc(sec ? api.t('timerSec', { n: sec }) : api.t('timerOff')) + '</button>';
          }).join('') + '</div></div>';
        var legend = '<ol class="w-legend">' + game().sectors.map(function (s, i) {
          var left = st.queues[i].length;
          return '<li class="' + (left ? '' : 'is-dead') + '" style="--sc:' + colorOf(i) + '"><b>' + (i + 1) + '</b><span>' + api.rich(s.title) +
            '</span><em>' + (left ? api.esc(api.t('left', { n: left })) : api.esc(api.t('none'))) + '</em></li>';
        }).join('') + '</ol>';
        return '<p class="j-prompt" tabindex="-1" data-focus="wheel">' + turn + api.esc(api.t('spinHint')) + ' · ' +
          api.esc(api.t('remaining', { n: totalQuestions() - st.usedCount })) + '</p>' +
          '<div class="w-layout"><div class="w-main"><div class="w-wheelbox"><div class="w-pointer" aria-hidden="true"></div>' + wheelSvg() + '</div>' +
          '<button type="button" class="btn btn-primary w-spin" data-act="spin" data-focus="spin"' + (spinning ? ' disabled' : '') + '>' +
          api.esc(api.t(spinning ? 'spinning' : 'spin')) + '</button></div>' +
          '<div class="w-side">' + settings + legend + '</div></div>';
      }

      function timerView(cur) {
        if (!cur.total) return '';
        var pct = Math.max(0, cur.left / cur.total * 100);
        return '<div class="w-timer' + (cur.left <= 5 ? ' is-low' : '') + '" role="timer"><span class="w-clock" aria-hidden="true">⏱</span>' +
          '<span class="w-time-num">' + cur.left + '</span><span class="w-sec">' + api.esc(api.t('sec')) + '</span>' +
          '<div class="w-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></div></div>';
      }

      function questionView() {
        var cur = st.cur;
        var sector = game().sectors[cur.s];
        var data = sector.questions[cur.q];
        var interactive = st.mode === 'student' && !cur.answered;
        var opts = cur.order.map(function (orig, k) {
          var state = '';
          if (cur.revealed) state = orig === data.answer ? ' is-right' : (orig === cur.picked ? ' is-wrong' : '');
          var inner = '<b>' + LETTERS[k] + '</b><span>' + api.rich(data.options[orig]) + '</span>';
          return '<li>' + (st.mode === 'student'
            ? '<button type="button" class="jopt' + state + '" data-opt="' + orig + '" data-focus="o' + k + '"' + (interactive ? '' : ' disabled') + '>' + inner + '</button>'
            : '<div class="jopt is-static' + state + '">' + inner + '</div>') + '</li>';
        }).join('');

        var controls = '';
        if (st.mode !== 'student' && !cur.revealed) {
          controls = '<div class="w-controls"><button type="button" class="btn btn-primary" data-act="reveal" data-focus="reveal">' +
            api.esc(api.t('reveal')) + '</button></div>';
        } else if (st.mode !== 'student' && !cur.answered) {
          controls = '<div class="w-controls w-judge" data-focus="judge" tabindex="-1">' +
            '<button type="button" class="btn btn-primary" data-act="judge-ok" data-focus="judge-ok">' + api.esc(api.t('judgeOk', { name: st.teams.length > 1 ? teamName(st.turn) : '', p: pointsOf(data) })) + '</button>' +
            '<button type="button" class="btn" data-act="judge-no">' + api.esc(api.t('judgeNo')) + '</button></div>';
        }

        var after = '';
        if (cur.revealed) {
          after += '<p class="j-expl"><b>' + api.esc(api.t('correctLabel')) + '</b> ' + api.rich(data.options[data.answer]) + '. ' +
            (data.explanation ? api.rich(data.explanation) : '') + '</p>';
        }
        if (cur.answered) {
          after = '<div class="j-after"><p class="m-feedback ' + (cur.ok ? 'm-ok' : 'm-no') + '">' + api.rich(resultText()) + '</p>' + after +
            '<button type="button" class="btn btn-primary" data-act="cont" data-focus="cont">' + api.esc(api.t('cont')) + '</button></div>';
        }
        var up = cur.up && !cur.answered ? '<p class="m-feedback m-no w-up">' + api.esc(api.t('timeUp')) + '</p>' : '';

        return '<section class="j-q w-q"><p class="j-meta w-meta" style="--sc:' + colorOf(cur.s) + '"><b>' + (cur.s + 1) + '</b> ' + api.rich(sector.title) +
          ' · ' + api.esc(api.t('question', { p: pointsOf(data) })) + '</p>' + timerView(cur) +
          '<h2 class="j-text" tabindex="-1" data-focus="q">' + api.rich(data.text) + '</h2>' +
          (st.mode === 'student' && !cur.answered ? '<p class="j-choose">' + api.esc(api.t('choose')) + '</p>' : '') +
          (st.mode !== 'student' && !cur.revealed ? '<p class="j-choose">' + api.esc(api.t('discuss')) + '</p>' : '') +
          '<ol class="j-opts">' + opts + '</ol>' + up + controls + after + '</section>';
      }

      function finalView() {
        if (st.mode !== 'teams') {
          var g = game();
          var review = st.missed.length
            ? '<ul class="g-review">' + st.missed.map(function (m) {
              var qd = g.sectors[m.s].questions[m.q];
              return '<li><b>' + api.rich(qd.text) + '</b> ' + api.rich(qd.options[qd.answer]) +
                (qd.explanation ? '. ' + api.rich(qd.explanation) : '') + '</li>';
            }).join('') + '</ul>'
            : '<p>' + api.esc(api.t('noMistakes')) + '</p>';
          return api.resultHtml(st.teams[0].score, maxScore(), '<h3>' + api.esc(api.t('review')) + '</h3>' + review);
        }
        var ranked = st.teams.map(function (team, i) { return { i: i, score: team.score }; })
          .sort(function (a, b) { return b.score - a.score || a.i - b.i; });
        var best = ranked[0].score;
        var winners = ranked.filter(function (r) { return r.score === best; }).map(function (r) { return teamName(r.i); });
        var place = 0;
        var prev = null;
        var list = ranked.map(function (r, k) {
          if (r.score !== prev) { place = k + 1; prev = r.score; }
          return '<li class="j-team t' + r.i + (r.score === best ? ' is-active' : '') + '"><span class="j-place">' +
            api.esc(api.t('place', { n: place })) + '</span><span class="j-name">' + api.esc(teamName(r.i)) +
            '</span><span class="j-pts">' + r.score + '</span></li>';
        }).join('');
        return '<section class="g-result" tabindex="-1" data-focus="result"><h2>' + api.esc(api.t('final')) + '</h2>' +
          '<p class="g-level g-level-high">' + api.esc(winners.length === 1 ? api.t('winner', { name: winners[0] }) : api.t('winners', { names: winners.join(', ') })) + '</p>' +
          '<ol class="j-teams j-final">' + list + '</ol>' +
          '<div class="g-actions"><button type="button" class="btn btn-primary" data-act="restart">' + api.esc(api.t('again')) + '</button></div></section>';
      }

      function render(target) {
        box = target;
        var body = st.phase === 'setup' ? setupView()
          : (st.phase === 'wheel' || st.phase === 'spinning') ? teamsBar() + wheelView()
          : st.phase === 'question' ? teamsBar() + questionView()
          : finalView();
        target.innerHTML = body;
      }

      function attach(target) {
        box = target;
        target.addEventListener('click', function (event) {
          var b = event.target.closest('button');
          if (!b || !target.contains(b)) return;
          var d = b.dataset;
          if (d.count) setCount(Number(d.count));
          else if (d.timer !== undefined) { timerSetting = Number(d.timer); api.refresh(); }
          else if (d.act === 'begin') begin();
          else if (d.act === 'spin') spin();
          else if (d.act === 'reveal') reveal();
          else if (d.act === 'judge-ok') settle(true, null);
          else if (d.act === 'judge-no') settle(false, null);
          else if (d.act === 'cont') proceed();
          else if (d.opt !== undefined) {
            var q = game().sectors[st.cur.s].questions[st.cur.q];
            settle(Number(d.opt) === q.answer, Number(d.opt));
          }
        });
        target.addEventListener('input', function (event) {
          var el = event.target;
          if (el.dataset && el.dataset.team !== undefined) st.teams[Number(el.dataset.team)].name = el.value;
        });
      }

      return {
        start: start, sig: sig, rebind: function () {}, render: render, attach: attach,
        rules: function () { return api.t('rules', { p: defaultPoints() }); },
        state: function () { return st; }
      };
    }
  };
})();
