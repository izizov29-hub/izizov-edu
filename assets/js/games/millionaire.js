
(function () {
  'use strict';

  IZ.mechanics.millionaire = {
    modes: ['student'],
    sound: true,
    create: function (api) {
      let data, level, options, used, removed, note, shield, chosen, right, phase;
      const hints = ['half', 'concept', 'retry'];
      const text = (key, values) => api.esc(api.t(key, values));
      const question = () => data.questions[level];
      const format = value => String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
      const max = () => data.questions.at(-1).value;
      const score = () => right ? data.questions[right - 1].value : 0;

      function openQuestion() {
        options = api.shuffle([0, 1, 2, 3]);
        removed = new Set();
        note = '';
        chosen = null;
        phase = 'question';
      }

      function start(game) {
        data = game;
        level = right = 0;
        used = new Set();
        shield = false;
        openQuestion();
        api.setScore(null);
      }

      function answer(index) {
        if (phase !== 'question' || removed.has(index)) return;
        if (index !== question().answer && shield) {
          shield = false;
          removed.add(index);
          note = 'retryNow';
          api.sfx('no');
          api.refresh('million-notice');
          return;
        }
        shield = false;
        chosen = index;
        phase = 'feedback';
        if (index === question().answer) right++;
        api.sfx(index === question().answer ? 'ok' : 'no');
        api.refresh('million-feedback');
      }

      function hint(key) {
        if (phase !== 'question' || used.has(key)) return;
        used.add(key);
        if (key === 'half') {
          const wrong = options.filter(index => index !== question().answer && !removed.has(index));
          const keep = api.shuffle(wrong)[0];
          wrong.filter(index => index !== keep).forEach(index => removed.add(index));
        }
        if (key === 'retry') shield = true;
        note = key;
        api.sfx('key');
        api.refresh('million-notice');
      }

      function advance() {
        if (phase !== 'feedback') return;
        if (chosen !== question().answer || right === data.questions.length) {
          phase = 'result';
          if (right === data.questions.length) api.sfx('win');
          api.refresh('result');
        } else {
          level++;
          openQuestion();
          api.refresh('million-question');
        }
      }

      function attach(box) {
        box.addEventListener('click', event => {
          const button = event.target.closest('button');
          if (!button) return;
          if (button.dataset.mAnswer !== undefined) answer(Number(button.dataset.mAnswer));
          if (button.dataset.mHint) hint(button.dataset.mHint);
          if (button.hasAttribute('data-m-next')) advance();
        });
      }

      function render(box) {
        if (phase === 'result') {
          box.innerHTML = '<section class="g-result m-result" data-focus="result" tabindex="-1">' +
            '<h2>' + text(right === data.questions.length ? 'won' : 'resultTitle') + '</h2>' +
            '<p class="g-big">' + format(score()) + '</p>' +
            '<p>' + text('finalPoints', { max: format(max()) }) + '</p>' +
            '<p>' + text('correctCount', { right, total: data.questions.length }) + '</p>' +
            '<button class="btn btn-primary" type="button" data-act="restart">' + text('again') + '</button></section>';
          return;
        }

        const q = question();
        const feedback = phase === 'feedback';
        const rail = data.questions.map((item, index) =>
          '<li class="' + (index < right ? 'is-done' : '') + '"' +
            (index === level ? ' aria-current="step"' : '') + '><span>' +
            (index + 1) + '</span><b>' + format(item.value) + '</b></li>').join('');
        const buttons = options.map((index, slot) => {
          const hidden = removed.has(index);
          const correct = feedback && q.answer === index;
          const mistake = feedback && chosen === index && !correct;
          return '<button class="m-answer' + (correct ? ' is-right' : mistake ? ' is-wrong' : '') +
            (hidden ? ' is-removed' : '') + '" type="button" data-m-answer="' + index + '"' +
            (hidden || feedback ? ' disabled' : '') +
            (hidden ? ' aria-hidden="true"' : '') + '><span aria-hidden="true">' +
            'ABCD'[slot] + '</span><span>' + api.rich(q.options[index]) + '</span></button>';
        }).join('');
        const hintButtons = hints.map(key =>
          '<button class="btn" type="button" data-m-hint="' + key + '"' +
          (feedback || used.has(key) ? ' disabled' : '') + '>' + text(key) + '</button>').join('');
        const notice = note
          ? '<p class="m-notice" tabindex="-1" data-focus="million-notice">' +
          (note === 'concept' ? api.rich(q.hint) : text(note + 'Note')) + '</p>' : '';
        const response = feedback
          ? '<div class="m-feedback" tabindex="-1" data-focus="million-feedback"><strong>' +
          text(chosen === q.answer ? 'rightAnswer' : 'wrongAnswer') + '</strong><p>' +
          api.rich(q.explanation) + '</p><button class="btn btn-primary" type="button" data-m-next>' +
          text(chosen === q.answer && right < data.questions.length ? 'nextQuestion' : 'showResult') + '</button></div>' : '';

        box.innerHTML = '<div class="m-layout"><section class="m-main"><p class="m-step">' +
          text('step', { n: level + 1, total: data.questions.length, value: format(q.value) }) +
          '</p><h2 tabindex="-1" data-focus="million-question">' + api.rich(q.text) + '</h2>' +
          '<div class="m-options">' + buttons + '</div><div class="m-hints" role="group" aria-label="' +
          text('hintGroup') + '">' + hintButtons + '</div>' + notice +
          (shield && note !== 'retry' ? '<p class="m-notice">' + text('retryNote') + '</p>' : '') + response +
          '</section><ol class="m-rail" aria-label="' + text('rail') + '">' + rail + '</ol></div>';
      }

      return {
        start, attach, render,
        sig: game => JSON.stringify(game.questions.map(q => [q.value, q.answer])),
        rebind: game => { data = game; }
      };
    }
  };
})();
