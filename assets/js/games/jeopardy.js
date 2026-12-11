/*
 * Механика «Своя игра»: викторина с категориями и баллами за вопросы.
 * Содержание — в game.json:
 *   rules: { penalty: false }                    — за неверный ответ вычитать очки (по умолчанию нет)
 *   categories: [{ title, questions: [{ points, text, options: [..], answer: <номер с 0>, explanation }] }]
 * Режимы: «играю сам» (один игрок), «демонстрация» (общий счёт класса у доски),
 * «команды» (2–4 команды ходят по очереди; варианты нажимает ведущий).
 * Порядок вариантов перемешивается при каждом открытии вопроса; вопросы остаются на своих плитках.
 */
(function () {
  'use strict';

  IZ.mechanics = IZ.mechanics || {};
  IZ.mechanics.jeopardy = {
    modes: ['student', 'demo', 'teams'],

    create: function (api) {
      var st = null;
      var LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

      function game() { return api.game(); }
      function penalty() { return !!(game().rules && game().rules.penalty); }

      function sig(g) {
        return g.categories.map(function (c) {
          return c.questions.map(function (q) { return q.points + ':' + q.options.length; }).join(',');
        }).join('|');
      }

      function maxScore() {
        var sum = 0;
        game().categories.forEach(function (c) { c.questions.forEach(function (q) { sum += q.points; }); });
        return sum;
      }

      function totalQuestions() {
        return game().categories.reduce(function (n, c) { return n + c.questions.length; }, 0);
      }

      function newTeams(count) {
        var list = [];
        for (var i = 0; i < count; i++) list.push({ name: '', score: 0 });
        return list;
      }

      function start(g, mode) {
        st = {
          mode: mode, phase: mode === 'teams' ? 'setup' : 'board', turn: 0,
          teams: newTeams(mode === 'teams' ? 3 : 1),
          used: {}, usedCount: 0, cur: null, missed: []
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

      /* ---------- действия ---------- */

      function setCount(n) {
        var old = st.teams;
        st.teams = newTeams(n).map(function (t, i) { return old[i] || t; });
        api.refresh();
      }

      function begin() {
        st.phase = 'board';
        st.turn = 0;
        api.say(api.t('turn', { name: teamName(0) }));
        api.refresh('board');
      }

      function openTile(c, q) {
        var key = c + '-' + q;
        if (st.used[key]) return;
        var data = game().categories[c].questions[q];
        st.cur = {
          c: c, q: q, answered: false, picked: null,
          order: api.shuffle(data.options.map(function (_, i) { return i; }))
        };
        st.phase = 'question';
        api.refresh('q');
      }

      function answer(optionIndex) {
        var cur = st.cur;
        if (!cur || cur.answered) return;
        var data = game().categories[cur.c].questions[cur.q];
        cur.answered = true;
        cur.picked = optionIndex;
        cur.ok = optionIndex === data.answer;
        var team = st.teams[st.turn];
        if (cur.ok) team.score += data.points;
        else {
          if (penalty()) team.score -= data.points;
          st.missed.push({ c: cur.c, q: cur.q });
        }
        st.used[cur.c + '-' + cur.q] = true;
        st.usedCount++;
        updateScore();
        api.say(resultText());
        api.refresh('cont');
      }

      function resultText() {
        var cur = st.cur;
        var data = game().categories[cur.c].questions[cur.q];
        return cur.ok
          ? api.t('correct', { name: teamName(st.turn), p: data.points })
          : api.t(penalty() ? 'wrongPen' : 'wrong', { p: data.points, ans: api.plain(data.options[data.answer]) });
      }

      function proceed() {
        st.cur = null;
        if (st.usedCount >= totalQuestions()) {
          st.phase = 'final';
          api.refresh('result');
          return;
        }
        st.phase = 'board';
        st.turn = (st.turn + 1) % st.teams.length;
        api.say(api.t('turn', { name: teamName(st.turn) }));
        api.refresh('board');
      }

      /* ---------- рисование ---------- */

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

      function boardView() {
        var cats = game().categories;
        var rows = 0;
        cats.forEach(function (c) { rows = Math.max(rows, c.questions.length); });
        var cells = cats.map(function (c) { return '<div class="j-cat">' + api.rich(c.title) + '</div>'; }).join('');
        for (var q = 0; q < rows; q++) {
          cats.forEach(function (c, ci) {
            var data = c.questions[q];
            if (!data) { cells += '<div class="j-gap"></div>'; return; }
            var used = !!st.used[ci + '-' + q];
            cells += '<button type="button" class="j-tile' + (used ? ' is-used' : '') + '" data-c="' + ci + '" data-q="' + q + '"' +
              (used ? ' disabled' : '') + ' aria-label="' + api.esc(api.plain(api.t('tile', { cat: c.title, p: data.points })) + (used ? ', ' + api.t('used') : '')) +
              '" data-focus="tile' + ci + '-' + q + '">' + (used ? '' : data.points) + '</button>';
          });
        }
        var turn = st.teams.length > 1 || st.mode === 'teams'
          ? api.esc(api.t('turn', { name: teamName(st.turn) })) + ' — ' : '';
        return '<p class="j-prompt" tabindex="-1" data-focus="board">' + turn + api.esc(api.t('pick')) + ' · ' +
          api.esc(api.t('remaining', { n: totalQuestions() - st.usedCount })) + '</p>' +
          '<div class="j-board" role="group" aria-label="' + api.esc(api.t('board')) + '" style="--cols:' + cats.length + '">' + cells + '</div>';
      }

      function questionView() {
        var cur = st.cur;
        var cat = game().categories[cur.c];
        var data = cat.questions[cur.q];
        var opts = cur.order.map(function (orig, k) {
          var state = '';
          if (cur.answered) state = orig === data.answer ? ' is-right' : orig === cur.picked ? ' is-wrong' : '';
          return '<li><button type="button" class="jopt' + state + '" data-opt="' + orig + '" data-focus="o' + k + '"' + (cur.answered ? ' disabled' : '') + '>' +
            '<b>' + LETTERS[k] + '</b><span>' + api.rich(data.options[orig]) + '</span></button></li>';
        }).join('');

        var after = '';
        if (cur.answered) {
          after = '<div class="j-after"><p class="m-feedback ' + (cur.ok ? 'm-ok' : 'm-no') + '">' +
            api.rich(resultText()) + '</p>' +
            (data.explanation ? '<p class="j-expl">' + api.rich(data.explanation) + '</p>' : '') +
            '<button type="button" class="btn btn-primary" data-act="cont" data-focus="cont">' + api.esc(api.t('cont')) + '</button></div>';
        }
        return '<section class="j-q"><p class="j-meta">' + api.rich(cat.title) + ' · ' + api.esc(api.t('question', { p: data.points })) + '</p>' +
          '<h2 class="j-text" tabindex="-1" data-focus="q">' + api.rich(data.text) + '</h2>' +
          (cur.answered ? '' : '<p class="j-choose">' + (st.teams.length > 1 ? api.esc(api.t('turn', { name: teamName(st.turn) })) + ' · ' : '') + api.esc(api.t('choose')) + '</p>') +
          '<ol class="j-opts">' + opts + '</ol>' + after + '</section>';
      }

      function finalView() {
        if (st.mode !== 'teams') {
          var g = game();
          var review = st.missed.length
            ? '<ul class="g-review">' + st.missed.map(function (m) {
              var qd = g.categories[m.c].questions[m.q];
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

      function render(box) {
        var body = st.phase === 'setup' ? setupView()
          : st.phase === 'board' ? teamsBar() + boardView()
          : st.phase === 'question' ? teamsBar() + questionView()
          : finalView();
        box.innerHTML = body;
      }

      function attach(box) {
        box.addEventListener('click', function (event) {
          var b = event.target.closest('button');
          if (!b || !box.contains(b)) return;
          var d = b.dataset;
          if (d.count) setCount(Number(d.count));
          else if (d.act === 'begin') begin();
          else if (d.act === 'cont') proceed();
          else if (d.c !== undefined) openTile(Number(d.c), Number(d.q));
          else if (d.opt !== undefined) answer(Number(d.opt));
        });
        box.addEventListener('input', function (event) {
          var el = event.target;
          if (el.dataset && el.dataset.team !== undefined) st.teams[Number(el.dataset.team)].name = el.value;
        });
      }

      return {
        start: start, sig: sig, rebind: function () {}, render: render, attach: attach,
        rules: function () { return api.t(penalty() ? 'rulesPenalty' : 'rules'); },
        state: function () { return st; }
      };
    }
  };
})();
