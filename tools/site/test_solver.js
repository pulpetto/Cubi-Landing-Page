// Checks solver.js on random cubes. Run it from the root of the site:
// /System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc tools/site/test_solver.js -- 5000
// The number is how many cubes. Run a few at once to check more in the same time.
load("cube.js");
load("solver.js");

const check = (ok, text) => { if (!ok) throw new Error(text); };
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const turns = [..."URFDLB"].flatMap((side) => [side, `${side}'`, `${side}2`]);
const scramble = (length) => Array.from({ length }, () => pick(turns));

// The letters and cube.js agree on what a solved cube held with yellow on top looks like.
const look = (pieces) => pieces.flatMap((p) => p.stickers.map((s) => `${p.at}|${s.normal.map((n) => n + 0)}|${s.color}`)).sort().join();
check(look(Solver.pieces(Solver.solved)) === look(Cube.turn(Cube.create(), "z2")), "solved cube differs");
check(Solver.solve(Solver.solved).length === 0, "a solved cube needs no turns");

const lengths = [];
const kinds = {};
const CUBES = Number(arguments[0]) || 5000;
for (let i = 0; i < CUBES; i++) {
  const mix = scramble(i % 40);
  const state = Solver.turn(Solver.solved, mix);
  check(!Solver.problem(state), `wrongly refused: ${mix.join(" ")}`);
  const plan = Solver.solve(state);
  const moves = plan.flatMap((group) => group.moves);
  // Turned by cube.js, not by the solver.
  const pieces = Cube.turn(Solver.pieces(state), moves.join(" "));
  for (const side of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const seen = new Set(pieces.flatMap((p) => p.stickers).filter((s) => `${s.normal.map((n) => n + 0)}` === `${side}`).map((s) => s.color));
    check(seen.size === 1, `not solved: ${mix.join(" ")}`);
  }
  check(plan.every((group, k) => !k || group.step >= plan[k - 1].step), "steps out of order");
  for (const group of plan) {
    kinds[group.kind] = (kinds[group.kind] || 0) + 1;
    // The guide says how many rounds each one takes.
    const allowed = { corner: [1, 3, 5], cornersHome: [1, 2], twist: [2, 4], twistNext: [2, 4] }[group.kind];
    check(!allowed || allowed.includes(group.rounds), `${group.kind} took ${group.rounds} rounds`);
  }
  if (i % 40 >= 25) lengths.push(moves.filter((move) => move[0] !== "y").length);

  // Cubes that can't be solved are recognized.
  const clockwise = i % 2 === 0;
  const twisted = Solver.problem(Solver.twist(state, clockwise));
  check(twisted.kind === "twisted" && twisted.clockwise === !clockwise, "twisted corner missed");
  const swap = (cube, a, b) => { const next = [...cube]; [next[a], next[b]] = [next[b], next[a]]; return next; };
  check(Solver.problem(swap(state, 7, 19)).kind === "flipped", "flipped edge missed"); // UF
  check(Solver.problem(swap(swap(state, 7, 5), 19, 10)).kind === "swapped", "swapped edges missed"); // UF and UR
  const spot = pick([...Array(54).keys()].filter((k) => k % 9 !== 4));
  const wrong = [...state];
  wrong[spot] = pick([..."WYGBRO"].filter((color) => color !== state[spot]));
  check(Solver.problem(wrong).kind === "count", "wrong sticker missed");
}
lengths.sort((a, b) => a - b);
const at = (part) => lengths[Math.floor((lengths.length - 1) * part)];
print(`${CUBES} cubes solved. Turns: ${at(0)} at least, ${at(0.5)} usually, ${at(1)} at most, 90% between ${at(0.05)} and ${at(0.95)}`);
print(JSON.stringify(kinds));
