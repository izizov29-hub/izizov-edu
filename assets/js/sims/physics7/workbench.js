(async function () {
  "use strict";
  const $ = (q) => document.querySelector(q),
    root = $("main"),
    kind = document.body.dataset.kind,
    lab = kind === "lab";
  const load = async (path) => {
    const r = await fetch(path + kind + ".json");
    if (!r.ok) throw Error(r.status);
    return r.json();
  };
  let data = await load("./"),
    n = data.lesson,
    m = Physics7.models[n],
    p = Physics7.defaults(m);
  let time = 0,
    last = 0,
    speed = 1,
    playing = true,
    demo = false,
    vectors = true,
    numbers = true,
    sweep = false,
    phase = 0;
  const fmt = Scenes7.fmt,
    T = (ru, kz) => (data.lang === "ru" ? ru : kz);
  const book = lab
    ? Lab7(
        n,
        T,
        () => p,
        () => time,
      )
    : null;
  function render() {
    const {
      lang,
      title,
      goal,
      formula,
      theory,
      labels: L,
      objectives,
      tasks,
      assumptions,
    } = data;
    document.documentElement.lang = T("ru", "kk");
    document.title = title + " · IZIZOV EDU";
    document.body.classList.toggle("board", demo);
    root.innerHTML = `<header><a class="wordmark" href="../../../../../../#/${lang}/physics/7"><img width="36" height="36" src="../../../../../../assets/img/favicon.svg" alt="">IZIZOV <b>EDU</b></a>
<div class="switch">${["ru", "kz"].map((l) => `<button data-lang="${l}" aria-pressed="${l === lang}">${l.toUpperCase()}</button>`).join("")}</div></header>
<div class="meta">${T("Физика · 7 класс · III четверть · Урок", "Физика · 7-сынып · III тоқсан · Сабақ")} ${n} &nbsp; / &nbsp; IZIZOV EDU ${lab ? "Lab" : "Simulator"}</div>
<h1>${title}</h1><p class="lead">${goal}</p>
<nav><button id="demo" aria-pressed="${demo}">${demo ? T("К самостоятельной работе", "Өздік жұмысқа оралу") : T("Демонстрация учителя", "Мұғалім көрсетілімі")}</button>
<button id="full">⛶ &nbsp;${T("Полный экран", "Толық экран")}</button></nav>
<section class="bench">
<div class="stage"><div class="screen"><svg id="scene" role="img" aria-label="${title}" viewBox="0 0 600 340">${Scenes7.defs}<g id="drawing"></g></svg></div>
<div id="results"></div>
<div class="tools"><button id="play" class="primary"></button><button id="reset">↺ ${T("Сброс", "Қалпына келтіру")}</button>
<select id="speed" aria-label="${T("Скорость", "Жылдамдық")}">${[0.25, 0.5, 1, 2].map((s) => `<option value="${s}" ${s === speed ? "selected" : ""}>${fmt(s)}×</option>`).join("")}</select></div>
</div>
<aside><h2>${T("Параметры", "Параметрлер")}</h2>
${Object.entries(m.controls)
  .map(
    ([
      k,
      [min, max, step, , unit],
    ]) => `<label>${L[k]} <output id="o-${k}"></output>
${
  unit === null
    ? `<select data-k="${k}">${L.options
        .split(";")
        .map((s, i) => `<option value="${i}">${s}</option>`)
        .join("")}</select>`
    : `<input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}">`
}</label>`,
  )
  .join("")}
<div class="formula">${formula}</div>
<div class="opts">${m.sweep && !lab ? `<button id="sweep" aria-pressed="${sweep}">${T("Автоизменение", "Автоматты өзгерту")} · ${m.sweep === "dp" ? "Δp" : m.sweep}</button>` : ""}
<button ${n === 32 ? "hidden" : ""} id="vec" aria-pressed="${vectors}">${n === 36 ? T("Линия отсчёта", "Санақ сызығы") : T("Стрелки", "Көрсеткілер")}</button><button ${lab && !demo ? "hidden" : ""} id="num" aria-pressed="${numbers}">${T("Показания", "Көрсеткіштер")}</button></div></aside></section>
${lab && !demo ? '<section id="book"></section>' : ""}
<section class="notes"><div><h2>${demo ? T("Сценарии показа", "Көрсету үлгілері") : T("Исследуйте", "Зерттеңіз")}</h2>
${tasks.map(({ text }, i) => `<article>${text}<button data-preset="${i}">${T("Настроить опыт", "Тәжірибені баптау")} ${i + 1}</button></article>`).join("")}</div>
<div><h2>${T("Как это работает", "Жұмыс істеу принципі")}</h2><p>${theory}</p><p class="small">${assumptions}</p>
${m.plot ? '<svg id="plot" viewBox="0 0 600 266"></svg>' : ""}</div></section>
<details><summary>${T("Цели обучения и управление", "Оқу мақсаттары және басқару")}</summary>${objectives.map((s) => "<p>" + s + "</p>").join("")}<p>${T("Выберите опыт. Меняйте по одному параметру и сравнивайте показания. Кнопка паузы останавливает время. Сброс возвращает начальные условия.", "Тәжірибені таңдаңыз. Бір параметрді өзгертіп, көрсеткіштерді салыстырыңыз. Кідірту уақытты тоқтатады. Қалпына келтіру бастапқы шарттарды қайтарады.")}</p></details>
<footer>${T("Учитель: Изизов Я.", "Мұғалім: Изизов Я.")}</footer>`;
    fullText();
    if (lab && !demo) book.mount($("#book"));
    sync();
  }
  function sync() {
    const L = data.labels;
    document.querySelectorAll("[data-k]").forEach((el) => {
      let k = el.dataset.k,
        unit = m.controls[k][4];
      el.value = p[k];
      el.disabled = n === 34 && k === "h" && p.phase === 1;
      $("#o-" + k).textContent = unit === null ? "" : fmt(p[k]) + " " + unit;
    });
    $("#play").textContent = playing
      ? T("Ⅱ Пауза", "Ⅱ Кідірту")
      : T("▶ Запуск", "▶ Іске қосу");
    if (m.plot) {
      const [x, ...ys] = m.plot,
        [a, b] = m.controls[x];
      const curves = ys.map((y) =>
        Array.from({ length: 101 }, (_, i) => {
          let u = a + ((b - a) * i) / 100;
          return [u, m.values({ ...p, [x]: u }, time)[y]];
        }),
      );
      $("#plot").innerHTML = Scenes7.chart(
        curves,
        (x === "dp" ? "Δp" : x) + " · " + m.controls[x][4],
        ys.join(" / ") + " · " + m.units[ys[0]],
        ys.map((y) => [p[x], m.values(p, time)[y]]),
      );
    }
    draw();
  }
  function draw() {
    let v = m.values(p, time),
      L = data.labels;
    $("#drawing").innerHTML = Scenes7.draw(n, p, time, L, vectors);
    let results = $("#results"),
      status =
        n === 42 && !demo
          ? null
          : m.status
            ? m.status(p, time, L)
            : L.states?.split(";")[p.phase];
    if (n === 41 && p.phase && time < 0.6) status = T("Погружение…", "Батыру…");
    if (n === 36 && time < 0.6) status = T("Заполнение…", "Толтыру…");
    let html =
      (status ? "<strong>" + status + "</strong>" : "") +
      (numbers && (!lab || demo) && !([36, 41].includes(n) && time < 0.6)
        ? Object.entries(v)
            .map(
              ([k, x]) =>
                `<strong>${k} = ${fmt(Math.abs(x) > 1 ? +x.toFixed(2) : x)} ${m.units[k]}</strong>`,
            )
            .join("")
        : "");
    if (results.innerHTML !== html) results.innerHTML = html;
    results.hidden = !html;
  }
  function fullText() {
    $("#full").textContent =
      "⛶  " +
      (document.fullscreenElement || document.body.classList.contains("wide")
        ? T("Выйти из полного экрана", "Толық экраннан шығу")
        : T("Полный экран", "Толық экран"));
  }
  document.addEventListener("fullscreenchange", fullText);
  function stopSweep() {
    sweep = false;
    $("#sweep")?.setAttribute("aria-pressed", "false");
  }
  root.oninput = (e) => {
    let k = e.target.dataset.k;
    if (!k) return;
    stopSweep();
    p[k] = +e.target.value;
    time = !playing && (n === 36 || n === 41) ? 1 : 0;
    sync();
  };
  root.onchange = (e) => {
    if (e.target.id === "speed") speed = +e.target.value;
  };
  root.onclick = async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.lang && d.lang !== data.lang) {
      const dest = new URL(
        "../../" + d.lang + "/" + data.slug + "/",
        location.href,
      );
      const next = await load(dest.href);
      data = next;
      history.replaceState(null, "", dest.href);
      render();
      return;
    }
    if (d.preset !== undefined) {
      stopSweep();
      p = { ...Physics7.defaults(m), ...data.tasks[d.preset].preset };
      playing = true;
      time = 0;
      sync();
      $(".bench").scrollIntoView({ block: "nearest" });
      return;
    }
    switch (b.id) {
      case "demo":
        demo = !demo;
        render();
        break;
      case "full":
        try {
          if (document.fullscreenElement) await document.exitFullscreen();
          else if (document.documentElement.requestFullscreen)
            await document.documentElement.requestFullscreen();
          else throw Error();
        } catch {
          document.body.classList.toggle("wide");
        }
        fullText();
        break;
      case "reset":
        p = Physics7.defaults(m);
        time = 0;
        speed = 1;
        playing = numbers = vectors = true;
        sweep = false;
        render();
        break;
      case "play":
        playing = !playing;
        sync();
        break;
      case "sweep":
        sweep = !sweep;
        phase = 0;
        playing = true;
        b.setAttribute("aria-pressed", sweep);
        sync();
        break;
      case "vec":
        vectors = !vectors;
        b.setAttribute("aria-pressed", vectors);
        draw();
        break;
      case "num":
        numbers = !numbers;
        b.setAttribute("aria-pressed", numbers);
        draw();
        break;
    }
  };
  function frame(now) {
    let delta = Math.min((now - last) / 1000, 0.12) * speed;
    last = now;
    if (playing && !document.hidden) {
      time += delta;
      // Equilibrium diagrams only change when a setting changes or the automatic sweep runs.
      const moving =
        [32, 37, 39, 42, 44, 45, 47].includes(n) ||
        (n === 34 && p.phase === 1) ||
        ([36, 41].includes(n) && time - delta < 0.6);
      if (sweep) {
        phase += delta;
        let k = m.sweep,
          [a, b, step] = m.controls[k],
          value = +(
            a +
            step *
              Math.round((((b - a) / step) * (1 - Math.cos(phase * 0.7))) / 2)
          ).toFixed(6);
        if (p[k] !== value) {
          p[k] = value;
          sync();
        } else if (moving) draw();
      } else if (moving) draw();
    }
    requestAnimationFrame(frame);
  }
  render();
  requestAnimationFrame(frame);
})().catch((e) => {
  console.error(e);
  document
    .querySelector("main")
    .append(" · HTTP арқылы ашыңыз / Откройте через HTTP");
});
