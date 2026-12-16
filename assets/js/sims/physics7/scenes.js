// SVG coordinates in a 600 × 340 viewBox. Time comes from the shared pauseable clock.
const Scenes7 = (() => {
  const blue = "#097acb",
    ink = "#103764",
    teal = "#008878",
    orange = "#e46b22",
    silver = "url(#steel)",
    water = "url(#water)";
  const fmt = (x) => String(+x.toFixed(5)).replace(".", ",");
  const rect = (x, y, w, h, c, r = 0) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const dot = (x, y, r, c) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const line = (x, y, a, b, c = ink, w = 3) =>
    `<line x1="${x}" y1="${y}" x2="${a}" y2="${b}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  const txt = (x, y, s, c = ink, size = 21) =>
    `<text text-anchor="middle" x="${x}" y="${y}" fill="${c}" font-size="${size}" font-weight="650">${s}</text>`;
  function arrow(x, y, a, b, c = orange, w = 5) {
    const h = Math.hypot(a - x, b - y);
    return h < 0.01
      ? ""
      : `<g transform="translate(${x} ${y}) rotate(${(Math.atan2(b - y, a - x) * 180) / Math.PI})">${line(0, 0, Math.max(0, h - 11), 0, c, w)}<path d="M${h} 0l-14 -8v16Z" fill="${c}"/></g>`;
  }
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
  const zig = (x) => 1 - Math.abs((((x % 2) + 2) % 2) - 1);
  const tank = (x, y, w, h) =>
    rect(x, y, w, h, water) +
    line(x, y, x + w, y, blue, 2) +
    line(x, y - 12, x, y + h, ink, 5) +
    line(x + w, y - 12, x + w, y + h, ink, 5) +
    line(x, y + h, x + w, y + h, ink, 5);
  function particles(t, x, y, w, h, n) {
    return many(n, (i) => {
      let a = i * 2.4;
      return dot(
        x + zig(i * 0.357 + (t * 105 * Math.cos(a)) / w) * w,
        y + zig(0.1 + i * 0.737 + (t * 105 * Math.sin(a)) / h) * h,
        i === 0 ? 8 : 6,
        i === 0 ? orange : blue,
      );
    });
  }
  const scenes = {
    32: ({ phase, T }, v, time, L, A) => {
      let t = time * Math.sqrt(T / 300);
      let s =
        rect(68, 26, 464, 282, ink, 18) + rect(73, 31, 454, 272, "#fff", 14);
      if (phase === 2) return s + particles(t, 85, 44, 430, 246, 60);
      if (phase === 1) s += rect(73, 169, 454, 132, "#e1f6ff", 10);
      return (
        s +
        many(60, (i) => {
          let r = Math.floor(i / 12),
            j = i % 12,
            b = 2 * Math.sqrt(T / 300);
          let x = 135 + j * 30 + b * Math.sin(8 * t + i * 17),
            y = 162 + r * 30 + b * Math.cos(10 * t + i * 11);
          if (phase === 1) {
            x =
              90 +
              420 *
                zig(
                  (j + 0.5) / 12 +
                    (r % 2 ? -1 : 1) * t * (0.05 + r * 0.004) +
                    0.01 * Math.sin(t * 3 + i),
                );
            y = 184 + r * 24 + 6 * Math.sin(t * 3 + i * 8);
          }
          return (
            dot(x, y, phase ? 10 : 13, i === 31 ? orange : "url(#ball)") +
            dot(x - 3, y - 4, 3, "#ffffff99")
          );
        })
      );
    },
    33: ({ F, S }, { p }, t, L, A) => {
      let w = 440 * Math.sqrt(S / 0.1),
        y = 218 + 60 * Math.sqrt(p / 100000);
      return (
        rect(36, 218, 528, 94, "#f4dbaa", 8) +
        many(36, (i) =>
          dot(46 + i * 14.4, 292 + 6 * Math.sin(i * 3), 3, "#cd9f58"),
        ) +
        rect(300 - w / 2, 215, w, y - 215, "#f1f9ff") +
        rect(300 - w / 2, y - 70, w, 70, silver, 6) +
        rect(300 - w / 2, y - 8, w, 8, ink) +
        txt(300, y - 27, "S = " + fmt(S) + " м²", ink, 18) +
        txt(300, 32, "F = " + F + " Н") +
        (A && F
          ? arrow(300, y - 92 - F * 0.1, 300, y - 73) +
            many(5, (i) => {
              let x = 300 + (w * (i - 2)) / 5;
              return arrow(
                x,
                y + 2,
                x,
                y + 17 + 32 * Math.sqrt(p / 100000),
                blue,
                3,
              );
            })
          : "")
      );
    },
    34: ({ phase, F, h }, v, t, L, A) => {
      let y = phase ? 115 + F * 0.12 : 195 - 48 * h,
        H = 291 - y;
      return (
        tank(192, y, 216, H).replace("url(#water)", phase ? "#e8f4ff" : water) +
        (phase ? particles(t, 202, y + 12, 196, H - 24, 26) : "") +
        rect(189, y - 15, 222, 19, ink, 5) +
        rect(285, y - 50, 30, 36, silver) +
        rect(254, y - 54, 92, 8, ink, 4) +
        txt(390, 35, "F = " + F + " Н") +
        (F && A
          ? arrow(300, 12, 300, y - 56) +
            arrow(300, y + 16, 300, 281, blue) +
            arrow(277, y + 12, 198, y + 12, blue) +
            arrow(323, y + 12, 402, y + 12, blue)
          : "") +
        many(
          2,
          (i) =>
            dot(192 + i * 216, y + 4, 8, orange) +
            txt(
              99 + i * 402,
              y + 12,
              ["p₁", "p₂"][i] + " " + fmt(v["Δp"]) + " Па",
              ink,
              19,
            ),
        ) +
        dot(300, 291, 8, orange) +
        txt(300, 325, "p₃ = " + fmt(v["p₃"]) + " Па") +
        (phase ? "" : txt(482, 260, "h = " + fmt(h) + " м"))
      );
    },
    // MORE
  };
  const defs = `<defs><linearGradient id="water" x2="0" y2="1"><stop stop-color="#a6edff"/><stop offset="1" stop-color="#42b2ed"/></linearGradient><linearGradient id="steel"><stop stop-color="#91b0c9"/><stop offset=".35" stop-color="#eef7fe"/><stop offset="1" stop-color="#94b6d2"/></linearGradient><radialGradient id="ball" cx=".3" cy=".3" r=".7"><stop stop-color="#75d9ff"/><stop offset="1" stop-color="#036bc2"/></radialGradient></defs>`;
  function draw(n, p, t, L, A) {
    return scenes[n](p, Physics7.models[n].values(p, t), t, L, A);
  }
  function chart(curves, xLabel, yLabel, marks = [], pointsOnly = false) {
    let all = curves.flat().concat(marks),
      xs = all.map((a) => a[0]),
      ys = all.map((a) => a[1]);
    let min = Math.min(0, ...ys),
      max = Math.max(0, ...ys),
      end = Math.max(0.000001, ...xs);
    if (min === max) max = 1;
    const X = (x) => 98 + (465 * x) / end,
      Y = (y) => 201 - (152 * (y - min)) / (max - min);
    const label = (x) => fmt(+x.toPrecision(4));
    return (
      many(
        5,
        (i) =>
          line(98, 49 + i * 38, 563, 49 + i * 38, "#d6e8f6", 1) +
          txt(46, 55 + i * 38, label(max - ((max - min) * i) / 4), ink, 16) +
          txt(98 + (465 * i) / 4, 226, label((end * i) / 4), ink, 16),
      ) +
      line(98, 49, 98, 201) +
      line(98, Y(0), 563, Y(0)) +
      txt(135, 26, yLabel) +
      txt(480, 254, xLabel) +
      (pointsOnly
        ? ""
        : curves
            .map(
              (c, i) =>
                `<polyline fill="none" stroke="${i ? orange : blue}" stroke-width="4" points="${c.map(([x, y]) => X(x) + "," + Y(y)).join(" ")}"/>`,
            )
            .join("")) +
      marks.map(([x, y], i) => dot(X(x), Y(y), 7, i ? ink : orange)).join("")
    );
  }
  return { draw, defs, fmt, chart };
})();
