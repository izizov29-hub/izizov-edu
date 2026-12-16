/* Навигация по разделам: #/<язык>[/<предмет>[/<класс>]] и #/<язык>/class/<номер> */
(function () {
  'use strict';

  var LANGS = ['ru', 'kz'];
  var STORAGE_KEY = 'iz-lang';
  var main = document.getElementById('main');
  var lang = 'ru';

  function savedLang() {
    try {
      var value = localStorage.getItem(STORAGE_KEY);
      if (LANGS.indexOf(value) !== -1) return value;
    } catch (e) { /* хранилище может быть отключено */ }
    return /^kk/i.test(navigator.language || '') ? 'kz' : 'ru';
  }

  function saveLang(value) {
    try { localStorage.setItem(STORAGE_KEY, value); } catch (e) { /* не критично */ }
  }

  function t(key, params) {
    var text = IZ.i18n[lang][key];
    Object.keys(params || {}).forEach(function (name) {
      text = text.replace('{' + name + '}', params[name]);
    });
    return text;
  }

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function href() {
    return '#/' + [lang].concat(Array.prototype.slice.call(arguments)).join('/');
  }

  function findSubject(id) {
    return IZ.subjects.filter(function (s) { return s.id === id; })[0];
  }

  // Коды классов предмета: '7', '10-emn', '10-ogn' …
  function classCodes(subject) {
    return subject.grades.reduce(function (codes, grade) {
      if (subject.split && grade >= 10) return codes.concat(grade + '-emn', grade + '-ogn');
      return codes.concat(String(grade));
    }, []);
  }

  function classLabel(code) {
    var parts = code.split('-');
    var label = t('classN', { n: parts[0] });
    return parts[1] ? label + ' · ' + t(parts[1]) : label;
  }

  function allGrades() {
    var grades = [];
    IZ.subjects.forEach(function (s) {
      s.grades.forEach(function (g) {
        if (grades.indexOf(g) === -1) grades.push(g);
      });
    });
    return grades.sort(function (a, b) { return a - b; });
  }

  function subjectCard(subject, url, note) {
    return '<li><a class="card" href="' + url + '">' +
      '<span class="card-icon" aria-hidden="true">' + subject.icon + '</span>' +
      '<span class="card-title">' + esc(subject.name[lang]) + '</span>' +
      '<span class="card-note">' + esc(note) + '</span>' +
      '</a></li>';
  }

  function classTile(code, url) {
    var parts = code.split('-');
    var full = parts[1] ? '<span class="tile-note">' + esc(t(parts[1] + 'Full')) + '</span>' : '';
    return '<li><a class="tile" href="' + url + '">' +
      '<span class="tile-title">' + esc(classLabel(code)) + '</span>' + full + '</a></li>';
  }

  function breadcrumbs(items) {
    var list = [{ text: t('home'), url: href() }].concat(items);
    return '<nav class="breadcrumbs" aria-label="' + esc(t('breadcrumbs')) + '"><ol>' +
      list.map(function (item, i) {
        return i === list.length - 1
          ? '<li aria-current="page">' + esc(item.text) + '</li>'
          : '<li><a href="' + item.url + '">' + esc(item.text) + '</a></li>';
      }).join('') +
      '</ol></nav>';
  }

  function feature(name) {
    return '<li class="feature"><h3>' + esc(t(name)) + '</h3><p>' + esc(t(name + 'Text')) + '</p></li>';
  }

  function homeView() {
    return {
      title: t('siteTitle'),
      html:
        '<section class="hero">' +
          '<h1>' + esc(t('heroTitle')) + '</h1>' +
          '<p>' + esc(t('heroText')) + '</p>' +
          '<div class="hero-actions">' +
            '<button type="button" class="btn btn-primary" data-scroll="subjects">' + esc(t('chooseSubject')) + '</button>' +
            '<button type="button" class="btn" data-scroll="classes">' + esc(t('chooseClass')) + '</button>' +
          '</div>' +
        '</section>' +
        '<section id="subjects"><h2>' + esc(t('subjects')) + '</h2><ul class="grid cards">' +
          IZ.subjects.map(function (s) {
            var note = t('classRange', { a: s.grades[0], b: s.grades[s.grades.length - 1] });
            return subjectCard(s, href(s.id), note);
          }).join('') +
        '</ul></section>' +
        '<section id="classes"><h2>' + esc(t('classes')) + '</h2><ul class="grid numbers">' +
          allGrades().map(function (g) {
            return '<li><a class="tile tile-number" href="' + href('class', g) + '" aria-label="' +
              esc(t('classN', { n: g })) + '">' + g + '</a></li>';
          }).join('') +
        '</ul></section>' +
        '<section id="languages"><h2>' + esc(t('languages')) + '</h2>' +
          '<p>' + esc(t('languagesText')) + '</p>' +
          '<div class="hero-actions">' +
            '<button type="button" class="btn' + (lang === 'ru' ? ' btn-primary' : '') + '" data-lang="ru" lang="ru">Русский</button>' +
            '<button type="button" class="btn' + (lang === 'kz' ? ' btn-primary' : '') + '" data-lang="kz" lang="kk">Қазақша</button>' +
          '</div>' +
        '</section>' +
        '<section><ul class="grid features">' +
          feature('featureFree') + feature('featureNoReg') + feature('featurePrivacy') +
        '</ul></section>'
    };
  }

  function gradeView(grade) {
    var cards = [];
    IZ.subjects.forEach(function (s) {
      classCodes(s).forEach(function (code) {
        if (parseInt(code, 10) === grade) {
          cards.push(subjectCard(s, href(s.id, code), classLabel(code)));
        }
      });
    });
    var title = t('classN', { n: grade });
    return {
      title: title + ' — IZIZOV EDU',
      html: breadcrumbs([{ text: title }]) +
        '<h1>' + esc(title) + '</h1><ul class="grid cards">' + cards.join('') + '</ul>'
    };
  }

  function subjectView(subject) {
    var name = subject.name[lang];
    return {
      title: name + ' — IZIZOV EDU',
      html: breadcrumbs([{ text: name }]) +
        '<h1>' + esc(name) + '</h1><ul class="grid tiles">' +
        classCodes(subject).map(function (code) {
          return classTile(code, href(subject.id, code));
        }).join('') +
        '</ul>'
    };
  }

  // Номер урока может различаться в КТП и КТЖ.
  function lessonOf(task) {
    return typeof task.lesson === 'object' ? task.lesson[lang] : task.lesson;
  }

  function taskList(subject, code) {
    var tasks = IZ.TASKS.filter(function (task) {
      return task.subject === subject.id && task.cls === code && task.langs.indexOf(lang) !== -1;
    }).sort(function (a, b) {
      return lessonOf(a) - lessonOf(b) || a.slug.localeCompare(b.slug);
    });

    if (!tasks.length) {
      if (gameGroups(subject, code).length) return '';
      return '<div class="empty"><h2>' + esc(t('emptyTitle')) + '</h2><p>' + esc(t('emptyText')) + '</p></div>';
    }

    var html = '';
    var lesson = null;
    tasks.forEach(function (task) {
      if (lessonOf(task) !== lesson) {
        if (lesson !== null) html += '</ul>';
        lesson = lessonOf(task);
        html += '<h2>' + esc(t('lessonN', { n: lesson })) + '</h2><ul class="grid tiles">';
      }
      var url = ['tasks', task.subject, task.cls,
        'lesson-' + ('00' + lessonOf(task)).slice(-3), lang, task.slug, ''].join('/');
      html += '<li><a class="tile" href="' + url + '">' +
        '<span class="tile-title">' + esc(task.title[lang]) + '</span>' +
        '<span class="tile-note">' + esc(IZ.i18n[lang].types[task.type] || '') + '</span></a></li>';
    });
    return html + '</ul>';
  }

  // Учебные игры (IZIZOV Games): отдельные от уроков КТП, сгруппированы по темам.
  function gameGroups(subject, code) {
    return (IZ.GAMES || []).filter(function (group) {
      return group.subject === subject.id && group.cls === code &&
        group.games.some(function (game) { return game.langs.indexOf(lang) !== -1; });
    });
  }

  function gameList(subject, code) {
    var groups = gameGroups(subject, code);
    if (!groups.length) return '';
    return '<h2>' + esc(t('gamesTitle')) + '</h2>' + groups.map(function (group) {
      return '<h3 class="topic-heading">' + esc(group.topicTitle[lang]) + '</h3><ul class="grid tiles">' +
        group.games.filter(function (game) { return game.langs.indexOf(lang) !== -1; }).map(function (game) {
          var url = ['games', subject.id, code, group.topic, lang, game.slug, ''].join('/');
          return '<li><a class="tile" href="' + url + '">' +
            '<span class="tile-title">' + esc(game.title[lang]) + '</span>' +
            '<span class="tile-note">' + esc(IZ.i18n[lang].games.kinds[game.type] || '') + '</span></a></li>';
        }).join('') + '</ul>';
    }).join('');
  }

  function classView(subject, code) {
    var name = subject.name[lang];
    var label = classLabel(code);
    return {
      title: name + ', ' + label + ' — IZIZOV EDU',
      html: breadcrumbs([{ text: name, url: href(subject.id) }, { text: label }]) +
        '<h1>' + esc(name) + '. ' + esc(label) + '</h1>' +
        taskList(subject, code) + '<div id="class-games">' + gameList(subject, code) + '</div>' +
        '<p><a class="btn" href="' + href(subject.id) + '">' + esc(t('otherClasses')) + '</a></p>'
    };
  }

  function notFoundView() {
    return {
      title: t('notFoundTitle') + ' — IZIZOV EDU',
      html: '<div class="empty"><h1>' + esc(t('notFoundTitle')) + '</h1><p>' + esc(t('notFoundText')) + '</p>' +
        '<a class="btn btn-primary" href="' + href() + '">' + esc(t('home')) + '</a></div>'
    };
  }

  function parseHash() {
    return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  }

  function resolve(parts) {
    if (!parts.length) return homeView();
    if (parts[0] === 'class' && parts.length === 2) {
      var grade = Number(parts[1]);
      return allGrades().indexOf(grade) !== -1 ? gradeView(grade) : notFoundView();
    }
    var subject = findSubject(parts[0]);
    if (!subject || parts.length > 2) return notFoundView();
    if (parts.length === 1) return subjectView(subject);
    return classCodes(subject).indexOf(parts[1]) !== -1 ? classView(subject, parts[1]) : notFoundView();
  }

  function render() {
    var parts = parseHash();
    if (LANGS.indexOf(parts[0]) !== -1) {
      lang = parts.shift();
      saveLang(lang);
    } else {
      lang = savedLang();
    }

    var view = resolve(parts);
    document.documentElement.lang = IZ.i18n[lang].htmlLang;
    document.title = view.title;
    main.innerHTML = view.html;
    document.getElementById('logo').href = href();
    document.getElementById('skip').textContent = t('skip');
    document.getElementById('footer').textContent = t('footer');
    document.querySelectorAll('.lang-switch button').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    });
  }

  function switchLang(next) {
    if (next === lang) return;
    var parts = parseHash();
    if (LANGS.indexOf(parts[0]) !== -1) parts.shift();
    location.hash = '#/' + [next].concat(parts).join('/');
  }

  document.addEventListener('click', function (event) {
    var langButton = event.target.closest('button[data-lang]');
    if (langButton) { switchLang(langButton.dataset.lang); return; }

    var scrollButton = event.target.closest('[data-scroll]');
    if (scrollButton) {
      document.getElementById(scrollButton.dataset.scroll).scrollIntoView({ behavior: 'smooth' });
      return;
    }

    // «Перейти к содержимому» не должно менять адрес раздела.
    if (event.target.closest('#skip')) {
      event.preventDefault();
      main.focus();
    }
  });

  var currentPath = parseHash().slice(1).join('/');
  window.addEventListener('hashchange', function () {
    var path = parseHash().slice(1).join('/');
    render();
    // При смене только языка остаёмся на том же месте страницы.
    if (path !== currentPath) {
      window.scrollTo(0, 0);
      main.focus({ preventScroll: true });
    }
    currentPath = path;
  });

  render();

  // Темы из JSON дополняют встроенный каталог, сохраняя прежние ссылки и порядок.
  fetch('games/catalog.json').then(function (response) {
    return response.ok ? response.json() : [];
  }).then(function (groups) {
    if (!Array.isArray(groups)) return;
    IZ.GAMES = (IZ.GAMES || []).slice();
    groups.forEach(function (entry) {
      var index = IZ.GAMES.findIndex(function (group) {
        return group.subject === entry.subject && group.cls === entry.cls && group.topic === entry.topic;
      });
      if (index === -1) { IZ.GAMES.push(entry); return; }
      var current = IZ.GAMES[index];
      var slugs = new Set(current.games.map(function (game) { return game.slug; }));
      IZ.GAMES[index] = Object.assign({}, current, {
        games: current.games.concat(entry.games.filter(function (game) { return !slugs.has(game.slug); }))
      });
    });
    var list = document.getElementById('class-games');
    if (list) {
      var parts = parseHash();
      if (LANGS.indexOf(parts[0]) !== -1) parts.shift();
      var subject = findSubject(parts[0]);
      if (subject) list.innerHTML = gameList(subject, parts[1]);
    }
  }).catch(function () { /* Встроенный каталог уже доступен. */ });
})();
