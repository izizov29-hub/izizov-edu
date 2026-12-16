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
