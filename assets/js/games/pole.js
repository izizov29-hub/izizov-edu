/*
 * Механика «Поле чудес» («Ғажайып алаңы»): барабан, табло со скрытыми буквами, экранная клавиатура.
 * Содержание — в game.json (код игры не меняется при новой теме или новом предмете):
 *   words: [{ answer: 'ПЛОТНОСТЬ', clue: 'Вопрос или определение…', note: 'Короткое пояснение после раунда' }]
 *          не меньше 15 слов; только буквы алфавита языка игры (Ё не используется: Ё и Е — одна буква);
 *          для финала и суперигры подходят длинные слова (от 7 букв, не меньше 6 разных).
 *   rules (необязательно): { lives: 3, prize: 500, finalBonus: 500, finalLetters: 3, finalFree: 4,
 *          superLetters: 4, superPrizes: [500, 1000, 2000], drum: [100, 300, 'skip', 'bankrupt', 'prize', …] }
 * Ход игры: три раунда (по одному слову), финал, суперигра.
 *   Барабан: число — стоимость буквы, 'prize' — приз, 'bankrupt' — банкрот, 'skip' — пропуск хода.
 *   Верная буква: открываются все такие буквы, баллы = стоимость × число букв, игрок крутит снова.
 *   Неверная буква, банкрот, пропуск, неверное слово: ход переходит дальше.
 *   Слово целиком (после вращения): стоимость × число закрытых букв; ошибка — потеря хода.
 *   «Играю сам»: у игрока rules.lives жизней в раунде. «Команды»: 2–3 команды. «Демонстрация»: то же и панель учителя.
 * Раскладки русской и казахской версий разные, поэтому при смене языка игра начинается заново.
 */
(function () {
  'use strict';

  var ALPHA = {
    ru: 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ',
    kz: 'АӘБВГҒДЕЖЗИЙКҚЛМНҢОӨПРСТУҰҮФХҺЦЧШЩЪЫІЬЭЮЯ'
  };
  var FREQ = { ru: 'ОЕАИНТСРВЛКМДПУ', kz: 'АЕНІЛРТЫДМҚСБКУ' };
  var DRUM = [100, 300, 'skip', 200, 500, 'bankrupt', 400, 1000, 'prize', 600, 200, 'skip', 800, 300, 'bankrupt', 'prize'];
  var COLORS = ['#0b5ed7', '#0f766e', '#c2410c', '#6d28d9', '#15803d', '#0369a1'];
  var SPIN_SECONDS = 4.6;
  var ROUNDS = 3;
  var LETTER_PHASES = ['letter', 'finalLetters', 'superLetters'];
  var WORD_PHASES = ['word', 'finalWord', 'superWord'];

  function polar(r, deg) {
    var rad = (deg - 90) * Math.PI / 180;
    return [(200 + r * Math.cos(rad)).toFixed(2), (200 + r * Math.sin(rad)).toFixed(2)];
  }

  function norm(text) { return String(text).toUpperCase().replace(/Ё/g, 'Е'); }

  function num(value, fallback) { return typeof value === 'number' && value >= 0 ? value : fallback; }

  IZ.mechanics = IZ.mechanics || {};
  IZ.mechanics.pole = {
    modes: ['student', 'teams', 'demo'],
    sound: true,

    create: function (api) {
      var st = null;
      var box = null;
      var landId = 0;
      var names = [];       // названия команд помнятся до закрытия страницы
      var teamCount = 2;

      function game() { return api.game(); }
      function rules() { return game().rules || {}; }
      function livesMax() { return rules().lives || 3; }
      function prizePts() { return num(rules().prize, 500); }
      function finalBonus() { return num(rules().finalBonus, 500); }
      function finalPicks() { return rules().finalLetters || 3; }
      function finalFree() { return num(rules().finalFree, 4); }
      function superPicks() { return rules().superLetters || 4; }
      function superPrizes() { var p = rules().superPrizes; return Array.isArray(p) && p.length === 3 ? p : [500, 1000, 2000]; }
      function drum() { var d = rules().drum; return Array.isArray(d) && d.length >= 8 && d.length <= 24 ? d : DRUM; }
      function alpha() { return ALPHA[api.lang()] || ALPHA.ru; }
      function letters() { return Array.from(norm(game().words[st.wi].answer)); }
      function clueOf() { return game().words[st.wi]; }

      function stop() { window.clearTimeout(landId); landId = 0; }

      function sig(g) { return 'pole:' + g.lang + ':' + g.words.length; }

      function isLong(answer) {
        var l = Array.from(norm(answer));
        var distinct = {};
        l.forEach(function (ch) { distinct[ch] = true; });
        return l.length >= 7 && Object.keys(distinct).length >= 6;
      }

      function chooseWords(g) {
        var idx = g.words.map(function (_, i) { return i; });
        var longs = api.shuffle(idx.filter(function (i) { return isLong(g.words[i].answer); }));
        var rest = api.shuffle(idx);
        var fin = longs.length ? longs[0] : rest[0];
        var sup = longs.length > 1 ? longs[1] : rest.filter(function (i) { return i !== fin; })[0];
        var rounds = rest.filter(function (i) { return i !== fin && i !== sup; }).slice(0, ROUNDS);
        return { rounds: rounds, fin: fin, sup: sup };
      }

      function newTeams(n) {
        var list = [];
        for (var i = 0; i < n; i++) list.push({ name: names[i] || '', total: 0, round: 0 });
        return list;
      }

      function start(g, mode) {
        stop();
        var n = mode === 'student' ? 1 : teamCount;
        st = {
          mode: mode, phase: 'setup', round: 0, turn: 0, rot: 0, spinTo: null, teams: newTeams(n), hist: [],
          wi: 0, used: {}, opened: {}, fresh: [], lives: 0, msg: '', kind: '', entry: [], sector: null, picks: 0,
          how: '', words: chooseWords(g), tie: [], finalist: 0, finalOk: false, superOk: false,
          boxes: [], box: null, back: 'letter'
        };
        st.teams.forEach(function () { st.hist.push({ r: [0, 0, 0], f: 0, s: 0 }); });
        api.setScore(null);
        if (mode === 'student') startRound();
      }

      function teamName(i) {
        var team = st.teams[i];
        if (team.name.trim()) return team.name.trim();
        if (st.mode === 'student') return api.t('you');
        return api.t('team', { n: i + 1 });
      }

      function setMsg(text, kind) {
        st.msg = text;
        st.kind = kind || '';
        api.say(text);
      }

      function reduced() {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      }

      function hiddenCount() {
        return letters().filter(function (ch) { return !st.opened[ch]; }).length;
      }

      function openAll() { letters().forEach(function (ch) { st.opened[ch] = true; }); }

      function sectorValue() {
        var kind = st.sector ? st.sector.kind : 0;
        return kind === 'prize' ? prizePts() : (typeof kind === 'number' ? kind : 0);
      }

      /* ---------- этапы игры ---------- */

      function startRound() {
        st.wi = st.words.rounds[st.round];
        st.used = {};
        st.opened = {};
        st.fresh = [];
        st.entry = [];
        st.sector = null;
        st.lives = livesMax();
        st.turn = st.teams.length > 1 ? st.round % st.teams.length : 0;
        st.phase = 'spin';
        setMsg(api.t('roundStart', { n: st.round + 1, name: teamName(st.turn) }));
      }

      function begin() {
        startRound();
        api.refresh('spin');
      }

      function setCount(n) {
        teamCount = n;
        var old = st.teams;
        st.teams = newTeams(n).map(function (t, i) { return old[i] || t; });
        st.hist = st.teams.map(function () { return { r: [0, 0, 0], f: 0, s: 0 }; });
        api.refresh();
      }

      function spin() {
        if (st.phase !== 'spin') return;
        var list = drum();
        var n = list.length;
        var width = 360 / n;
        var pick = Math.floor(Math.random() * n);
        var under = (pick + 0.5) * width + (Math.random() - 0.5) * width * 0.7; // точка диска под стрелкой
        var need = (((-under - st.rot) % 360) + 360) % 360;
        var seconds = reduced() ? 0.5 : SPIN_SECONDS;
        st.rot = st.rot + 360 * (4 + Math.floor(Math.random() * 3)) + need;
        st.phase = 'spinning';
        st.spinTo = pick;

        var disc = box && box.querySelector('.pf-disc');
        var button = box && box.querySelector('[data-act="spin"]');
        if (button) { button.disabled = true; button.textContent = api.t('spinning'); }
        box.querySelectorAll('[data-t]').forEach(function (b) { b.disabled = true; });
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
        var kind = drum()[st.spinTo];
        st.sector = { i: st.spinTo, kind: kind };
        st.spinTo = null;
        var name = teamName(st.turn);
        if (kind === 'bankrupt') {
          st.teams[st.turn].round = 0;
          api.sfx('no');
          passTurn(api.t('bankruptMsg', { name: name }));
        } else if (kind === 'skip') {
          api.sfx('no');
          passTurn(api.t('skipMsg', { name: name }));
        } else {
          st.phase = 'letter';
          api.sfx('flip');
          setMsg(kind === 'prize' ? api.t('sectorPrize', { v: prizePts() }) : api.t('sectorPoints', { v: kind }));
          api.refresh();
        }
      }

      // Ход переходит дальше; в одиночной игре теряется жизнь.
      function passTurn(prefix) {
        st.sector = null;
        st.entry = [];
        if (st.mode === 'student') {
          st.lives--;
          if (st.lives <= 0) { st.msg = prefix; endRound('lives'); return; }
          st.phase = 'spin';
          setMsg(prefix + ' ' + api.t('livesLeft', { n: st.lives }), 'no');
        } else {
          st.turn = (st.turn + 1) % st.teams.length;
          st.phase = 'spin';
          setMsg(prefix + ' ' + api.t('passTo', { name: teamName(st.turn) }), 'no');
        }
        api.refresh('spin');
      }

      function nameLetter(ch) {
        var p = st.phase;
        if (st.used[ch]) {
          setMsg(api.t('already', { ch: ch }));
          api.refresh();
          return;
        }
        var count = letters().filter(function (x) { return x === ch; }).length;
        st.used[ch] = count ? 'ok' : 'no';
        if (count) { st.opened[ch] = true; st.fresh = [ch]; }

        if (p === 'letter') {
          if (!count) {
            api.sfx('no');
            passTurn(api.t('letterNo', { ch: ch }));
            return;
          }
          var kind = st.sector.kind;
          var pts = kind === 'prize' ? prizePts() : kind * count;
          st.teams[st.turn].round += pts;
          api.sfx('ok');
          st.sector = null;
          if (hiddenCount() === 0) { st.msg = api.t('letterOk', { ch: ch, n: count, name: teamName(st.turn), p: pts }); endRound('letters'); return; }
          st.phase = 'spin';
          setMsg(api.t('letterOk', { ch: ch, n: count, name: teamName(st.turn), p: pts }) + ' ' + api.t('spinAgain'), 'ok');
          api.refresh();
          return;
        }

        // Финал и суперигра: буквы без баллов и без штрафа.
        st.picks++;
        api.sfx(count ? 'ok' : 'no');
        var need = p === 'finalLetters' ? finalPicks() : superPicks();
        var left = need - st.picks;
        var line = count ? api.t('openedN', { ch: ch, n: count }) : api.t('letterNoFree', { ch: ch });
        if (hiddenCount() === 0 || left <= 0) {
          st.phase = p === 'finalLetters' ? 'finalWord' : 'superWord';
          st.entry = [];
          setMsg(line + ' ' + api.t('nowWord'), count ? 'ok' : 'no');
        } else {
          setMsg(line + ' ' + api.t('picksLeft', { n: left }), count ? 'ok' : 'no');
        }
        api.refresh();
      }

      function typeChar(ch) {
        if (st.entry.length >= letters().length) return;
        st.entry.push(ch);
        api.sfx('key');
        api.refresh();
      }

      function erase() {
        if (!st.entry.length) return;
        st.entry.pop();
        api.refresh();
      }

      function key(ch) {
        if (LETTER_PHASES.indexOf(st.phase) !== -1) nameLetter(ch);
        else if (WORD_PHASES.indexOf(st.phase) !== -1) typeChar(ch);
      }

      function submitWord() {
        var p = st.phase;
        if (WORD_PHASES.indexOf(p) === -1) return;
        var target = letters();
        if (st.entry.length !== target.length) return;
        var ok = st.entry.join('') === target.join('');
        var name = teamName(p === 'word' ? st.turn : st.finalist);
        if (p === 'word') {
          if (ok) {
            var hidden = hiddenCount();
            var kind = st.sector.kind;
            var pts = kind === 'prize' ? prizePts() : kind * hidden;
            st.teams[st.turn].round += pts;
            st.fresh = target.filter(function (ch) { return !st.opened[ch]; });
            api.sfx('ok');
            st.msg = api.t('wordOk', { word: game().words[st.wi].answer, name: name, p: pts });
            endRound('word');
          } else {
            api.sfx('no');
            passTurn(api.t('wordNo', { entry: st.entry.join('') }));
          }
          return;
        }
        // финал / суперигра
        st.fresh = target.filter(function (ch) { return !st.opened[ch]; });
        openAll();
        var word = game().words[st.wi].answer;
        if (p === 'finalWord') {
          st.finalOk = ok;
          if (ok) { st.teams[st.finalist].total += finalBonus(); st.hist[st.finalist].f = finalBonus(); }
          st.phase = 'finalEnd';
          api.sfx(ok ? 'win' : 'no');
          setMsg(ok ? api.t('finalOk', { name: name, p: finalBonus() }) : api.t('finalNo', { word: word }), ok ? 'ok' : 'no');
        } else {
          var prize = st.boxes[st.box];
          st.superOk = ok;
          if (ok) { st.teams[st.finalist].total += prize; st.hist[st.finalist].s = prize; }
          st.phase = 'superEnd';
          api.sfx(ok ? 'win' : 'no');
          setMsg(ok ? api.t('superOk', { name: name, p: prize }) : api.t('superNo', { word: word, p: prize }), ok ? 'ok' : 'no');
        }
        api.refresh('next');
      }

      // how: letters / word — разгадано; lives — кончились жизни; reveal — показал учитель
      function endRound(how) {
        st.how = how;
        st.sector = null;
        st.entry = [];
        st.teams.forEach(function (team, i) {
          st.hist[i].r[st.round] = team.round;
          team.total += team.round;
          team.round = 0;
        });
        openAll();
        var word = game().words[st.wi].answer;
        if (how === 'lives') st.msg = st.msg + ' ' + api.t('livesOut', { word: word });
        else if (how === 'reveal') st.msg = api.t('revealed', { word: word });
        else if (how === 'hint') st.msg = api.t('hintDone', { word: word });
        st.kind = how === 'letters' || how === 'word' ? 'ok' : 'no';
        st.phase = 'roundEnd';
        api.sfx(how === 'letters' || how === 'word' ? 'win' : 'no');
        api.say(st.msg);
        api.refresh('next');
      }

      function leaders() {
        var best = Math.max.apply(null, st.teams.map(function (t) { return t.total; }));
        return st.teams.map(function (t, i) { return i; }).filter(function (i) { return st.teams[i].total === best; });
      }

      function freeLetters() {
        var distinct = {};
        letters().forEach(function (ch) { distinct[ch] = true; });
        var total = Object.keys(distinct).length;
        var out = [];
        FREQ[api.lang()].split('').forEach(function (ch) {
          if (distinct[ch] && out.length < finalFree() && total - (out.length + 1) >= finalPicks() + 1) out.push(ch);
        });
        return out;
      }

      function prepareFinal(who) {
        st.finalist = who;
        st.wi = st.words.fin;
        st.used = {};
        st.opened = {};
        st.fresh = [];
        st.entry = [];
        st.picks = 0;
        st.free = freeLetters();
        st.free.forEach(function (ch) { st.used[ch] = 'ok'; st.opened[ch] = true; });
        st.phase = 'finalIntro';
        setMsg(api.t('finalIntro', { name: teamName(who), letters: st.free.join(' '), n: finalPicks() }));
        api.refresh('next');
      }

      function beginFinals() {
        var top = leaders();
        if (top.length > 1 && st.teams.length > 1) {
          st.tie = top;
          st.phase = 'tie';
          setMsg(api.t('tie'));
          api.refresh('next');
        } else {
          prepareFinal(top[0]);
        }
      }

      function prepareSuper() {
        st.wi = st.words.sup;
        st.used = {};
        st.opened = {};
        st.fresh = [];
        st.entry = [];
        st.picks = 0;
        st.box = null;
        st.boxes = api.shuffle(superPrizes()); // призы по ящикам перемешаны при каждой игре
        st.phase = 'superPick';
        setMsg(api.t('superPick'));
        api.refresh('next');
      }

      function proceed() {
        var p = st.phase;
        if (p === 'roundEnd') {
          st.round++;
          if (st.round < ROUNDS) { startRound(); api.refresh('spin'); } else beginFinals();
        } else if (p === 'finalIntro') {
          st.phase = 'finalLetters';
          setMsg(api.t('picksLeft', { n: finalPicks() }));
          api.refresh();
        } else if (p === 'finalEnd') {
          if (st.finalOk) prepareSuper(); else toEnd();
        } else if (p === 'superEnd') {
          toEnd();
        }
      }

      function pickBox(i) {
        if (st.phase !== 'superPick') return;
        st.box = i;
        st.phase = 'superLetters';
        st.picks = 0;
        api.sfx('flip');
        setMsg(api.t('superIntro', { n: i + 1, k: superPicks() }));
        api.refresh();
      }

      function toEnd() {
        st.phase = 'end';
        api.sfx('win');
        api.say(api.t('endTitle'));
        api.refresh('result');
      }

      /* ---------- панель учителя ---------- */

      function teacher(act) {
        var team = st.teams[st.turn];
        if (act === 'pass') {
          st.sector = null;
          st.entry = [];
          st.turn = (st.turn + 1) % st.teams.length;
          st.phase = 'spin';
          setMsg(api.t('passTo', { name: teamName(st.turn) }));
          api.refresh();
        } else if (act === 'hint') {
          var hidden = letters().filter(function (ch) { return !st.opened[ch]; });
          if (!hidden.length) return;
          var ch = hidden[Math.floor(Math.random() * hidden.length)];
          st.opened[ch] = true;
          st.used[ch] = 'ok';
          st.fresh = [ch];
          api.sfx('flip');
          if (hiddenCount() === 0) { endRound('hint'); return; }
          setMsg(api.t('hintMsg', { ch: ch }));
          api.refresh();
        } else if (act === 'reveal') {
          endRound('reveal');
        } else if (act === 'plus' || act === 'minus') {
          team.round = Math.max(0, team.round + (act === 'plus' ? 100 : -100));
          api.sfx(act === 'plus' ? 'ok' : 'no');
          api.refresh();
        }
      }

      /* ---------- рисование ---------- */

      function sectorLabel(kind) {
        if (kind === 'bankrupt') return api.t('bankruptLabel');
        if (kind === 'skip') return api.t('skipLabel');
        if (kind === 'prize') return '★ ' + api.t('prizeLabel');
        return String(kind);
      }

      function drumSvg() {
        var list = drum();
        var n = list.length;
        var width = 360 / n;
        var color = 0;
        var parts = list.map(function (kind, i) {
          var a0 = i * width;
          var a1 = (i + 1) * width;
          var p0 = polar(190, a0);
          var p1 = polar(190, a1);
          var fill = kind === 'bankrupt' ? '#111827' : kind === 'skip' ? '#64748b' : kind === 'prize' ? '#facc15' : COLORS[color++ % COLORS.length];
          var ink = kind === 'prize' ? '#1f2937' : '#fff';
          var big = typeof kind === 'number';
          return '<g class="pf-sector"><path d="M200 200 L' + p0[0] + ' ' + p0[1] + ' A190 190 0 0 1 ' + p1[0] + ' ' + p1[1] +
            ' Z" fill="' + fill + '" stroke="#fff" stroke-width="3"/>' +
            '<g transform="translate(200 200) rotate(' + ((a0 + a1) / 2 - 90).toFixed(2) + ')">' +
            '<text class="' + (big ? 'pf-num' : 'pf-tag') + '" x="176" y="' + (big ? 10 : 6) + '" text-anchor="end" fill="' + ink + '">' +
            api.esc(sectorLabel(kind)) + '</text></g></g>';
        }).join('');
        return '<svg class="pf-disc" viewBox="0 0 400 400" role="img" aria-label="' + api.esc(api.t('drumLabel')) +
          '" style="transform:rotate(' + st.rot + 'deg)">' + parts +
          '<circle cx="200" cy="200" r="36" fill="#fff" stroke="#0b2a5b" stroke-width="6"/>' +
          '<text x="200" y="207" text-anchor="middle" font-size="20" font-weight="800" fill="#0b2a5b">IZ</text></svg>';
      }

      function stageLabel() {
        var p = st.phase;
        if (p === 'finalIntro' || p === 'finalLetters' || p === 'finalWord' || p === 'finalEnd' || p === 'tie') return api.t('finalLabel');
        if (p === 'superPick' || p === 'superLetters' || p === 'superWord' || p === 'superEnd') return api.t('superLabel');
        return api.t('roundLabel', { n: st.round + 1, m: ROUNDS });
      }

      function teamsBar() {
        var inRound = ['spin', 'spinning', 'letter', 'word', 'roundEnd'].indexOf(st.phase) !== -1;
        var current = inRound && st.phase !== 'roundEnd' ? st.turn : (st.phase.indexOf('final') === 0 || st.phase.indexOf('super') === 0 ? st.finalist : -1);
        return '<ul class="j-teams pf-teams">' + st.teams.map(function (team, i) {
          var active = i === current;
          var lives = '';
          if (st.mode === 'student' && inRound && st.phase !== 'roundEnd') {
            lives = '<span class="pf-lives" aria-label="' + api.esc(api.t('livesLeft', { n: st.lives })) + '">' +
              new Array(st.lives + 1).join('♥') + '<i>' + new Array(livesMax() - st.lives + 1).join('♥') + '</i></span>';
          }
          return '<li class="j-team t' + i + (active ? ' is-active' : '') + '"' + (active ? ' aria-current="true"' : '') + '>' +
            '<span class="j-name">' + api.esc(teamName(i)) + '</span><span class="j-pts">' + team.total + '</span>' +
            (inRound ? '<span class="pf-rd" title="' + api.esc(api.t('roundPoints')) + '">+' + team.round + '</span>' : '') + lives + '</li>';
        }).join('') + '</ul>';
      }

      function boardView() {
        var w = letters();
        var shown = w.map(function (ch) { return st.opened[ch] ? ch : '_'; }).join(' ');
        var cells = w.map(function (ch) {
          return st.opened[ch]
            ? '<span class="pf-cell is-open' + (st.fresh.indexOf(ch) !== -1 ? ' is-new' : '') + '">' + api.esc(ch) + '</span>'
            : '<span class="pf-cell" aria-hidden="true"></span>';
        }).join('');
        st.fresh = [];
        var entry = '';
        if (WORD_PHASES.indexOf(st.phase) !== -1) {
          entry = '<p class="pf-entry-title">' + api.esc(api.t('wordTitle', { len: w.length })) + '</p>' +
            '<div class="pf-board pf-entry" style="--n:' + w.length + '" aria-label="' + api.esc(api.t('entryLabel')) + '">' +
            w.map(function (_, i) {
              return '<span class="pf-cell' + (st.entry[i] ? ' is-open' : '') + (i === st.entry.length ? ' is-cursor' : '') + '">' + api.esc(st.entry[i] || '') + '</span>';
            }).join('') + '</div>';
        }
        return '<div class="pf-board" style="--n:' + w.length + '" role="img" aria-label="' +
          api.esc(api.t('boardLabel', { n: w.length, shown: shown })) + '">' + cells + '</div>' +
          '<p class="pf-clue"><b>' + api.esc(api.t('clue')) + ':</b> ' + api.rich(clueOf().clue) + '</p>' + entry;
      }

      function statusView() {
        return '<p class="pf-status' + (st.kind ? ' is-' + st.kind : '') + '" role="status" tabindex="-1" data-focus="status"><span class="pf-stage">' +
          api.esc(stageLabel()) + '</span> ' + api.esc(st.msg) + '</p>';
      }

      function keyboardView() {
        var inWord = WORD_PHASES.indexOf(st.phase) !== -1;
        var full = inWord && st.entry.length >= letters().length;
        return '<div class="pf-kb" role="group" aria-label="' + api.esc(api.t('keyboard')) + '">' + alpha().split('').map(function (ch) {
          var u = st.used[ch];
          var off = inWord ? full : !!u;
          return '<button type="button" class="pf-key' + (u ? ' is-' + u : '') + '" data-ch="' + ch + '" data-focus="k' + ch + '"' + (off ? ' disabled' : '') +
            ' aria-label="' + ch + (u && !inWord ? ' — ' + api.esc(api.t(u === 'ok' ? 'usedOk' : 'usedNo')) : '') + '">' + ch + '</button>';
        }).join('') + '</div>';
      }

      function drumView(compact) {
        var spinning = st.phase === 'spinning';
        var sector = st.sector ? sectorLabel(st.sector.kind) : '';
        return '<div class="pf-drumbox' + (compact ? ' is-compact' : '') + '"><div class="pf-pointer" aria-hidden="true"></div>' + drumSvg() + '</div>' +
          (st.phase === 'spin' || spinning
            ? '<button type="button" class="btn btn-primary pf-spin" data-act="spin" data-focus="spin"' + (spinning ? ' disabled' : '') + '>' +
              api.esc(api.t(spinning ? 'spinning' : 'spin')) + '</button>'
            : (sector ? '<p class="pf-landed">' + api.esc(api.t('landed')) + ': <b>' + api.esc(sector) + '</b></p>' : ''));
      }

      function actionsView() {
        var p = st.phase;
        if (p === 'letter') {
          return '<button type="button" class="btn pf-sayword" data-act="sayword" data-focus="sayword">' + api.esc(api.t('sayWord')) + '</button>';
        }
        if (WORD_PHASES.indexOf(p) !== -1) {
          var ready = st.entry.length === letters().length;
          return '<div class="pf-wordbtns"><button type="button" class="btn btn-primary" data-act="check" data-focus="check"' + (ready ? '' : ' disabled') + '>' +
            api.esc(api.t('check')) + '</button>' +
            '<button type="button" class="btn" data-act="erase">' + api.esc(api.t('erase')) + '</button>' +
            (p === 'word' ? '<button type="button" class="btn" data-act="cancel">' + api.esc(api.t('cancel')) + '</button>' : '') + '</div>';
        }
        return '';
      }

      function teacherView() {
        if (st.mode !== 'demo' || ['spin', 'letter', 'word'].indexOf(st.phase) === -1) return '';
        var name = teamName(st.turn);
        return '<section class="pf-teacher" aria-label="' + api.esc(api.t('tTitle')) + '"><h3>' + api.esc(api.t('tTitle')) + '</h3><div class="pf-tbtns">' +
          '<button type="button" class="btn" data-t="pass">' + api.esc(api.t('tPass')) + '</button>' +
          '<button type="button" class="btn" data-t="hint">' + api.esc(api.t('tHint')) + '</button>' +
          '<button type="button" class="btn" data-t="reveal">' + api.esc(api.t('tReveal')) + '</button>' +
          '<button type="button" class="btn" data-t="plus">' + api.esc(api.t('tPlus', { name: name })) + '</button>' +
          '<button type="button" class="btn" data-t="minus">' + api.esc(api.t('tMinus', { name: name })) + '</button></div></section>';
      }

      function nextView(labelKey) {
        return '<div class="pf-next"><button type="button" class="btn btn-primary" data-act="next" data-focus="next">' + api.esc(api.t(labelKey)) + '</button></div>';
      }

      function roundTable() {
        return tableView(st.round + 1);
      }

      function tableView(upTo) {
        var head = '<tr><th scope="col">' + api.esc(api.t('tPlayer')) + '</th>';
        for (var r = 0; r < upTo && r < ROUNDS; r++) head += '<th scope="col">' + api.esc(api.t('tRound', { n: r + 1 })) + '</th>';
        var withFinals = upTo > ROUNDS;
        if (withFinals) head += '<th scope="col">' + api.esc(api.t('tFinal')) + '</th><th scope="col">' + api.esc(api.t('tSuper')) + '</th>';
        head += '<th scope="col">' + api.esc(api.t('tTotal')) + '</th></tr>';
        var rows = st.teams.map(function (team, i) {
          var h = st.hist[i];
          var row = '<tr class="t' + i + '"><th scope="row">' + api.esc(teamName(i)) + '</th>';
          for (var k = 0; k < upTo && k < ROUNDS; k++) row += '<td>' + h.r[k] + '</td>';
          if (withFinals) row += '<td>' + h.f + '</td><td>' + h.s + '</td>';
          return row + '<td class="pf-sum">' + team.total + '</td></tr>';
        }).join('');
        return '<div class="pf-tablewrap"><table class="pf-table"><caption class="visually-hidden">' + api.esc(api.t('tableTitle')) + '</caption><thead>' + head + '</thead><tbody>' + rows + '</tbody></table></div>';
      }

      function noteView() {
        var note = clueOf().note;
        return note ? '<p class="j-expl pf-note">' + api.rich(note) + '</p>' : '';
      }

      function setupView() {
        return '<section class="j-setup"><h2 tabindex="-1" data-focus="setup">' + api.esc(api.t('setupTitle')) + '</h2>' +
          '<p>' + api.esc(api.t('teamsCount')) + '</p>' +
          '<div class="j-counts" role="group" aria-label="' + api.esc(api.t('teamsCount')) + '">' + [2, 3].map(function (n) {
            return '<button type="button" class="g-mode" data-count="' + n + '" data-focus="n' + n + '" aria-pressed="' + (st.teams.length === n) + '">' + n + '</button>';
          }).join('') + '</div>' +
          '<div class="j-names">' + st.teams.map(function (team, i) {
            return '<label class="j-field t' + i + '"><span>' + api.esc(api.t('teamName', { n: i + 1 })) + '</span>' +
              '<input type="text" maxlength="24" autocomplete="off" data-team="' + i + '" value="' + api.esc(team.name) +
              '" placeholder="' + api.esc(api.t('team', { n: i + 1 })) + '"></label>';
          }).join('') + '</div>' +
          '<button type="button" class="btn btn-primary" data-act="begin" data-focus="begin">' + api.esc(api.t('start')) + '</button></section>';
      }

      function tieView() {
        return '<section class="j-setup pf-tie"><h2 tabindex="-1" data-focus="next">' + api.esc(api.t('tie')) + '</h2>' +
          '<div class="j-counts">' + st.tie.map(function (i) {
            return '<button type="button" class="btn btn-primary t' + i + '" data-final="' + i + '">' + api.esc(teamName(i)) + '</button>';
          }).join('') + '</div></section>';
      }

      function confetti() {
        var colors = ['#0b5ed7', '#facc15', '#15803d', '#be123c', '#6d28d9', '#c2410c'];
        var out = '';
        for (var i = 0; i < 40; i++) {
          out += '<i style="left:' + ((i * 37 + 11) % 100) + '%;background:' + colors[i % colors.length] +
            ';animation-delay:' + ((i % 10) * 0.18).toFixed(2) + 's;animation-duration:' + (2.6 + (i % 5) * 0.45).toFixed(2) + 's"></i>';
        }
        return '<div class="pf-confetti" aria-hidden="true">' + out + '</div>';
      }

      function endView() {
        var ranked = st.teams.map(function (team, i) { return { i: i, score: team.total }; })
          .sort(function (a, b) { return b.score - a.score || a.i - b.i; });
        var best = ranked[0].score;
        var winners = ranked.filter(function (r) { return r.score === best; }).map(function (r) { return teamName(r.i); });
        var headline = st.mode === 'student'
          ? api.t('yourScore', { n: best })
          : (winners.length === 1 ? api.t('winner', { name: winners[0] }) : api.t('winners', { names: winners.join(', ') }));
        return '<section class="g-result pf-end" tabindex="-1" data-focus="result">' + confetti() +
          '<div class="pf-trophy" aria-hidden="true">🏆</div><h2>' + api.esc(api.t('endTitle')) + '</h2>' +
          '<p class="g-level g-level-high">' + api.esc(headline) + '</p>' + tableView(ROUNDS + 1) +
          '<div class="g-actions"><button type="button" class="btn btn-primary" data-act="restart">' + api.esc(api.t('again')) + '</button></div></section>';
      }

      function render(target) {
        box = target;
        var p = st.phase;
        var html;
        if (p === 'setup') html = setupView();
        else if (p === 'tie') html = teamsBar() + tieView();
        else if (p === 'end') html = endView();
        else if (p === 'spin' || p === 'spinning') {
          html = teamsBar() + statusView() + boardView() + '<div class="pf-main">' + '<div class="pf-left">' + drumView(false) + '</div></div>' + teacherView();
        } else if (p === 'letter' || WORD_PHASES.indexOf(p) !== -1) {
          html = teamsBar() + statusView() + boardView() + '<div class="pf-main"><div class="pf-left">' + drumView(true) + '</div><div class="pf-right">' +
            actionsView() + '</div></div>' + keyboardView() + teacherView();
        } else if (p === 'roundEnd') {
          html = teamsBar() + statusView() + boardView() + noteView() + roundTable() +
            nextView(st.round + 1 < ROUNDS ? 'nextRound' : 'toFinal');
        } else if (p === 'finalIntro') {
          html = teamsBar() + statusView() + boardView() + nextView('finalStart');
        } else if (p === 'finalLetters' || p === 'superLetters') {
          html = teamsBar() + statusView() + boardView() + keyboardView();
        } else if (p === 'finalEnd') {
          html = teamsBar() + statusView() + boardView() + noteView() + nextView(st.finalOk ? 'toSuper' : 'results');
        } else if (p === 'superPick') {
          html = teamsBar() + statusView() + boardView() + '<div class="pf-boxes">' + superPrizes().map(function (_, i) {
            return '<button type="button" class="pf-box" data-box="' + i + '" data-focus="b' + i + '"><span aria-hidden="true">🎁</span>' + api.esc(api.t('box', { n: i + 1 })) + '</button>';
          }).join('') + '</div>';
        } else if (p === 'superEnd') {
          html = teamsBar() + statusView() + boardView() + noteView() + nextView('results');
        } else {
          html = '';
        }
        target.innerHTML = html;
      }

      function attach(target) {
        box = target;
        target.addEventListener('click', function (event) {
          var b = event.target.closest('button');
          if (!b || !target.contains(b)) return;
          var d = b.dataset;
          if (d.count) setCount(Number(d.count));
          else if (d.final !== undefined) prepareFinal(Number(d.final));
          else if (d.box !== undefined) pickBox(Number(d.box));
          else if (d.ch) key(d.ch);
          else if (d.t) teacher(d.t);
          else if (d.act === 'begin') begin();
          else if (d.act === 'spin') spin();
          else if (d.act === 'sayword') { st.phase = 'word'; st.entry = []; setMsg(api.t('sayMsg')); api.refresh(); }
          else if (d.act === 'cancel') { st.phase = 'letter'; st.entry = []; setMsg(api.t('sectorBack')); api.refresh(); }
          else if (d.act === 'erase') erase();
          else if (d.act === 'check') submitWord();
          else if (d.act === 'next') proceed();
        });
        target.addEventListener('input', function (event) {
          var el = event.target;
          if (el.dataset && el.dataset.team !== undefined) {
            var i = Number(el.dataset.team);
            st.teams[i].name = el.value;
            names[i] = el.value;
          }
        });
      }

      // Обычная клавиатура: буква — как нажатие на экранную клавишу; Backspace стирает, Enter проверяет слово.
      document.addEventListener('keydown', function (event) {
        if (!st || !box || !document.body.contains(box)) return;
        var tag = event.target && event.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        var inLetter = LETTER_PHASES.indexOf(st.phase) !== -1;
        var inWord = WORD_PHASES.indexOf(st.phase) !== -1;
        if (!inLetter && !inWord) return;
        if (event.key === 'Backspace' && inWord) { event.preventDefault(); erase(); return; }
        if (event.key === 'Enter' && inWord && tag !== 'BUTTON') { event.preventDefault(); submitWord(); return; }
        if (!event.key || event.key.length !== 1) return;
        var ch = norm(event.key);
        if (alpha().indexOf(ch) === -1) {
          if (/\S/.test(ch)) { setMsg(api.t('badLetter')); api.refresh(); }
          return;
        }
        event.preventDefault();
        key(ch);
      });

      return {
        start: start, sig: sig, rebind: function () {}, render: render, attach: attach,
        rules: function () { return api.t('rules', { prize: prizePts(), final: finalBonus(), lives: livesMax() }); },
        state: function () { return st; }
      };
    }
  };
})();
