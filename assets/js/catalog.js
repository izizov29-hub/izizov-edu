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
IZ.TASKS = [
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
