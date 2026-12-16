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
