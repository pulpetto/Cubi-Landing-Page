// Solves a 3×3 the way the guide teaches it: the seven steps of the beginner's method.
// A cube is a list of 54 letters (W Y G B R O): the sides U R F D L B, each read row by row.
// Yellow is on top and green in front, as in the app. Needs cube.js.
const Solver = (() => {
  const sides = "URFDLB";
  // For each side: where it points, and where its columns and rows go.
  const views = {
    U: [[0, 1, 0], [1, 0, 0], [0, 0, 1]],
    R: [[1, 0, 0], [0, 0, -1], [0, -1, 0]],
    F: [[0, 0, 1], [1, 0, 0], [0, -1, 0]],
    D: [[0, -1, 0], [1, 0, 0], [0, 0, -1]],
    L: [[-1, 0, 0], [0, 0, 1], [0, -1, 0]],
    B: [[0, 0, -1], [-1, 0, 0], [0, -1, 0]],
  };
  const hex = { W: "#ffffff", Y: "#ffcd00", G: "#58cc02", B: "#15a9f5", R: "#ff5154", O: "#ff9600" };
  const solved = [..."YOGWRB"].flatMap((color) => Array(9).fill(color));

  const spots = [...sides].flatMap((side) => {
    const [normal, right, down] = views[side];
    return [...Array(9).keys()].map((i) => ({
      normal,
      at: normal.map((n, k) => n + right[k] * ((i % 3) - 1) + down[k] * (Math.floor(i / 3) - 1)),
    }));
  });
  const index = new Map(spots.map((spot, i) => [`${spot.at}|${spot.normal}`, i]));

  // The pieces that cube.js turns and draws.
  function pieces(state) {
    const byPlace = new Map();
    spots.forEach(({ at, normal }, i) => {
      if (!byPlace.has(`${at}`)) byPlace.set(`${at}`, { at: [...at], stickers: [] });
      byPlace.get(`${at}`).stickers.push({ normal: [...normal], color: hex[state[i]] || state[i] });
    });
    return [...byPlace.values()];
  }

  // Where every sticker goes in a turn.
  const goes = {};
  for (const letter of "URFDLBy") for (const suffix of ["", "'", "2"]) {
    const move = letter + suffix;
    goes[move] = [];
    for (const { at, stickers } of Cube.turn(pieces([...Array(54).keys()]), move)) {
      for (const { normal, color } of stickers) goes[move][color] = index.get(`${at}|${normal}`);
    }
  }

  function turn(state, moves) {
    for (const move of moves) {
      const next = [];
      state.forEach((color, i) => { next[goes[move][i]] = color; });
      state = next;
    }
    return state;
  }

  // The sticker that a piece, such as UFR, has on a side.
  const spot = (piece, side) => {
    const at = [0, 0, 0];
    for (const letter of piece) views[letter][0].forEach((n, k) => { at[k] += n; });
    return index.get(`${at}|${views[side][0]}`);
  };
  const center = (state, side) => state[sides.indexOf(side) * 9 + 4];
  const colors = (state, piece) => [...piece].map((side) => state[spot(piece, side)]);
  const fits = (state, piece) => [...piece].every((side) => state[spot(piece, side)] === center(state, side));
  // The piece belongs here, even if it's twisted.
  const belongs = (state, piece) =>
    colors(state, piece).sort().join() === [...piece].map((side) => center(state, side)).sort().join();
  const isSolved = (state) => state.every((color, i) => color === state[Math.floor(i / 9) * 9 + 4]);

  // Corners are listed clockwise from the top or bottom. Edges start with the top or bottom, or else front or back.
  const corners = ["URF", "UFL", "ULB", "UBR", "DFR", "DLF", "DBL", "DRB"];
  const edges = ["UR", "UF", "UL", "UB", "DR", "DF", "DL", "DB", "FR", "FL", "BL", "BR"];

  const odd = (order) => {
    let swaps = 0;
    order.forEach((a, i) => order.slice(i + 1).forEach((b) => { swaps += a > b; }));
    return swaps % 2;
  };

  // Finds out whether a cube can be solved by turning. Returns null, or what's wrong and which stickers show it.
  function problem(state) {
    const counts = {};
    for (const color of state) counts[color] = (counts[color] || 0) + 1;
    const extra = Object.keys(hex).filter((color) => counts[color] > 9);
    const short = Object.keys(hex).filter((color) => (counts[color] || 0) < 9);
    if (extra.length) return { kind: "count", extra, short, counts, spots: [] };

    const seen = new Map();
    const totals = {};
    for (const [group, names] of [["corners", corners], ["edges", edges]]) {
      const homes = names.map((name) => colors(solved, name).join(""));
      const order = [];
      totals[group] = 0;
      for (const name of names) {
        const now = colors(state, name);
        const places = [...name].map((side) => spot(name, side));
        const twist = now.findIndex((_, i) => homes.includes([...now.slice(i), ...now.slice(0, i)].join("")));
        if (twist < 0) return { kind: "piece", colors: now, spots: places };
        const home = homes.indexOf([...now.slice(twist), ...now.slice(0, twist)].join(""));
        const key = homes[home];
        if (seen.has(key)) return { kind: "twice", colors: now, spots: [...seen.get(key), ...places] };
        seen.set(key, places);
        order.push(home);
        totals[group] += twist;
      }
      totals[`${group}Odd`] = odd(order);
    }
    const twisted = totals.corners % 3 !== 0;
    const flipped = totals.edges % 2 !== 0;
    const swapped = totals.cornersOdd !== totals.edgesOdd;
    if (twisted + flipped + swapped > 1) return { kind: "mixed", spots: [] };
    if (twisted) {
      const clockwise = !problem(twist(state, true));
      return { kind: "twisted", clockwise, spots: [] };
    }
    if (flipped) return { kind: "flipped", spots: [] };
    if (swapped) return { kind: "swapped", spots: [] };
    return null;
  }

  // Twists the corner at the top front right by hand, a third of the way round.
  function twist(state, clockwise) {
    const places = [..."URF"].map((side) => spot("URF", side));
    const next = [...state];
    places.forEach((place, i) => { next[places[(i + (clockwise ? 1 : 2)) % 3]] = state[place]; });
    return next;
  }

  const list = (text) => text.split(" ");
  const TRIGGER = list("R U R' U'");
  const RIGHT = list("U R U' R' U' F' U F");
  const LEFT = list("U' L' U L U F U' F'");
  const CROSS = list("F R U R' U' F'");
  const EDGES = list("R U R' U R U2 R' U");
  const CORNERS = list("U R U' L' U R' U' L");
  const DOWN = list("R' D' R D");
  const repeat = (moves, times) => Array(times).fill(moves).flat();
  const around = (letter) => [[], [letter], [`${letter}'`], [`${letter}2`]];

  // Ways to turn the top and then the whole cube so that `test` is true, shortest first.
  const ways = (state, test, { top = true, whole = true } = {}) =>
    (top ? around("U") : [[]])
      .flatMap((u) => (whole ? around("y") : [[]]).map((y) => [...u, ...y]))
      .filter((moves) => test(turn(state, moves)))
      .sort((a, b) => a.length - b.length);

  const roundsUntil = (state, moves, test) => {
    for (let n = 0; n < 6; n++, state = turn(state, moves)) if (test(state)) return n;
    throw new Error("The moves never got there");
  };

  // Every solution up to three turns, for cubes that are nearly done.
  function finish(state, depth, last = "") {
    if (isSolved(state)) return [];
    if (!depth) return null;
    let best = null;
    for (const move of Object.keys(goes)) {
      if (move[0] === "y" || move[0] === last) continue;
      const rest = finish(turn(state, [move]), depth - 1, move[0]);
      if (rest && (!best || rest.length + 1 < best.length)) best = [move, ...rest];
    }
    return best;
  }

  // The shortest way to get one more white edge next to the yellow center or home. `whites` is where
  // the white stickers of the four edges are.
  function nextPetal(whites, homes) {
    const petals = [..."FRBL"].map((side) => spot(`U${side}`, "U"));
    const good = (places) => places.map((place, i) => place === homes[i] || petals.includes(place));
    const count = (places) => good(places).filter(Boolean).length;
    const goal = count(whites) + 1;
    const seen = new Set([`${whites}`]);
    // Turns that are easy to see come first.
    const turns = [..."FRULDB"].flatMap((side) => [side, `${side}'`, `${side}2`]);
    let line = [[whites, []]];
    while (line.length) {
      const next = [];
      for (const [places, moves] of line) for (const move of turns) {
        const after = places.map((place) => goes[move][place]);
        if (seen.has(`${after}`)) continue;
        seen.add(`${after}`);
        const path = [...moves, move];
        if (count(after) >= goal) {
          const was = good(whites);
          const which = good(after).findIndex((ok, i) => ok && !was[i]);
          return { moves: path, which, home: after[which] === homes[which] };
        }
        next.push([after, path]);
      }
      line = next;
    }
    throw new Error("No way to a petal");
  }

  // The whole way to a solved cube, as a list of { step, kind, moves } with what the words need.
  function solve(state) {
    const plan = [];
    let step = 1;
    const go = (kind, moves, more = {}) => {
      if (moves.length) plan.push({ step, kind, moves, ...more });
      state = turn(state, moves);
    };
    const near = finish(state, 3);
    if (near) {
      step = 0;
      go("near", near);
      return plan;
    }

    // 1. White cross: a daisy around the yellow center, then every petal goes down.
    const whiteHomes = () => [..."FRBL"].map((side) => spot(`D${side}`, "D"));
    for (;;) {
      const petalColors = [..."FRBL"].map((side) => center(state, side));
      const whites = petalColors.map((color) => {
        const piece = edges.find((name) => colors(state, name).sort().join() === [color, "W"].sort().join());
        return spot(piece, [...piece].find((side) => state[spot(piece, side)] === "W"));
      });
      const petals = [..."FRBL"].map((side) => spot(`U${side}`, "U"));
      if (whites.every((place, i) => place === whiteHomes()[i] || petals.includes(place))) break;
      const { moves, which, home } = nextPetal(whites, whiteHomes());
      go(home ? "home" : "petal", moves, { color: petalColors[which] });
    }
    for (;;) {
      const above = (s) => s[spot("UF", "U")] === "W" && s[spot("UF", "F")] === center(s, "F");
      const [way] = ways(state, above);
      if (!way) break;
      go("drop", [...way, "F2"], { color: center(turn(state, way), "F") });
    }

    // 2. White corners
    step = 2;
    const slots = ["DFR", "DLF", "DBL", "DRB"];
    while (!slots.every((slot) => fits(state, slot))) {
      const above = (s) => colors(s, "URF").sort().join() === ["W", center(s, "F"), center(s, "R")].sort().join();
      const [best] = ways(state, above)
        .map((way) => ({ way, rounds: roundsUntil(turn(state, way), TRIGGER, (s) => fits(s, "DFR")) }))
        .sort((a, b) => a.way.length + a.rounds * 4 - b.way.length - b.rounds * 4);
      if (best) {
        const held = turn(state, best.way);
        go("corner", [...best.way, ...repeat(TRIGGER, best.rounds)], {
          rounds: best.rounds, colors: [center(held, "F"), center(held, "R")],
        });
      } else {
        const [way] = ways(state, (s) => colors(s, "DFR").includes("W") && !fits(s, "DFR"), { top: false });
        go("popCorner", [...way, ...TRIGGER]);
      }
    }

    // 3. Middle layer
    step = 3;
    while (!["FR", "FL", "BL", "BR"].every((slot) => fits(state, slot))) {
      const [way] = ways(state, (s) => !colors(s, "UF").includes("Y") && s[spot("UF", "F")] === center(s, "F"));
      if (way) {
        const held = turn(state, way);
        const right = held[spot("UF", "U")] === center(held, "R");
        go(right ? "right" : "left", [...way, ...(right ? RIGHT : LEFT)], {
          colors: [center(held, "F"), held[spot("UF", "U")]],
        });
      } else {
        const [hold] = ways(state, (s) => !fits(s, "FR"), { top: false });
        go("popEdge", [...hold, ...RIGHT]);
      }
    }

    // 4. Yellow cross
    step = 4;
    const yellow = (s) => [..."BRFL"].filter((side) => s[spot(`U${side}`, "U")] === "Y").join("");
    while (yellow(state) !== "BRFL") {
      if (!yellow(state)) { go("dot", CROSS); continue; }
      const [line] = ways(state, (s) => yellow(s) === "RL", { top: false });
      if (line) { go("line", [...line, ...CROSS]); continue; }
      const [angle] = ways(state, (s) => yellow(s) === "BL", { top: false });
      go("angle", [...angle, ...CROSS, ...CROSS]);
    }

    // 5. Yellow edges
    step = 5;
    const matching = (s) => [..."BRFL"].filter((side) => fits(s, `U${side}`)).join("");
    while (matching(state) !== "BRFL") {
      const [all] = ways(state, (s) => matching(s) === "BRFL", { whole: false });
      if (all) { go("lineUp", all); continue; }
      const [near] = ways(state, (s) => matching(s) === "BR");
      if (near) { go("edges", [...near, ...EDGES]); continue; }
      const [across] = ways(state, (s) => ["BF", "RL"].includes(matching(s)), { whole: false });
      go("edgesAcross", [...across, ...EDGES]);
    }

    // 6. Yellow corners home
    step = 6;
    const top = ["URF", "UFL", "ULB", "UBR"];
    const atHome = (s) => top.every((corner) => belongs(s, corner));
    while (!atHome(state)) {
      const [way] = ways(state, (s) => belongs(s, "URF"), { top: false });
      if (way) {
        const rounds = roundsUntil(turn(state, way), CORNERS, atHome);
        go("cornersHome", [...way, ...repeat(CORNERS, rounds)], { rounds });
      } else {
        go("cornersNone", CORNERS);
      }
    }

    // 7. Twist the last corners. Only the top turns between them.
    step = 7;
    const up = (s) => s[spot("URF", "U")] === "Y";
    for (let first = true; !top.every((corner) => state[spot(corner, "U")] === "Y"); first = false) {
      const [way] = ways(state, (s) => !up(s), { top: !first, whole: first });
      const rounds = roundsUntil(turn(state, way), DOWN, up);
      go(first ? "twist" : "twistNext", [...way, ...repeat(DOWN, rounds)], { rounds });
    }
    if (!isSolved(state)) go("last", ways(state, isSolved, { whole: false })[0]);
    return plan;
  }

  return { sides, hex, solved, pieces, turn, center, isSolved, problem, twist, solve };
})();
