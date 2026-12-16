/* Предметы, классы и реестр заданий. */
window.IZ = window.IZ || {};

// split: в 10–11 классах предмет делится на ЕМН и ОГН (по КТП).
IZ.subjects = [
  { id: 'digital-literacy', icon: '💻', grades: [2, 3, 4],
    name: { ru: 'Цифровая грамотность', kz: 'Цифрлық сауаттылық' } },
  { id: 'informatics', icon: '⌨️', grades: [5, 6, 7, 8, 9, 10, 11], split: true,
    name: { ru: 'Информатика', kz: 'Информатика' } },
  { id: 'physics', icon: '⚛️', grades: [7, 8, 9, 10, 11], split: true,
    name: { ru: 'Физика', kz: 'Физика' } },
  { id: 'math', icon: '➗', grades: [5, 6],
    name: { ru: 'Математика', kz: 'Математика' } },
  { id: 'algebra', icon: '📈', grades: [7, 8, 9, 10, 11], split: true,
    name: { ru: 'Алгебра', kz: 'Алгебра' } },
  { id: 'geometry', icon: '📐', grades: [7, 8, 9, 10, 11], split: true,
    name: { ru: 'Геометрия', kz: 'Геометрия' } }
];

/*
 * Реестр заданий. Пример записи:
 * { subject: 'physics', cls: '10-emn', lesson: 29, slug: 'quiz-01', type: 'quiz',
 *   title: { ru: '…', kz: '…' }, langs: ['ru', 'kz'] }
 * Папка задания: tasks/physics/10-emn/lesson-029/<язык>/quiz-01/
 * Если номера по КТП (ru) и КТЖ (kz) различаются: lesson: { ru: 24, kz: 25 }
 */
IZ.TASKS = [/* III • Physics 7 */
  {"subject":"physics","cls":"7","lesson":{"ru":32,"kz":32},"slug":"sim-01","type":"sim","title":{"ru":"Молекулярное строение твёрдых тел, жидкостей и газов","kz":"Қатты денелердің, сұйықтар мен газдардың молекулалық құрылысы"},"langs":["ru","kz"]},
  {"subject":"physics","cls":"7","lesson":{"ru":33,"kz":33},"slug":"sim-01","type":"sim","title":{"ru":"Давление твёрдых тел","kz":"Қатты денелердің қысымы"},"langs":["ru","kz"]},
  {"subject":"physics","cls":"7","lesson":{"ru":34,"kz":34},"slug":"sim-01","type":"sim","title":{"ru":"Давление в жидкостях и газах, закон Паскаля","kz":"Сұйықтар мен газдардағы қысым, Паскаль заңы"},"langs":["ru","kz"]},
  {"subject":"physics","cls":"7","lesson":{"ru":35,"kz":35},"slug":"sim-01","type":"sim","title":{"ru":"Гидростатическое давление. Практическая работа №8 «Решение задач по гидростатическому давлению»","kz":"Гидростатикалық қысым. №8 практикалық жұмыс «Гидростатикалық қысымға есептер шығару»"},"langs":["ru","kz"]},
  {"subject":"physics","cls":"7","lesson":{"ru":36,"kz":36},"slug":"lab-01","type":"lab","title":{"ru":"Сообщающиеся сосуды. Практическая работа №9 «Исследование расположения поверхностей одинаковых и разных жидкостей в сообщающихся сосудах любой формы»","kz":"Қатынас ыдыстар. №9 практикалық жұмыс «Пішіні әртүрлі қатынас ыдыстардағы бірдей және әртүрлі сұйықтар беттерінің орналасуын зерттеу»"},"langs":["ru","kz"]},
  {"subject":"physics","cls":"7","lesson":{"ru":37,"kz":37},"slug":"sim-01","type":"sim","title":{"ru":"Гидравлическая машина","kz":"Гидравликалық машина"},"langs":["ru","kz"]},
  {"subject":"physics","cls":"7","lesson":{"ru":38,"kz":38},"slug":"sim-01","type":"sim","title":{"ru":"Атмосферное давление, измерение атмосферного давления","kz":"Атмосфералық қысым, атмосфералық қысымды өлшеу"},"langs":["ru","kz"]},
  {"subject":"physics","cls":"7","lesson":{"ru":39,"kz":39},"slug":"sim-01","type":"sim","title":{"ru":"Манометры, насосы","kz":"Манометрлер, сорғылар"},"langs":["ru","kz"]},
  {"subject":"physics","cls":"7","lesson":{"ru":40,"kz":40},"slug":"sim-01","type":"sim","title":{"ru":"Выталкивающая сила","kz":"Кері итеруші күш"},"langs":["ru","kz"]},
  {"subject":"physics","cls":"7","lesson":{"ru":41,"kz":41},"slug":"lab-01","type":"lab","title":{"ru":"Лабораторная работа №6. «Изучение закона Архимеда»","kz":"№6 зертханалық жұмыс. «Архимед заңын зерттеу»"},"langs":["ru","kz"]},
  {"subject":"physics","cls":"7","lesson":{"ru":42,"kz":42},"slug":"lab-01","type":"lab","title":{"ru":"Лабораторная работа №7. «Определение условия плавания»","kz":"№7 зертханалық жұмыс. «Жүзу шартын анықтау»"},"langs":["ru","kz"]},
  {"subject":"physics","cls":"7","lesson":{"ru":44,"kz":44},"slug":"sim-01","type":"sim","title":{"ru":"Механическая работа","kz":"Механикалық жұмыс"},"langs":["ru","kz"]},
  {"subject":"physics","cls":"7","lesson":{"ru":45,"kz":45},"slug":"sim-01","type":"sim","title":{"ru":"Мощность","kz":"Қуат"},"langs":["ru","kz"]},
  {"subject":"physics","cls":"7","lesson":{"ru":47,"kz":47},"slug":"sim-01","type":"sim","title":{"ru":"Сравнение работы силы тяжести и силы трения","kz":"Ауырлық күші мен үйкеліс күшінің жұмыстарын салыстыру"},"langs":["ru","kz"]},
/* End III */

  { subject: 'physics', cls: '7', lesson: { ru: 33, kz: 34 }, slug: 'quiz-01', type: 'quiz',
    title: { ru: 'Давление твёрдых тел', kz: 'Қатты денелердің қысымы' }, langs: ['ru', 'kz'] },
  { subject: 'physics', cls: '7', lesson: { ru: 35, kz: 36 }, slug: 'quiz-01', type: 'quiz',
    title: { ru: 'Гидростатическое давление', kz: 'Гидростатикалық қысым' }, langs: ['ru', 'kz'] },
  { subject: 'physics', cls: '7', lesson: { ru: 37, kz: 38 }, slug: 'quiz-01', type: 'quiz',
    title: { ru: 'Гидравлическая машина', kz: 'Гидравликалық машина' }, langs: ['ru', 'kz'] },
  { subject: 'physics', cls: '7', lesson: { ru: 41, kz: 42 }, slug: 'quiz-01', type: 'quiz',
    title: { ru: 'Закон Архимеда', kz: 'Архимед заңы' }, langs: ['ru', 'kz'] },
  { subject: 'physics', cls: '7', lesson: { ru: 43, kz: 44 }, slug: 'quiz-01', type: 'quiz',
    title: { ru: 'Обобщение раздела «Давление»', kz: '«Қысым» бөлімін қайталау' }, langs: ['ru', 'kz'] },
  { subject: 'physics', cls: '7', lesson: { ru: 44, kz: 45 }, slug: 'quiz-01', type: 'quiz',
    title: { ru: 'Механическая работа', kz: 'Механикалық жұмыс' }, langs: ['ru', 'kz'] },
  { subject: 'physics', cls: '7', lesson: { ru: 46, kz: 47 }, slug: 'quiz-01', type: 'quiz',
    title: { ru: 'Мощность. Решение задач', kz: 'Қуат. Есептер шығару' }, langs: ['ru', 'kz'] },
  { subject: 'physics', cls: '7', lesson: { ru: 49, kz: 50 }, slug: 'quiz-01', type: 'quiz',
    title: { ru: 'Обобщение раздела «Работа и мощность»', kz: '«Жұмыс және қуат» бөлімін қайталау' }, langs: ['ru', 'kz'] },
  { subject: 'physics', cls: '7', lesson: { ru: 24, kz: 25 }, slug: 'quiz-01', type: 'quiz',
    title: { ru: 'Деформация. Сила упругости. Закон Гука', kz: 'Деформация. Серпімділік күші. Гук заңы' },
    langs: ['ru', 'kz'] },
  { subject: 'physics', cls: '7', lesson: { ru: 25, kz: 26 }, slug: 'lab-01', type: 'lab',
    title: { ru: 'Лабораторная работа №4. Изучение упругих деформаций', kz: '№4 зертханалық жұмыс. Серпімді деформацияларды зерттеу' },
    langs: ['ru', 'kz'] },
  { subject: 'physics', cls: '7', lesson: { ru: 26, kz: 27 }, slug: 'sim-01', type: 'sim',
    title: { ru: 'Сила трения. Интерактивная симуляция', kz: 'Үйкеліс күші. Интерактивті симуляция' },
    langs: ['ru', 'kz'] }
];

/*
 * Реестр учебных игр (IZIZOV Games). Содержание игр лежит в game.json, здесь — только запись для каталога.
 * Папка игры: games/<предмет>/<класс>/<тема>/<язык>/<slug>/ (тема не привязана к номеру урока КТП).
 * type — механика: assets/js/games/<type>.js. Добавление темы или игры не требует изменения кода движка.
 */
IZ.GAMES = [
  { subject: 'physics', cls: '7', topic: 'quantities',
    topicTitle: { ru: 'Физические величины и единицы измерения', kz: 'Физикалық шамалар және өлшем бірліктері' },
    games: [
      { slug: 'match-01', type: 'match', langs: ['ru', 'kz'],
        title: { ru: 'Найди пару: физические величины и единицы', kz: 'Жұпты тап: физикалық шамалар және бірліктер' } },
      { slug: 'classify-01', type: 'classify', langs: ['ru', 'kz'],
        title: { ru: 'Классификация: скалярные и векторные величины', kz: 'Жіктеу: скалярлық және векторлық шамалар' } },
      { slug: 'jeopardy-01', type: 'jeopardy', langs: ['ru', 'kz'],
        title: { ru: 'Своя игра: физические величины и измерения', kz: 'Өз ойын: физикалық шамалар және өлшемдер' } },
      { slug: 'pole-01', type: 'pole', langs: ['ru', 'kz'],
        title: { ru: 'Поле чудес: физические величины и измерения', kz: 'Ғажайып алаңы: физикалық шамалар және өлшеулер' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'interaction',
    topicTitle: { ru: 'Взаимодействие тел', kz: 'Денелердің әрекеттесуі' },
    games: [
      { slug: 'match-01', type: 'match', langs: ['ru', 'kz'],
        title: { ru: 'Найди пару: взаимодействие тел', kz: 'Жұпты тап: денелердің әрекеттесуі' } },
      { slug: 'classify-01', type: 'classify', langs: ['ru', 'kz'],
        title: { ru: 'Классификация: силы вокруг нас', kz: 'Жіктеу: айналамыздағы күштер' } },
      { slug: 'jeopardy-01', type: 'jeopardy', langs: ['ru', 'kz'],
        title: { ru: 'Своя игра: взаимодействие тел', kz: 'Өз ойын: денелердің әрекеттесуі' } },
      { slug: 'pole-01', type: 'pole', langs: ['ru', 'kz'],
        title: { ru: 'Поле чудес: взаимодействие тел', kz: 'Ғажайып алаңы: денелердің әрекеттесуі' } }
    ] },
  { subject: 'physics', cls: '8', topic: 'thermo-electrostatics',
    topicTitle: { ru: 'Основы термодинамики и электростатики', kz: 'Термодинамика және электростатика негіздері' },
    games: [
      { slug: 'match-01', type: 'match', langs: ['ru', 'kz'],
        title: { ru: 'Найди пару: термодинамика и электростатика', kz: 'Жұпты тап: термодинамика және электростатика' } },
      { slug: 'classify-01', type: 'classify', langs: ['ru', 'kz'],
        title: { ru: 'Классификация: термодинамика или электростатика', kz: 'Жіктеу: термодинамика немесе электростатика' } },
      { slug: 'jeopardy-01', type: 'jeopardy', langs: ['ru', 'kz'],
        title: { ru: 'Своя игра: термодинамика и электростатика', kz: 'Өз ойын: термодинамика және электростатика' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'density',
    topicTitle: { ru: 'Плотность вещества', kz: 'Заттың тығыздығы' },
    games: [
      { slug: 'wheel-01', type: 'wheel', langs: ['ru', 'kz'],
        title: { ru: 'Колесо знаний: плотность вещества', kz: 'Білім дөңгелегі: заттың тығыздығы' } },
      { slug: 'memory-01', type: 'memory', langs: ['ru', 'kz'],
        title: { ru: 'Мемори: плотность вещества', kz: 'Мемори: заттың тығыздығы' } },
      { slug: 'crossword-01', type: 'crossword', langs: ['ru', 'kz'],
        title: { ru: 'Кроссворд: плотность вещества', kz: 'Кроссворд: заттың тығыздығы' } },
      { slug: 'pole-01', type: 'pole', langs: ['ru', 'kz'],
        title: { ru: 'Поле чудес: масса и плотность вещества', kz: 'Ғажайып алаңы: масса және заттың тығыздығы' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'forces',
    topicTitle: { ru: 'Взаимодействие тел. Виды сил', kz: 'Денелердің әрекеттесуі. Күш түрлері' },
    games: [
      { slug: 'wheel-01', type: 'wheel', langs: ['ru', 'kz'],
        title: { ru: 'Колесо знаний: виды сил', kz: 'Білім дөңгелегі: күш түрлері' } },
      { slug: 'memory-01', type: 'memory', langs: ['ru', 'kz'],
        title: { ru: 'Мемори: виды сил', kz: 'Мемори: күш түрлері' } },
      { slug: 'crossword-01', type: 'crossword', langs: ['ru', 'kz'],
        title: { ru: 'Кроссворд: виды сил', kz: 'Кроссворд: күш түрлері' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'review-q2',
    topicTitle: { ru: 'Обобщающее повторение II четверти', kz: 'II тоқсан материалын жалпылап қайталау' },
    games: [
      { slug: 'wheel-01', type: 'wheel', langs: ['ru', 'kz'],
        title: { ru: 'Колесо знаний: повторение II четверти', kz: 'Білім дөңгелегі: II тоқсанды қайталау' } },
      { slug: 'memory-01', type: 'memory', langs: ['ru', 'kz'],
        title: { ru: 'Мемори: повторение II четверти', kz: 'Мемори: II тоқсанды қайталау' } },
      { slug: 'crossword-01', type: 'crossword', langs: ['ru', 'kz'],
        title: { ru: 'Кроссворд: повторение II четверти', kz: 'Кроссворд: II тоқсанды қайталау' } },
      { slug: 'pole-01', type: 'pole', langs: ['ru', 'kz'],
        title: { ru: 'Поле чудес: повторение II четверти', kz: 'Ғажайып алаңы: II тоқсанды қайталау' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'motion',
    topicTitle: { ru: 'Механическое движение', kz: 'Механикалық қозғалыс' },
    games: [
      { slug: 'pole-01', type: 'pole', langs: ['ru', 'kz'],
        title: { ru: 'Поле чудес: механическое движение', kz: 'Ғажайып алаңы: механикалық қозғалыс' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'gravity',
    topicTitle: { ru: 'Сила тяжести', kz: 'Ауырлық күші' },
    games: [
      { slug: 'pole-01', type: 'pole', langs: ['ru', 'kz'],
        title: { ru: 'Поле чудес: сила тяжести', kz: 'Ғажайып алаңы: ауырлық күші' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'elasticity',
    topicTitle: { ru: 'Сила упругости. Закон Гука', kz: 'Серпімділік күші. Гук заңы' },
    games: [
      { slug: 'pole-01', type: 'pole', langs: ['ru', 'kz'],
        title: { ru: 'Поле чудес: сила упругости. Закон Гука', kz: 'Ғажайып алаңы: серпімділік күші. Гук заңы' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'friction',
    topicTitle: { ru: 'Сила трения', kz: 'Үйкеліс күші' },
    games: [
      { slug: 'pole-01', type: 'pole', langs: ['ru', 'kz'],
        title: { ru: 'Поле чудес: сила трения', kz: 'Ғажайып алаңы: үйкеліс күші' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'molecular',
    topicTitle: { ru: 'Молекулярное строение твёрдых тел, жидкостей и газов', kz: 'Қатты денелердің, сұйықтардың және газдардың молекулалық құрылысы' },
    games: [
      { slug: 'classify-01', type: 'classify', langs: ['ru', 'kz'],
        title: { ru: 'Классификация: твёрдые тела, жидкости и газы', kz: 'Жіктеу: қатты денелер, сұйықтар және газдар' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'pascal',
    topicTitle: { ru: 'Давление в жидкостях и газах. Закон Паскаля', kz: 'Сұйықтар мен газдардағы қысым. Паскаль заңы' },
    games: [
      { slug: 'match-01', type: 'match', langs: ['ru', 'kz'],
        title: { ru: 'Найди пару: давление в жидкостях и газах', kz: 'Жұпты тап: сұйықтар мен газдардағы қысым' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'atmosphere',
    topicTitle: { ru: 'Атмосферное давление', kz: 'Атмосфералық қысым' },
    games: [
      { slug: 'wheel-01', type: 'wheel', langs: ['ru', 'kz'],
        title: { ru: 'Колесо знаний: атмосферное давление', kz: 'Білім дөңгелегі: атмосфералық қысым' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'manometers',
    topicTitle: { ru: 'Манометры и насосы', kz: 'Манометрлер және сорғылар' },
    games: [
      { slug: 'match-01', type: 'match', langs: ['ru', 'kz'],
        title: { ru: 'Найди пару: манометры и насосы', kz: 'Жұпты тап: манометрлер және сорғылар' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'pressure-review',
    topicTitle: { ru: 'Обобщение раздела «Давление»', kz: '«Қысым» бөлімін қорытындылау' },
    games: [
      { slug: 'jeopardy-01', type: 'jeopardy', langs: ['ru', 'kz'],
        title: { ru: 'Своя игра: давление', kz: 'Өз ойын: қысым' } },
      { slug: 'pole-01', type: 'pole', langs: ['ru', 'kz'],
        title: { ru: 'Поле чудес: давление', kz: 'Ғажайып алаңы: қысым' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'power',
    topicTitle: { ru: 'Мощность', kz: 'Қуат' },
    games: [
      { slug: 'match-01', type: 'match', langs: ['ru', 'kz'],
        title: { ru: 'Найди пару: мощность', kz: 'Жұпты тап: қуат' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'work-comparison',
    topicTitle: { ru: 'Сравнение работы силы тяжести и силы трения', kz: 'Ауырлық күші мен үйкеліс күші жұмысын салыстыру' },
    games: [
      { slug: 'classify-01', type: 'classify', langs: ['ru', 'kz'],
        title: { ru: 'Классификация: работа силы тяжести и силы трения', kz: 'Жіктеу: ауырлық күші мен үйкеліс күшінің жұмысы' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'work-power',
    topicTitle: { ru: 'Работа и мощность', kz: 'Жұмыс және қуат' },
    games: [
      { slug: 'wheel-01', type: 'wheel', langs: ['ru', 'kz'],
        title: { ru: 'Колесо знаний: работа и мощность', kz: 'Білім дөңгелегі: жұмыс және қуат' } }
    ] },
  { subject: 'physics', cls: '7', topic: 'review-q3',
    topicTitle: { ru: 'Обобщающее повторение III четверти', kz: 'III тоқсанды жалпылай қайталау' },
    games: [
      { slug: 'jeopardy-01', type: 'jeopardy', langs: ['ru', 'kz'],
        title: { ru: 'Своя игра: повторение III четверти', kz: 'Өз ойын: III тоқсанды қайталау' } },
      { slug: 'memory-01', type: 'memory', langs: ['ru', 'kz'],
        title: { ru: 'Мемори: давление, работа и мощность', kz: 'Мемори: қысым, жұмыс және қуат' } },
      { slug: 'crossword-01', type: 'crossword', langs: ['ru', 'kz'],
        title: { ru: 'Кроссворд: давление, работа и мощность', kz: 'Кроссворд: қысым, жұмыс және қуат' } },
      { slug: 'pole-01', type: 'pole', langs: ['ru', 'kz'],
        title: { ru: 'Поле чудес: повторение III четверти', kz: 'Ғажайып алаңы: III тоқсанды қайталау' } },
      { slug: 'formula-01', type: 'formula', langs: ['ru', 'kz'],
        title: { ru: 'Собери формулу: давление, работа и мощность', kz: 'Формуланы құрастыр: қысым, жұмыс және қуат' } }
    ] }
];
