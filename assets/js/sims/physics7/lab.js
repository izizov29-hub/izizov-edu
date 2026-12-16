// A trial freezes the apparatus settings. Only the student fills the cells.
function Lab7(n, T, params, clock) {
  const fmt = Scenes7.fmt;
  const definitions = {
    36: () => ({
      kit: T(
        "Два открытых сосуда, линейка, вода, масло и раствор соли.",
        "Екі ашық ыдыс, сызғыш, су, май және тұз ерітіндісі.",
      ),
      steps: T(
        "Сравните одинаковые жидкости в двух формах сосудов при одном h₁. В третьем опыте выберите разные плотности. Снимите h₁ и h₂ от отметки 0 с точностью 0,001 м. Рассчитайте p = ρ₁gh₁.",
        "Бірдей сұйықты екі түрлі пішінде, бірдей h₁ биіктігінде салыстырыңыз. Үшінші тәжірибеде әртүрлі тығыздық таңдаңыз. Нөлден бастап h₁ және h₂ мәндерін 0,001 м дәлдікпен өлшеңіз. p = ρ₁gh₁ мәнін есептеңіз.",
      ),
      blocked: (p, t) => t < 0.6,
      cols: ["h₁, м", "h₂, м", "p, Па"],
      target: (p) => [p.h, (p.a * p.h) / p.b, p.a * p.h * 10],
      tol: [0.0005, 0.00051, 0.5],
      summary: (p) =>
        T(
          ["Одинаковые", "Шире справа", "Шире слева"][p.shape],
          ["Бірдей", "Оң жағы кең", "Сол жағы кең"][p.shape],
        ) +
        " · ρ₁ / ρ₂ = " +
        p.a +
        " / " +
        p.b +
        " кг/м³",
      plan: (ps) =>
        ps.some((p) => p.a !== p.b) &&
        ps.some(
          (p) =>
            p.a === p.b &&
            ps.some((q) => q.a === q.b && q.shape !== p.shape && q.h === p.h),
        ),
      question: T(
        "Какой прибор использует равенство уровней?",
        "Қай құрал деңгейлердің теңдігін пайдаланады?",
      ),
      answers: T(
        ["Пружинные весы", "Водяной уровень", "Секундомер"],
        ["Серіппелі таразы", "Су деңгейөлшегіш", "Секундомер"],
      ),
      correct: 1,
      conclusion: T(
        "Как влияют форма сосуда и плотность на высоту столба? Приведите пример с числами.",
        "Ыдыс пішіні мен тығыздық баған биіктігіне қалай әсер етеді? Сандық мысал келтіріңіз.",
      ),
    }),
    41: () => ({
      kit: T(
        "Динамометр, набор тел одинаковой массы, сосуд с жидкостью.",
        "Динамометр, массалары бірдей денелер жиыны, сұйық құйылған ыдыс.",
      ),
      steps: T(
        "Выберите плотность и объём. Снимите P₁ в воздухе. Переключите прибор на жидкость, снимите P₂ и добавьте опыт. Вычислите Fₐ. Повторите для трёх разных объёмов при одной плотности. Нанесите точки и подберите наклон прямой.",
        "Тығыздық пен көлемді таңдаңыз. Ауадағы P₁ мәнін жазыңыз. Құралды сұйыққа ауыстырып, P₂ мәнін оқыңыз да, тәжірибені қосыңыз. Fₐ мәнін есептеңіз. Бірдей тығыздықта үш түрлі көлем үшін қайталаңыз. Нүктелерді белгілеп, түзудің көлбеулігін таңдаңыз.",
      ),
      cols: ["P₁, Н", "P₂, Н", "Fₐ, Н"],
      target: (p) => [20, 20 - p.rho * 10 * p.V, p.rho * 10 * p.V],
      tol: [0.05, 0.05, 0.05],
      summary: (p) => "ρ = " + p.rho + " кг/м³ · V = " + fmt(p.V) + " м³",
      plan: (ps) =>
        new Set(ps.map((p) => p.V)).size === 3 &&
        ps.every((p) => p.rho === ps[0].rho),
      blocked: (p, t) => !p.phase || t < 0.6,
      question: T(
        "Что показывает наклон графика Fₐ(V)?",
        "Fₐ(V) графигінің көлбеулігі нені көрсетеді?",
      ),
      answers: ["ρ", "V", "ρg"],
      correct: 2,
      graph(el, rows, num) {
        const points = rows
          .map((r) => [r.p.V, num(r.cells[2])])
          .filter(([x, y]) => Number.isFinite(y) && Math.abs(y) <= 100);
        el.innerHTML =
          "<label>" +
          T("Наклон прямой", "Түзудің көлбеулігі") +
          ' · <output></output><input id="slope" type="range" min="0" max="16000" step="100"></label><svg viewBox="0 0 600 266"></svg>';
        const range = el.querySelector("input");
        function plot() {
          el.querySelector("output").textContent = slope + " Н/м³";
          el.querySelector("svg").innerHTML = Scenes7.chart(
            [
              [
                [0, 0],
                [0.0012, 0.0012 * slope],
              ],
            ],
            "V · м³",
            "Fₐ · Н",
            points,
          );
        }
        range.value = slope;
        range.oninput = () => {
          slope = +range.value;
          plot();
        };
        plot();
      },
      conclusion: T(
        "Как изменяется Fₐ с объёмом? Укажите два измерения и сравните наклон с ρg.",
        "Көлемге байланысты Fₐ қалай өзгереді? Екі өлшем келтіріп, көлбеулікті ρg шамасымен салыстырыңыз.",
      ),
    }),
    42: () => ({
      kit: T(
        "Сосуд, куб объёмом 0,001 м³, индикатор массы.",
        "Ыдыс, көлемі 0,001 м³ текше, масса көрсеткіші.",
      ),
      steps: T(
        "Меняйте плотность куба или жидкости. Наблюдайте движение до остановки. Запишите массу и конечное положение, вычислите силу тяжести Fₜ = mg. Получите все три исхода.",
        "Текшенің немесе сұйықтың тығыздығын өзгертіңіз. Қозғалыс тоқтағанша бақылаңыз. Массасы мен соңғы орнын жазыңыз, Fₜ = mg ауырлық күшін есептеңіз. Үш жағдайдың бәрін алыңыз.",
      ),
      cols: ["m, кг", T("Итог", "Күйі"), "Fₜ, Н"],
      target: (p) => [p.d / 1000, Math.sign(p.d - p.rho) + 1, p.d / 100],
      tol: [0.001, 0, 0.01],
      options: T(["Поверхность", "В толще", "Дно"], ["Беті", "Ішінде", "Түбі"]),
      summary: (p) => "ρₜ / ρ = " + p.d + " / " + p.rho + " кг/м³",
      plan: (ps) => new Set(ps.map((p) => Math.sign(p.d - p.rho))).size === 3,
      blocked: (p, t) => {
        let y = Physics7.models[42].depth(p, t);
        return p.d < p.rho ? y - p.d / p.rho >= 0.001 : p.d > p.rho && y < 3.5;
      },
      question: T(
        "Когда куб останется в толще жидкости после отпускания?",
        "Жібергеннен кейін текше қай кезде сұйық ішінде қалады?",
      ),
      answers: ["ρₜ > ρ", "ρₜ = ρ", "ρₜ < ρ"],
      correct: 1,
      conclusion: T(
        "Сформулируйте три условия плавания. Подтвердите одно из них измерениями.",
        "Жүзудің үш шартын тұжырымдаңыз. Біреуін өлшеулермен дәлелдеңіз.",
      ),
    }),
    // MORE
  };
  let slope = 6000,
    rows = [],
    answers = ["", ""],
    conclusion = "",
    score = null,
    box;
  const numeric = (s) =>
    /^[-+]?([0-9]+([.,][0-9]*)?|[.,][0-9]+)$/.test(s.trim())
      ? Number(s.replace(",", "."))
      : NaN;
  const select = (opts, value, attr) =>
    `<select ${attr}><option value="">—</option>${opts.map((s, i) => `<option value="${i}" ${String(i) === value ? "selected" : ""}>${s}</option>`).join("")}</select>`;
  function grade(c) {
    const full = rows.length === 3;
    const checks = rows.map(({ p, cells }) =>
      c
        .target(p)
        .map((x, j) => Math.abs(numeric(cells[j]) - x) <= c.tol[j] + 1e-9),
    );
    const passed = (j) => full && checks.every((r) => r[j]);
    const points = [
      Number(answers[0] === "0") + Number(full && c.plan(rows.map((r) => r.p))),
      Number(passed(0)) + Number(passed(1)),
      passed(2) ? 2 : 0,
      answers[1] === String(c.correct) ? 2 : 0,
    ];
    return { checks, points };
  }
  function render() {
    let c = definitions[n](),
      safe = T(
        [
          "Установить приборы устойчиво, вытереть пролитую жидкость",
          "Переносить наполненный сосуд за край",
        ],
        [
          "Құралдарды орнықты қойып, төгілген сұйықты сүрту",
          "Толы ыдысты жиегінен көтеру",
        ],
      );
    let rubric = T(
      [
        "Безопасность и план трёх опытов (по 1)",
        "Два столбца наблюдений (по 1)",
        "Расчёт во всех опытах",
        "Контрольный вопрос",
      ],
      [
        "Қауіпсіздік және үш тәжірибе жоспары (1-ден)",
        "Бақылаудың екі бағаны (1-ден)",
        "Барлық тәжірибедегі есептеу",
        "Бақылау сұрағы",
      ],
    );
    box.innerHTML = `<h2>${T("Протокол исследования", "Зерттеу хаттамасы")}</h2><b>${T("Оборудование", "Құралдар")}</b><p>${c.kit}</p>
<label>${T("Как безопасно работать с приборами?", "Құралдармен қалай қауіпсіз жұмыс істеуге болады?")}${select(safe, answers[0], 'data-answer="0"')}</label>
<p>${c.steps}</p><p>${T("Настройте приборы, добавьте опыт и заполните строку. Повторите трижды.", "Құралдарды баптап, тәжірибе қосыңыз да, жолды толтырыңыз. Үш рет қайталаңыз.")}</p>
<button class="primary" id="record" ${rows.length >= 3 ? "disabled" : ""}>${T("Добавить опыт", "Тәжірибе қосу")} · ${rows.length}/3</button> <span role="status" id="notice"></span>
<table><thead><tr><th>№</th>${c.cols.map((s) => "<th>" + s + "</th>").join("")}<th>×</th></tr></thead><tbody>
${rows
  .map(
    ({ p, cells }, i) =>
      `<tr><td colspan="5">${i + 1}. ${c.summary(p)}</td></tr><tr><td>${i + 1}</td>${cells
        .map((s, j) => {
          const attr =
            'data-row="' +
            i +
            '" data-col="' +
            j +
            '" aria-label="' +
            (i + 1) +
            " · " +
            c.cols[j] +
            '"';
          return (
            "<td>" +
            (c.options && j === 1
              ? select(c.options, s, attr)
              : '<input maxlength="14" inputmode="decimal" ' + attr + ">") +
            "</td>"
          );
        })
        .join(
          "",
        )}<td><button aria-label="${T("Удалить", "Өшіру")}" data-delete="${i}">×</button></td></tr>`,
  )
  .join("")}
</tbody></table>
<div id="graph"></div>
<label>${c.question}${select(c.answers, answers[1], 'data-answer="1"')}</label>
<h3>${T("Вывод", "Қорытынды")}</h3>
<label>${c.conclusion}<textarea rows="3" maxlength="1200"></textarea></label>
<ul>${rubric.map((r, i) => `<li>${r} · <b data-points="${i}">–</b> / 2</li>`).join("")}<li>${T("Вывод оценивает учитель. Закономерность и пример из таблицы дают по 1 баллу.", "Қорытындыны мұғалім бағалайды. Заңдылық пен кестедегі мысалға 1 балдан беріледі.")}</li></ul>
<div class="opts"><button id="check" class="primary">${T("Проверить", "Тексеру")}</button><button id="again">${T("Начать заново", "Қайта бастау")}</button><strong role="status" id="score"></strong></div>`;
    box.querySelector("textarea").value = conclusion;
    box
      .querySelectorAll("input[data-row]")
      .forEach((e) => (e.value = rows[e.dataset.row].cells[e.dataset.col]));
    function feedback() {
      box.querySelectorAll("[data-row]").forEach((el) => {
        el.className = score
          ? score.checks[el.dataset.row][el.dataset.col]
            ? "right"
            : "wrong"
          : "";
        el.setAttribute("aria-invalid", el.className === "wrong");
      });
      box
        .querySelectorAll("[data-points]")
        .forEach(
          (el) =>
            (el.textContent = score ? score.points[el.dataset.points] : "–"),
        );
      box.querySelector("#score").textContent = score
        ? score.points.reduce((x, y) => x + y) +
          " / 8 + " +
          T("до 2 за вывод", "қорытындыға 2 балға дейін")
        : "";
      if (c.graph) c.graph(box.querySelector("#graph"), rows, numeric);
    }
    feedback();
    box.oninput = (e) => {
      let { answer, row, col } = e.target.dataset;
      if (e.target.tagName === "TEXTAREA") {
        conclusion = e.target.value;
        return;
      }
      if (row != null) rows[row].cells[col] = e.target.value;
      else if (answer != null) answers[answer] = e.target.value;
      else return;
      score = null;
      feedback();
    };
    box.onclick = (e) => {
      const b = e.target;
      if (b.id === "check") {
        score = grade(c);
        feedback();
        return;
      }
      if (b.id === "again") {
        slope = 6000;
        rows = [];
        answers = ["", ""];
        conclusion = "";
      } else if (b.dataset.delete != null) rows.splice(+b.dataset.delete, 1);
      else if (b.id === "record" && rows.length < 3) {
        let p = { ...params() };
        if (
          c.blocked?.(p, clock()) ||
          rows.some((r) => JSON.stringify(r.p) === JSON.stringify(p))
        ) {
          box.querySelector("#notice").textContent = T(
            "Проверьте, что условия отличаются от предыдущих. Дождитесь окончания измерения.",
            "Шарттардың алдыңғы тәжірибеден өзгеше екенін тексеріңіз. Өлшеу аяқталғанша күтіңіз.",
          );
          return;
        }
        rows.push({ p, cells: ["", "", ""] });
      } else return;
      score = null;
      render();
    };
  }
  return {
    mount(el) {
      box = el;
      render();
    },
  };
}
