// A flat 3×3 that follows the real rules: every picture of it can be reached by turning.
// x points right, y up and z towards the viewer. Colors match the app.
const Cube = (() => {
  const ink = "#132f4d";
  const faces = [
    [[0, 1, 0], "#ffffff"], [[0, -1, 0], "#ffcd00"],
    [[0, 0, 1], "#58cc02"], [[0, 0, -1], "#15a9f5"],
    [[1, 0, 0], "#ff5154"], [[-1, 0, 0], "#ff9600"],
  ];
  const axes = { R: [1, 0, 0], L: [-1, 0, 0], U: [0, 1, 0], D: [0, -1, 0], F: [0, 0, 1], B: [0, 0, -1] };
  const whole = { x: axes.R, y: axes.U, z: axes.F };

  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const mix = (a, k, b, l, c = [0, 0, 0], m = 0) => a.map((v, i) => v * k + b[i] * l + c[i] * m);
  const spin = (v, axis, angle) =>
    mix(v, Math.cos(angle), cross(axis, v), Math.sin(angle), axis, dot(axis, v) * (1 - Math.cos(angle)));

  function create() {
    const pieces = [];
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
      const at = [x, y, z];
      const stickers = faces
        .filter(([normal]) => dot(normal, at) === 1)
        .map(([normal, color]) => ({ normal, color }));
      if (stickers.length) pieces.push({ at, stickers });
    }
    return pieces;
  }

  // "R" turns the right side clockwise, "R'" the other way and "R2" twice. "z2" turns the whole cube.
  function parse(move) {
    const axis = axes[move[0]] || whole[move[0]];
    const quarters = move[1] === "2" ? 2 : move[1] === "'" ? -1 : 1;
    return { axis, angle: (-quarters * Math.PI) / 2, moves: (piece) => move[0] in whole || dot(piece.at, axis) === 1 };
  }

  function turn(pieces, sequence) {
    for (const move of sequence.split(" ").filter(Boolean)) {
      const { axis, angle, moves } = parse(move);
      const place = (v) => spin(v, axis, angle).map((n) => Math.round(n) + 0);
      for (const piece of pieces.filter(moves)) {
        piece.at = place(piece.at);
        for (const sticker of piece.stickers) sticker.normal = place(sticker.normal);
      }
    }
    return pieces;
  }

  // Where the viewer is: above the front right edge.
  function view(scale) {
    const yaw = 0.75;
    const pitch = 0.6;
    const eye = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
    const up = cross(eye, right);
    const point = (v) => [dot(v, right) * scale, -dot(v, up) * scale];
    const text = (p) => p.map((n) => +n.toFixed(1)).join(" ");
    return { eye, point, text };
  }

  // SVG paths for the cube, seen from above its front right edge. `move` is a turn that is
  // `progress` (0 to 1) of the way through.
  function draw(pieces, { move = "U", progress = 0, scale = 50 } = {}) {
    const { eye, point, text } = view(scale);

    const { axis, angle, moves } = parse(move);
    const layer = (piece) => Math.round(dot(piece.at, axis)) * Math.sign(dot(axis, eye) || 1);
    const order = [...pieces].sort((a, b) => {
      if (layer(a) !== layer(b)) return layer(a) - layer(b);
      const depth = (p) => dot(moves(p) ? spin(p.at, axis, angle * progress) : p.at, eye);
      return depth(a) - depth(b);
    });

    let svg = "";
    for (const piece of order) {
      const place = (v) => (progress && moves(piece) ? spin(v, axis, angle * progress) : v);
      const center = place(piece.at);
      for (const [normal] of faces) {
        const out = place(normal);
        if (dot(out, eye) < 0.001) continue;
        const u = place([normal[1], normal[2], normal[0]]);
        const v = cross(out, u);
        const middle = mix(center, 1, out, 0.5);
        const quad = (size) =>
          [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => point(mix(middle, 1, u, a * size, v, b * size)));
        svg += `<path fill="${ink}" stroke="${ink}" stroke-width="${scale * 0.09}" stroke-linejoin="round" d="M${quad(0.5).map(text).join("L")}Z"/>`;
        const sticker = piece.stickers.find((s) => dot(s.normal, normal) === 1);
        if (!sticker) continue;
        const corners = quad(0.42);
        const towards = (a, b) => text([a[0] + (b[0] - a[0]) * 0.2, a[1] + (b[1] - a[1]) * 0.2]);
        const path = corners.map((corner, i) => {
          const before = corners[(i + 3) % 4];
          const after = corners[(i + 1) % 4];
          return `${i ? "L" : "M"}${towards(corner, before)}Q${text(corner)} ${towards(corner, after)}`;
        });
        svg += `<path fill="${sticker.color}" d="${path.join("")}Z"/>`;
      }
    }
    return svg;
  }

  // An arrow around the side that turns, on the half that faces the viewer.
  function arrow(move, scale = 50) {
    const { eye, point, text } = view(scale);
    const { axis, angle } = parse(move);
    const facing = mix(eye, 1, axis, -dot(axis, eye));
    const length = Math.hypot(...facing);
    const arc = Array.from({ length: 21 }, (_, i) =>
      point(mix(spin(facing.map((n) => n / length), axis, Math.sign(angle) * (i / 20 - 0.5) * 1.5), 2.05, axis, 1.15)));
    const [[ax, ay], , [bx, by]] = arc.slice(-3);
    const size = Math.hypot(bx - ax, by - ay);
    const [dx, dy] = [(bx - ax) / size, (by - ay) / size];
    const head = [-1, 1].map((s) => [bx - 17 * dx + s * 17 * dy, by - 17 * dy - s * 17 * dx]);
    const d = `M${arc.map(text).join("L")}M${text(head[0])}L${text(arc[20])}L${text(head[1])}`;
    const line = `<path fill="none" stroke-linecap="round" stroke-linejoin="round" d="${d}"`;
    return `${line} stroke="#fff" stroke-width="17"/>${line} stroke="#087fe3" stroke-width="9"/>`;
  }

  return { create, turn, draw, arrow };
})();
