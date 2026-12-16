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
    // MORE
  };
  let rows = [],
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
            "Измените условия и дождитесь измерения.",
            "Шарттарды өзгертіп, өлшеуді күтіңіз.",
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
