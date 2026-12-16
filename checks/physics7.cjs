// Run with node checks/physics7.cjs. No external dependencies.
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  vm = require("node:vm"),
  path = require("node:path");
const root = path.resolve(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const { models, defaults } = require(
  path.join(root, "assets/js/sims/physics7/models.js"),
);
const context = {};
context.window = context;
vm.runInNewContext(read("assets/js/catalog.js"), context);
const activities = context.IZ.TASKS.filter(
  (x) =>
    x.subject === "physics" &&
    x.cls === "7" &&
    models[x.lesson.ru] &&
    ["lab", "sim"].includes(x.type),
);
assert.equal(activities.length, 14);
assert.equal(new Set(activities.map((x) => x.lesson.ru)).size, 14);
let cases = 0;
for (let { lesson, slug, type, title } of activities) {
  const n = lesson.ru,
    m = models[n];
  assert.equal(lesson.kz, n);
  const codes = [];
  for (let lang of ["ru", "kz"]) {
    const folder =
      "tasks/physics/7/lesson-0" + n + "/" + lang + "/" + slug + "/";
    const json = JSON.parse(read(folder + type + ".json"));
    assert.equal(json.title, title[lang]);
    assert.equal(json.lesson, n);
    assert.equal(json.lang, lang);
    assert.ok(read(folder + "index.html").includes("workbench.js"));
    assert.ok(
      fs.existsSync(
        path.join(
          root,
          "qr/physics-7-lesson-0" + n + "-" + slug + "-" + lang + ".png",
        ),
      ),
    );
    codes.push(json.objectives.join(" ").match(/7[.]\d[.]\d[.]\d+/g));
    for (const [key, def] of Object.entries(m.controls)) {
      assert.ok(json.labels[key]);
      if (def[4] === null)
        assert.equal(json.labels.options.split(";").length, def[1] + 1);
    }
    for (const { preset } of json.tasks)
      for (let [key, x] of Object.entries(preset)) {
        const [min, max, step] = m.controls[key];
        assert.ok(
          x >= min &&
            x <= max &&
            Math.abs((x - min) / step - Math.round((x - min) / step)) < 1e-7,
        );
      }
  }
  assert.deepEqual(codes[0], codes[1]);
  const params = Object.entries(m.controls).reduce(
    (list, [k, [min, max, , initial]]) =>
      list.flatMap((p) => [min, initial, max].map((v) => ({ ...p, [k]: v }))),
    [{}],
  );
  for (const p of params)
    for (const t of [0, 0.5, 1, 5, 20]) {
      const v = m.values(p, t);
      cases++;
      for (const [k, x] of Object.entries(v)) {
        assert.ok(Number.isFinite(x));
        assert.ok(k in m.units);
      }
    }
}
function check(n, p, k, expected, eps = 1e-8, t = 0) {
  const m = models[n],
    v = m.values({ ...defaults(m), ...p }, t)[k];
  assert(
    Math.abs(v - expected) < eps,
    n + " " + k + " " + v + " vs " + expected,
  );
}
check(32, { phase: 2, T: 600 }, "v/v₃₀₀", Math.SQRT2);
check(33, { F: 300, S: 0.05 }, "p", 6000);
check(33, { F: 0 }, "p", 0);
check(34, { F: 80, h: 2 }, "p₃", 28000);
check(34, { F: 80, h: 2, phase: 1 }, "p₃", 8000);
check(35, { h: 10, rho: 1400 }, "p", 140000);
check(35, { h: 0 }, "p", 0);
for (let shape of [0, 1, 2])
  check(36, { a: 800, b: 1000, h: 0.15, shape }, "h₂", 0.12);
check(37, { F: 60, a: 0.002, b: 0.05 }, "F₂", 1500);
check(37, { a: 0.002, b: 0.05 }, "s₂", 0.004);
check(38, { z: 0 }, "p", 101325);
check(38, { z: 0 }, "h", 0.7595, 0.001);
check(38, { z: 5800 }, "p", 50800, 100);
check(39, { dp: 3000, rho: 1000 }, "Δh", 0.3);
assert.deepEqual(
  [1, 2.01, 3].map((t) => models[39].cycle({ dp: 6000 }, t).state),
  [0, 1, 2],
);
check(40, { rho: 800, V: 0.0015 }, "Fₐ", 12);
check(41, { rho: 1400, V: 0.0012 }, "P₂", 3.2);
check(41, { rho: 1000, V: 0.0004 }, "Fₐ", 4);
for (let d of [500, 1000, 1500]) {
  const m = models[42],
    p = { d, rho: 1000 };
  assert.ok(
    Math.abs(m.depth(p, 20) - { 500: 0.5, 1000: 2.1, 1500: 3.5 }[d]) < 1e-6,
  );
  check(42, p, "Fₐ", Math.min(d / 100, 10), 1e-6, 20);
}
for (let phase of [0, 1, 2])
  check(44, { phase, s: 5, F: 40 }, "A", [200, -200, 0][phase]);
check(45, { A: 1000, t: 20 }, "N", 50);
for (let phase of [0, 1]) {
  check(47, { phase, m: 2, s: 5, angle: 30 }, "A₁", phase ? -50 : 50);
  check(
    47,
    { phase, m: 2, s: 5, angle: 30, mu: 0.2 },
    "A₂",
    -10 * Math.sqrt(3),
  );
}
check(47, { angle: 0 }, "A₁", 0);
check(47, { mu: 0 }, "A₂", 0);
console.log(
  "OK: 14 models, 28 pages,",
  cases,
  "parameter/time cases and reference calculations",
);
