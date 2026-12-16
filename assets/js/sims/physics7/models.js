// SI throughout. Each curve samples the same function as the instrument.
const Physics7 = (() => {
  const g = 10,
    rho = [600, 1400, 50, 1000, "кг/м³"],
    force = [0, 100, 5, 40, "Н"];
  const models = {
    32: {
      controls: { phase: [0, 2, 1, 0, null], T: [100, 600, 10, 300, "K"] },
      values: ({ T, phase }) => ({
        T,
        ...(phase === 2 ? { "v/v₃₀₀": Math.sqrt(T / 300) } : {}),
      }),
      units: { T: "K", "v/v₃₀₀": "" },
      sweep: "T",
    },
    33: {
      controls: {
        F: [0, 1000, 10, 400, "Н"],
        S: [0.01, 0.1, 0.005, 0.04, "м²"],
      },
      values: ({ F, S }) => ({ p: F / S }),
      units: { p: "Па" },
      plot: ["S", "p"],
      sweep: "F",
    },
    34: {
      controls: {
        phase: [0, 1, 1, 0, null],
        F: force,
        h: [0.2, 2, 0.1, 1, "м"],
      },
      values: ({ F, h, phase }) => ({
        Δp: F / 0.01,
        "p₁": 100 * F,
        "p₂": 100 * F,
        "p₃": 100 * F + (phase ? 0 : 1000 * g * h),
      }),
      units: { Δp: "Па", "p₁": "Па", "p₂": "Па", "p₃": "Па" },
      plot: ["F", "p₃"],
      sweep: "F",
    },
    35: {
      controls: { rho, h: [0, 10, 0.1, 3, "м"] },
      values: ({ rho, h }) => ({ p: rho * g * h }),
      units: { p: "Па" },
      plot: ["h", "p"],
      sweep: "h",
    },
    36: {
      controls: {
        shape: [0, 2, 1, 0, null],
        a: [700, 1000, 100, 1000, "кг/м³"],
        b: [1000, 1200, 100, 1000, "кг/м³"],
        h: [0.05, 0.18, 0.01, 0.12, "м"],
      },
      values: ({ a, b, h }) => ({ "h₂": (a * h) / b, p: a * h * g }),
      units: { "h₂": "м", p: "Па" },
    },
    37: {
      controls: {
        F: force,
        a: [0.002, 0.01, 0.001, 0.005, "м²"],
        b: [0.01, 0.05, 0.005, 0.025, "м²"],
      },
      values: ({ F, a, b }) => ({
        "F₂": (F * b) / a,
        "S₂/S₁": b / a,
        "s₂": (0.1 * a) / b,
      }),
      units: { "F₂": "Н", "S₂/S₁": "", "s₂": "м" },
      plot: ["F", "F₂"],
      sweep: "F",
    },
    38: {
      controls: { z: [0, 8000, 100, 1000, "м"] },
      values: ({ z }) => {
        const p = 101325 * Math.exp(-z / 8400);
        return { p: Math.round(p), h: p / (13600 * 9.81) };
      },
      units: { p: "Па", h: "м" },
      plot: ["z", "p"],
      sweep: "z",
    },
    39: {
      controls: { dp: [0, 6000, 100, 3000, "Па"], rho },
      values: ({ dp, rho }) => ({ Δh: dp / (rho * g), p: 100000 + dp }),
      units: { Δh: "м", p: "Па" },
      plot: ["dp", "Δh"],
      sweep: "dp",
      cycle({ dp }, t) {
        let u = t % 4,
          volume = (1 - Math.cos((u * Math.PI) / 2)) / 2;
        return {
          volume,
          state: u < 2 ? 0 : volume > 100000 / (100000 + dp) ? 1 : 2,
        };
      },
      status(p, t, L) {
        return L.states.split(";")[this.cycle(p, t).state];
      },
    },
    40: {
      controls: { rho, V: [0, 0.002, 0.0001, 0.001, "м³"] },
      values: ({ rho, V }) => ({ "F₁": 0, "F₂": rho * g * V, Fₐ: rho * g * V }),
      units: { "F₁": "Н", "F₂": "Н", Fₐ: "Н" },
      plot: ["V", "Fₐ"],
      sweep: "V",
    },
    41: {
      controls: {
        rho,
        V: [0.0002, 0.0012, 0.0002, 0.0006, "м³"],
        phase: [0, 1, 1, 0, null],
      },
      values: ({ rho, V, phase }) => ({
        "P₁": 20,
        "P₂": 20 - rho * g * V,
        Fₐ: rho * g * V,
      }),
      units: { "P₁": "Н", "P₂": "Н", Fₐ: "Н" },
    },
    42: {
      controls: { rho, d: [400, 1600, 50, 600, "кг/м³"] },
      // Depth of the lower face, in body heights. Drag balances net weight.
      // Once the upper face reaches the surface, immersion approaches d/rho exponentially.
      depth({ d, rho }, t = 0) {
        const diff = (d - rho) / 100;
        if (diff >= 0) return Math.min(3.5, 2.1 + t * diff);
        const after = t + 1.1 / diff;
        return after <= 0
          ? 2.1 + t * diff
          : d / rho + (1 - d / rho) * Math.exp((-rho * after) / 100);
      },
      values(p, t) {
        return {
          Fₜ: p.d * 0.001 * g,
          Fₐ: p.rho * 0.001 * g * Math.min(1, this.depth(p, t)),
        };
      },
      units: { Fₜ: "Н", Fₐ: "Н" },
      status(p, t, L) {
        const y = this.depth(p, t);
        return L.states.split(";")[
          p.d === p.rho
            ? 2
            : p.d < p.rho
              ? y - p.d / p.rho < 0.001
                ? 1
                : 0
              : y === 3.5
                ? 4
                : 3
        ];
      },
    },
    44: {
      controls: {
        F: force,
        s: [0, 10, 0.5, 6, "м"],
        phase: [0, 2, 1, 0, null],
      },
      values: ({ F, s, phase }) => {
        const x = F * [1, -1, 0][phase];
        return { Fₓ: x, A: x * s };
      },
      units: { Fₓ: "Н", A: "Дж" },
      plot: ["s", "A"],
      sweep: "F",
    },
    45: {
      controls: { A: [0, 1000, 20, 600, "Дж"], t: [1, 20, 1, 6, "с"] },
      values: ({ A, t }) => ({ N: A / t, h: A / 100 }),
      units: { N: "Вт", h: "м" },
      plot: ["t", "N"],
    },
    47: {
      controls: {
        m: [1, 10, 1, 2, "кг"],
        s: [0, 10, 0.5, 6, "м"],
        angle: [0, 30, 5, 30, "°"],
        mu: [0, 1, 0.05, 0.3, ""],
        phase: [0, 1, 1, 0, null],
      },
      values: ({ m, s, angle, mu, phase }) => {
        const rad = (angle * Math.PI) / 180,
          h = s * Math.sin(rad) * (phase ? -1 : 1),
          f = mu * m * g * Math.cos(rad);
        return { "A₁": m * g * h, "A₂": -f * s, "F₂": f, "h₁−h₂": h };
      },
      units: { "A₁": "Дж", "A₂": "Дж", "F₂": "Н", "h₁−h₂": "м" },
      plot: ["s", "A₁", "A₂"],
    },
    // MORE
  };
  function defaults(m) {
    return Object.fromEntries(
      Object.entries(m.controls).map(([k, d]) => [k, d[3]]),
    );
  }
  return { models, defaults };
})();
if (typeof module !== "undefined") module.exports = Physics7;
