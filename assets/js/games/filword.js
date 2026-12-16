
(function () {
  'use strict';

  IZ.mechanics.filword = {
    modes: ['student'],
    sound: true,
    create: function (api) {
      let data, box, pointer, draft, found, clues, feedback, phase, timer, started, finished;
      const text = (key, values) => api.esc(api.t(key, values));

      function start(game) {
        clearInterval(timer);
        data = game;
        pointer = null;
        draft = [];
        found = new Set();
        feedback = '';
        phase = 'ready';
        api.setScore(null);
      }

      function elapsed() {
        const seconds = Math.floor(((phase === 'result' ? finished : performance.now()) - started) / 1000);
        return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
      }

      function tick() {
        const clock = box.querySelector('.fw-time');
        if (clock) clock.textContent = api.t('timer', { time: elapsed() });
      }

      function begin() {
        if (phase !== 'ready') return;
        started = performance.now();
        phase = 'playing';
        api.refresh('fw-cell-0');
        timer = setInterval(tick, 250);
      }

      function paint() {
        const selected = new Set(draft);
        const solved = new Set([...found].flatMap(index => data.words[index].path));
        for (const cell of box.querySelectorAll('[data-fw-cell]')) {
          const index = Number(cell.dataset.fwCell);
          cell.classList.toggle('is-traced', selected.has(index));
          cell.classList.toggle('is-found', solved.has(index));
          cell.setAttribute('aria-pressed', String(selected.has(index) || solved.has(index)));
        }
        for (const clue of clues) {
          const index = Number(clue.dataset.fwClue);
          if (found.has(index) && !clue.classList.contains('is-found')) {
            clue.classList.add('is-found');
            const answer = document.createElement('strong');
            answer.textContent = data.words[index].answer;
            clue.append(' ', answer);
          }
        }
        const count = box.querySelector('.fw-count');
        count.textContent = api.t('found', { n: found.size, total: data.words.length });
        box.querySelector('.fw-feedback').textContent = feedback ? api.t(feedback) : '';
      }

      function cellAt(target) {
        const cell = target && target.closest('[data-fw-cell]');
        return cell && box.contains(cell) ? Number(cell.dataset.fwCell) : null;
      }

      function trace(cell) {
        if (cell === null) return;
        const last = draft.at(-1);
        if (last === undefined) { draft = [cell]; return; }
        if (cell === draft.at(-2)) { draft.pop(); return; }
        if (draft.includes(cell)) return;
        const width = data.grid[0].length;
        const distance = Math.abs(cell % width - last % width) +
          Math.abs(Math.floor(cell / width) - Math.floor(last / width));
        if (distance === 1) draft.push(cell);
      }

      function tap(cell) {
        feedback = '';
        trace(cell);
        paint();
      }

      function check() {
        if (phase !== 'playing' || !draft.length) return;
        const forward = draft.join(',');
        const backward = draft.slice().reverse().join(',');
        const index = data.words.findIndex(word => {
          const path = word.path.join(',');
          return path === forward || path === backward;
        });
        draft = [];
        if (index >= 0 && !found.has(index)) {
          found.add(index);
          feedback = 'correctPath';
          api.sfx('ok');
        } else {
          feedback = index >= 0 ? 'alreadyFound' : 'wrongPath';
          api.sfx('no');
        }
        if (found.size === data.words.length) {
          finished = performance.now();
          phase = 'result';
          clearInterval(timer);
          api.sfx('win');
          api.refresh('result');
        } else paint();
      }

      // Pointer capture keeps the gesture intact when it passes over gaps or leaves the grid.
      function down(event) {
        const cell = cellAt(event.target);
        if (cell === null || event.button !== 0 || pointer || phase !== 'playing') return;
        pointer = { id: event.pointerId, cell, previous: draft, moved: false };
        try { box.setPointerCapture(event.pointerId); } catch (error) { /* Pointer may have ended. */ }
        feedback = '';
        draft = [cell];
        paint();
      }

      function move(event) {
        if (!pointer || event.pointerId !== pointer.id) return;
        const cell = cellAt(document.elementFromPoint(event.clientX, event.clientY));
        if (cell !== null && cell !== pointer.cell) pointer.moved = true;
        const last = draft.at(-1);
        if (cell === null || cell === last) return;
        const width = data.grid[0].length;
        const delta = cell - last;
        const step = Math.floor(cell / width) === Math.floor(last / width) ? Math.sign(delta) :
          cell % width === last % width ? Math.sign(delta) * width : 0;
        if (step) {
          for (let next = last + step; next !== cell + step; next += step) trace(next);
        }
        paint();
      }

      function up(event) {
        if (!pointer || event.pointerId !== pointer.id) return;
        move(event);
        const gesture = pointer;
        pointer = null;
        if (gesture.moved) check();
        else {
          draft = gesture.previous;
          tap(gesture.cell);
        }
      }

      function cancel(event) {
        if (!pointer || event.pointerId !== pointer.id) return;
        draft = pointer.previous;
        pointer = null;
        paint();
      }

      function attach(element) {
        box = element;
        box.addEventListener('pointerdown', down);
        box.addEventListener('pointermove', move);
        box.addEventListener('pointerup', up);
        box.addEventListener('pointercancel', cancel);
        box.addEventListener('lostpointercapture', cancel);
        box.addEventListener('click', event => {
          const button = event.target.closest('button');
          if (!button) return;
          if (button.dataset.fwAct === 'begin') begin();
          else if (button.dataset.fwAct === 'check') check();
          else if (button.dataset.fwAct === 'clear') { draft = []; feedback = ''; paint(); }
          else if (event.detail === 0 && phase === 'playing' && cellAt(button) !== null) tap(cellAt(button));
        });
        box.addEventListener('keydown', event => {
          const cell = cellAt(event.target);
          if (cell === null || phase !== 'playing') return;
          const width = data.grid[0].length;
          const height = data.grid.length;
          const col = cell % width;
          const row = Math.floor(cell / width);
          const steps = {
            ArrowLeft: col > 0 ? -1 : 0, ArrowRight: col < width - 1 ? 1 : 0,
            ArrowUp: row > 0 ? -width : 0, ArrowDown: row < height - 1 ? width : 0
          };
          if (!Object.hasOwn(steps, event.key)) return;
          event.preventDefault();
          const next = box.querySelector('[data-fw-cell="' + (cell + steps[event.key]) + '"]');
          event.target.tabIndex = -1;
          next.tabIndex = 0;
          next.focus();
        });
        box.addEventListener('focusin', event => {
          if (cellAt(event.target) === null) return;
          const old = box.querySelector('[data-fw-cell][tabindex="0"]');
          if (old) old.tabIndex = -1;
          event.target.tabIndex = 0;
        });
      }

      function render(element) {
        if (phase === 'ready') {
          element.innerHTML = '<div class="fw-ready"><button type="button" class="btn btn-primary" data-fw-act="begin">' +
            text('begin') + '</button></div>';
          return;
        }
        if (phase === 'result') {
          element.innerHTML = api.resultHtml(found.size, data.words.length,
            '<p>' + text('timer', { time: elapsed() }) + '</p>');
          return;
        }
        const width = data.grid[0].length;
        const cells = data.grid.flatMap((row, y) => [...row].map((letter, x) => {
          const index = width * y + x;
          return '<button type="button" class="fw-cell" data-fw-cell="' + index +
            '" data-focus="fw-cell-' + index + '" tabindex="' + (index === 0 ? 0 : -1) + '" aria-label="' +
            text('cell', { letter, row: y + 1, col: x + 1 }) + '">' + api.esc(letter) + '</button>';
        })).join('');
        const definitions = data.words.map((word, index) =>
          '<li data-fw-clue="' + index + '">' + api.rich(word.clue) + '</li>').join('');
        element.innerHTML = '<div class="fw-status"><p class="fw-count" role="status"></p><p class="fw-time"></p></div>' +
          '<div class="fw-layout"><div><div class="fw-grid" role="group" aria-label="' + text('grid') +
          '" style="--fw-columns:' + width + '">' + cells + '</div><div class="fw-actions">' +
          '<button type="button" class="btn" data-fw-act="check">' + text('check') + '</button>' +
          '<button type="button" class="btn" data-fw-act="clear">' + text('clear') + '</button>' +
          '</div><p class="fw-feedback" role="status"></p></div><section class="fw-definitions"><h2>' +
          text('definitions') + '</h2><ol>' + definitions + '</ol></section></div>';
        clues = element.querySelectorAll('[data-fw-clue]');
        paint();
        tick();
      }

      return { start, attach, render, sig: game => game.lang, rebind: game => { data = game; } };
    }
  };
})();
