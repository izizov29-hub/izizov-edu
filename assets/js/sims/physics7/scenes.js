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
            // Nested paths in the closed sample keep neighbours mobile.
            const ring = i < 32 ? 0 : i < 52 ? 1 : 2,
              count = [32, 20, 8][ring],
              index = i - [0, 32, 52][ring];
            const a =
              (2 * Math.PI * index) / count +
              t * (ring === 1 ? -0.52 : 0.32) +
              0.01 * Math.sin(t * 3 + i);
            x = 300 + (208 - ring * 54) * Math.cos(a);
            y =
              235 +
              (56 - ring * 22) * Math.sin(a) +
              1.5 * Math.sin(t * 3 + i * 8);
          }
          return (
            dot(x, y, phase ? 8 : 13, i === 31 ? orange : "url(#ball)") +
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
          ? arrow(300, y - 90 - F * 0.08, 300, y - 73) +
            many(5, (i) => {
              let x = 300 + (w * (i - 2)) / 5;
              return arrow(
                x,
                y + 2,
                x,
                y + 16 + 23 * Math.sqrt(p / 100000),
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
        txt(403, 30, "F = " + F + " Н") +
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
    35: ({ rho, h }, { p }, t, L, A) => {
      let y = 56 + h * 23;
      return (
        tank(84, 56, 350, 257) +
        many(
          11,
          (i) =>
            line(85, 56 + 23 * i, 101, 56 + 23 * i) +
            txt(61, 62 + i * 23, i, ink, 16),
        ) +
        txt(57, 33, "м") +
        line(270, 10, 270, y) +
        dot(270, y, 25, ink) +
        dot(270, y, 20, "#fff") +
        line(
          270,
          y,
          270 - 15 * Math.cos((p / 140000) * Math.PI),
          y - 15 * Math.sin((p / 140000) * Math.PI),
          orange,
        ) +
        dot(270, y, 4, ink) +
        txt(507, 143, "p", blue) +
        txt(507, 175, fmt(p) + " Па", ink, 19) +
        (A && h
          ? many(4, (i) => {
              let a = (i * Math.PI) / 2,
                x = Math.cos(a),
                z = Math.sin(a),
                r = 46 + p / 3500;
              return arrow(
                270 + r * x,
                Math.max(5, Math.min(335, y + r * z)),
                270 + 27 * x,
                y + 27 * z,
                blue,
                3,
              );
            })
          : "")
      );
    },
    36: ({ shape, a, b, h }, v, t, L, A) => {
      const fill = Math.min(t / 0.6, 1);
      h *= fill;
      const l = shape === 2 ? 150 : 90,
        r = shape === 1 ? 150 : 90;
      const H = +v["h₂"].toFixed(5) * fill,
        y = 260 - 1200 * h,
        z = 260 - 1200 * H;
      return (
        rect(140 - l / 2, 260, 320 + (r + l) / 2, 39, water) +
        rect(140 - l / 2, y, l, 260 - y, a === b ? water : "#ffcf74") +
        rect(460 - r / 2, z, r, 260 - z, water) +
        line(140 - l / 2, 21, 140 - l / 2, 300, ink, 5) +
        line(460 + r / 2, 21, 460 + r / 2, 300, ink, 5) +
        line(140 - l / 2, 300, 460 + r / 2, 300, ink, 5) +
        line(140 + l / 2, 21, 140 + l / 2, 260, ink, 5) +
        line(460 - r / 2, 21, 460 - r / 2, 260, ink, 5) +
        line(140 + l / 2, 260, 460 - r / 2, 260, ink, 5) +
        many(181, (i) =>
          line(280, 260 - i * 1.2, 284, 260 - i * 1.2, ink, 0.5),
        ) +
        many(
          19,
          (i) =>
            line(273, 260 - i * 12, i % 2 ? 286 : 298, 260 - i * 12, ink, 2) +
            (!i || i % 2
              ? ""
              : txt(326, (i ? 266 : 253) - i * 12, fmt(i / 100), ink, 17)),
        ) +
        txt(300, 23, "м") +
        line(140 - l / 2, y, 270, y, orange) +
        line(350, z, 460 + r / 2, z, blue) +
        txt(140, y - 10, "h₁") +
        txt(460, z - 10, "h₂") +
        (A ? line(44, 260, 555, 260, teal, 2) : "") +
        txt(300, 284, "0", ink, 16) +
        txt(167, 327, "p₁ = p₂", teal) +
        txt(417, 327, "h₂ ≈ " + fmt(+H.toFixed(3)) + " м", blue)
      );
    },
    37: ({ F, a, b }, v, t, L, A) => {
      let w = 800 * Math.sqrt(a),
        W = 800 * Math.sqrt(b),
        s = F ? zig(t * 0.55) : 0,
        y = 149 + s * 76,
        z = 149 - (s * 76 * a) / b;
      // Schematic section widths reflect area by square root. Piston displacement is inversely proportional to area.
      return (
        rect(140 - w / 2, 263, 305 + (w + W) / 2, 44, water) +
        line(140 - w / 2, 308, 445 + W / 2, 308) +
        line(140 + w / 2, 263, 445 - W / 2, 263) +
        [
          [140, w, y],
          [445, W, z],
        ]
          .map(
            ([x, d, k], i) =>
              rect(x - d / 2, k, d, 264 - k, water) +
              line(x - d / 2, 69, x - d / 2, i ? 263 : 308) +
              line(x + d / 2, 69, x + d / 2, i ? 308 : 263) +
              rect(x - d / 2, k - 8, d, 16, ink, 3) +
              rect(x - 11, k - 43, 22, 36, silver) +
              rect(x - d / 2, k - 51, d, 10, ink, 3) +
              txt(x, k + 31, i ? "S₂" : "S₁", ink, 19),
          )
          .join("") +
        (A && F
          ? arrow(140, y - 107, 140, y - 54) + arrow(445, z - 52, 445, 9, teal)
          : "") +
        txt(212, 31, "F₁") +
        txt(510, 33, "F₂", teal) +
        txt(290, 295, "p = " + fmt(F / a) + " Па", ink, 18)
      );
    },
    38: ({ z }, { p, h }, t, L, A) => {
      const y = 274 - h * 300;
      return (
        '<path d="M0 310L116 125L157 156L252 35L364 310Z" fill="#c6dfec"/><path d="M189 116L252 35L300 153L251 116L234 130Z" fill="#fff"/><path d="M0 310L112 205L269 310Z" fill="#78afba"/>' +
        line(60, 293, 235, 45, ink, 2) +
        dot(60 + (175 * z) / 8000, 293 - (248 * z) / 8000, 10, orange) +
        txt(106, 56, fmt(z) + " м") +
        rect(397, 21, 53, 274, ink, 14) +
        rect(402, 27, 43, 260, "#fff", 10) +
        rect(402, y, 43, 305 - y, silver) +
        rect(348, 274, 151, 40, silver) +
        line(348, 257, 348, 314) +
        line(499, 257, 499, 314) +
        line(348, 314, 499, 314) +
        many(
          9,
          (i) =>
            line(450, 274 - 30 * i, 466, 274 - 30 * i, ink, 2) +
            txt(535, 280 - 30 * i, fmt(i / 10) + " м", ink, 18),
        ) +
        line(392, y, 466, y, orange) +
        txt(346, 102, "Hg") +
        (A
          ? arrow(372, 212, 372, 272, blue) + arrow(475, 212, 475, 272, blue)
          : "")
      );
    },
    39: (p, v, t, L, A) => {
      const { volume, state } = Physics7.models[39].cycle(p, t);
      let y = 246 - 155 * volume,
        l = 175 + 103 * v["Δh"],
        r = 350 - l;
      return (
        rect(62, y, 104, 254 - y, "#bcdef9") +
        line(60, 75, 60, 260, ink, 5) +
        line(168, 75, 168, 260, ink, 5) +
        line(60, 260, 168, 260, ink, 5) +
        rect(59, y - 10, 110, 14, ink, 3) +
        rect(105, y - 73, 18, 64, silver) +
        rect(76, y - 78, 76, 10, ink, 4) +
        line(17, 250, 60, 250) +
        line(168, 250, 225, 250) +
        rect(219, 143, 111, 138, ink, 26) +
        rect(225, 149, 99, 126, "#ccedff", 21) +
        txt(275, 220, "p") +
        line(273, 145, 273, 49) +
        line(273, 49, 392, 49) +
        line(392, 49, 392, l) +
        txt(540, 36, "p₀") +
        line(392, l, 392, 297, blue, 22) +
        line(539, r, 539, 297, blue, 22) +
        line(392, 297, 539, 297, blue, 22) +
        [381, 403, 528, 550]
          .map((x, i) => line(x, 55, x, i === 1 || i === 2 ? 286 : 308))
          .join("") +
        line(381, 308, 550, 308) +
        line(403, 286, 528, 286) +
        dot(60, 250, 10, state === 0 ? teal : orange) +
        dot(168, 250, 10, state === 2 ? teal : orange) +
        line(403, l, 481, l, orange, 2) +
        line(447, r, 528, r, orange, 2) +
        line(464, r, 464, l, orange, 2) +
        txt(467, 329, "Δh = " + fmt(v["Δh"]) + " м", ink, 18) +
        (A
          ? (state === 0
              ? arrow(13, 225, 52, 225, teal)
              : state === 2
                ? arrow(179, 225, 215, 225, teal)
                : "") + arrow(31, state ? 81 : 170, 31, state ? 170 : 81, blue)
          : "")
      );
    },
    40: ({ V }, v, t, L, A) => {
      const y = 143 + 105 * (V / 0.002 - 1),
        f = v["Fₐ"];
      return (
        tank(80, 143, 440, 175) +
        rect(235, y, 130, 105, silver, 5) +
        rect(235, y + 99, 130, 6, ink) +
        txt(300, y + 59, "V") +
        (A && f
          ? arrow(270, y + 106, 270, y + 86 - f * 2.6, blue) +
            arrow(330, y + 106, 330, y + 86 - f * 2.6, blue) +
            arrow(439, 245, 439, 224 - f * 2.6, teal) +
            txt(469, 201, "Fₐ", teal)
          : "")
      );
    },
    41: ({ phase, V }, v, t, L, A) => {
      const u = phase ? Math.min(1, t / 0.6) : 0;
      let y = 103 + 114 * Math.max(0, 2 * u - 1),
        w = 39 * Math.cbrt(V / 0.0002),
        x = 182 + 214 * Math.min(1, 2 * u);
      let reading = 20 - v["Fₐ"] * Math.max(0, Math.min(1, (y + w - 201) / w));
      let needle = 58 + reading * 10;
      return (
        tank(292, 201, 220, 117) +
        line(129, 19, 468, 19, ink, 7) +
        line(x, 19, x, 33) +
        rect(x - 51, 30, 102, 61, ink, 10) +
        rect(x - 44, 37, 88, 46, "white", 5) +
        txt(x, 67, fmt(+reading.toFixed(1)) + " Н") +
        line(x, 91, x, y, ink, 2) +
        rect(x - w / 2, y, w, w, silver, 6) +
        rect(x - w / 2, y, w, 6, orange) +
        rect(32, 36, 40, 249, "white", 5) +
        many(
          11,
          (i) =>
            line(51, 58 + 20 * i, 69, 58 + 20 * i, ink, 2) +
            txt(22, 64 + 20 * i, 2 * i, ink, 16),
        ) +
        line(52, needle, 102, needle, orange, 4) +
        txt(53, 24, "Н") +
        (A
          ? arrow(
              x + w / 2 + 20,
              y + w / 2,
              x + w / 2 + 20,
              y + w / 2 - 20 - reading * 2,
              blue,
            )
          : "")
      );
    },
    42: (p, v, t, L, A) => {
      const y = 87 + Physics7.models[42].depth(p, t) * 64;
      return (
        tank(68, 87, 464, 224) +
        many(23, (i) => dot(80 + i * 20, 309, 3, ink)) +
        rect(268, y - 64, 64, 64, "#ffb558", 5) +
        rect(268, y - 10, 64, 10, "#dc782f", 2) +
        txt(300, y - 27, "m", ink, 20) +
        rect(83, 14, 152, 49, ink, 8) +
        txt(159, 46, fmt(p.d * 0.001) + " кг", "white") +
        (A
          ? arrow(346, y - 32, 346, y - 32 - 3 * v["Fₐ"], blue) +
            arrow(253, y - 32, 253, y - 32 + 3 * v["Fₜ"], orange) +
            txt(385, y - 41, "Fₐ", blue) +
            txt(214, y - 14, "Fₜ", ink)
          : "")
      );
    },
    44: ({ F, s, phase }, v, t, L, A) => {
      let d = Math.min(s, t % (s + 0.9)),
        x = 100 + 40 * d,
        k = F ? 22 + 0.58 * F : 0;
      return (
        line(38, 214, 562, 214, ink, 6) +
        many(
          11,
          (i) =>
            line(100 + i * 40, 221, 100 + i * 40, 233, ink, 2) +
            txt(100 + i * 40, 255, i, ink, 17),
        ) +
        rect(x - 37, 140, 74, 55, silver, 6) +
        dot(x - 22, 199, 13, ink) +
        dot(x + 22, 199, 13, ink) +
        dot(x - 22, 199, 5, "white") +
        dot(x + 22, 199, 5, "white") +
        (A
          ? arrow(
              x,
              166,
              x + [1, -1, 0][phase] * k,
              166 - (phase === 2 ? k : 0),
              orange,
            ) + arrow(100, 280, 100 + s * 40, 280, blue)
          : "") +
        txt(300, 318, "s = " + fmt(s) + " м", blue) +
        txt(300, 42, "A(t) = " + fmt(+(v["Fₓ"] * d).toFixed(1)) + " Дж") +
        line(100 + s * 40, 207, 100 + s * 40, 236, orange)
      );
    },
    45: ({ A, t }, { N, h }, time, L, show) => {
      let elapsed = Math.min(t, time % (t + 1)),
        height = (h * elapsed) / t,
        y = 277 - height * 21;
      return (
        line(155, 32, 155, 304, ink, 7) +
        line(155, 32, 334, 32, ink, 7) +
        dot(283, 32, 22, ink) +
        dot(283, 32, 15, silver) +
        line(284, 41, 284, y - 22) +
        rect(234, y - 22, 100, 44, orange, 5) +
        txt(284, y + 7, "100 Н", "white") +
        many(
          11,
          (i) =>
            line(154, 277 - i * 21, 171, 277 - i * 21, ink, 2) +
            txt(121, 283 - i * 21, i, ink, 17),
        ) +
        txt(120, 36, "м") +
        line(176, 277 - h * 21, 220, 277 - h * 21, blue) +
        line(88, 304, 364, 304, ink, 6) +
        dot(468, 133, 68, ink) +
        dot(468, 133, 62, "white") +
        many(12, (i) =>
          dot(
            468 + 53 * Math.cos((i * Math.PI) / 6),
            133 + 53 * Math.sin((i * Math.PI) / 6),
            3,
            ink,
          ),
        ) +
        line(
          468,
          133,
          468 + 48 * Math.sin((elapsed * 2 * Math.PI) / t),
          133 - 48 * Math.cos((elapsed * 2 * Math.PI) / t),
          orange,
          5,
        ) +
        txt(468, 241, fmt(+elapsed.toFixed(1)) + " с") +
        txt(468, 274, fmt(+(N * elapsed).toFixed(1)) + " Дж", blue) +
        (show && A ? arrow(356, y + 18, 356, y - 46, blue) : "")
      );
    },
    47: ({ m, angle, s, phase, mu }, v, t, L, A) => {
      const rad = (angle * Math.PI) / 180,
        c = Math.cos(rad),
        q = Math.sin(rad),
        len = s * 39,
        d = 39 * Math.min(s, t % (s + 0.9)),
        a = phase ? len - d : d;
      const X = 90 + a * c + 22 * q,
        Y = 99 + a * q - 22 * c,
        k = (phase ? 1 : -1) * (mu ? 18 + 0.54 * v["F₂"] : 0);
      return (
        line(90, 99, 90 + 390 * c, 99 + 390 * q, ink, 7) +
        many(11, (i) =>
          line(
            90 + i * 39 * c,
            99 + i * 39 * q,
            90 + i * 39 * c - 8 * q,
            99 + i * 39 * q + 8 * c,
            ink,
            2,
          ),
        ) +
        `<g transform="translate(${X} ${Y}) rotate(${angle})">${rect(-30, -20, 60, 40, silver, 5)}</g>` +
        (A
          ? arrow(X, Y, X, Y + 18 + m * 4, blue) +
            arrow(X, Y, X + k * c, Y + k * q, orange) +
            arrow(
              90 + (phase ? len : 0) * c - 16 * q,
              99 + (phase ? len : 0) * q + 16 * c,
              90 + (phase ? 0 : len) * c - 16 * q,
              99 + (phase ? 0 : len) * q + 16 * c,
              teal,
              3,
            )
          : "") +
        txt(143, 28, "F₁ = " + 10 * m + " Н", blue) +
        txt(430, 28, "F₂ = " + fmt(+v["F₂"].toFixed(2)) + " Н", orange) +
        txt(120, 287, "s = " + fmt(s) + " м", teal) +
        txt(120, 318, "α = " + angle + "°")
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
