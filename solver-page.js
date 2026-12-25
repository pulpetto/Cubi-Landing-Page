// The cube solver page: colors go in, one turn at a time comes out. solver.js does the thinking.
(() => {
  const names = { Y: "yellow", W: "white", G: "green", B: "blue", R: "red", O: "orange" };
  const steps = [
    ["Almost there", "You’re only a few turns away."],
    ["Make the white cross", "First, the four white edges go around the yellow center, like the petals of a daisy. Then each one goes down to the white side."],
    ["Add the white corners", "Four corners finish the white side at the bottom."],
    ["Fill in the middle layer", "Four edges without yellow go between the corners you just placed."],
    ["Make the yellow cross", "Now the top. Look only at its yellow edges for this one."],
    ["Match the yellow edges", "The cross is there. Now its sides have to match the centers."],
    ["Bring the yellow corners home", "Each corner goes where its three colors belong, even if it’s still twisted."],
    ["Twist the last corners", "Hold on to the cube the same way until the end. The lower layers will look broken in between. That’s normal."],
  ];
  const done = ["", "White cross done!", "White side done!", "Two layers done!", "Yellow cross done!", "Yellow edges done!", "Every corner is home!"];
  const times = (n) => ["", "once", "twice", "three times", "four times", "five times"][n];
  // What a group of turns is for. The moves are the ones in the guide.
  const why = {
    near: () => "Your cube needs so few turns that we can skip the steps.",
    petal: ({ color }) => `Bring the white and ${names[color]} edge up next to the yellow center, with its white side on top.`,
    home: ({ color }) => `The white and ${names[color]} edge can go straight to its place on the white side.`,
    drop: ({ color }) => `Line up the ${names[color]} side of a petal with the ${names[color]} center. Then turn that side twice to send it down.`,
    corner: ({ colors: [a, b], rounds }) => `Hold the white, ${names[a]} and ${names[b]} corner at the top front right, above its home. Then do R U R' U' ${times(rounds)}, until it drops in.`,
    popCorner: () => "A white corner is stuck at the bottom the wrong way. Hold it at the front right and do R U R' U' once to pop it out.",
    right: ({ colors: [a, b] }) => `The ${names[a]} and ${names[b]} edge belongs on the right. Line it up with the ${names[a]} center, then send it there.`,
    left: ({ colors: [a, b] }) => `The ${names[a]} and ${names[b]} edge belongs on the left. Line it up with the ${names[a]} center, then send it there.`,
    popEdge: () => "An edge is stuck in the middle layer. Put another edge in its place to bring it back to the top.",
    dot: () => "There’s no yellow edge on top yet, only the dot in the middle. These moves make an L.",
    angle: () => "The yellow edges make an L. Hold it so it points to the back and the left, then do F R U R' U' F' twice.",
    line: () => "The yellow edges make a line. Hold it from left to right, then do F R U R' U' F' once.",
    lineUp: () => "Turn the top until every edge matches its side.",
    edges: () => "Two neighboring edges match their sides. Hold them at the back and the right, then swap the other two.",
    edgesAcross: () => "The two matching edges are opposite each other. Do the moves once and you’ll get two neighbors.",
    cornersHome: ({ rounds }) => `One corner is already home. Hold it at the front right and move the other three around, ${times(rounds)}.`,
    cornersNone: () => "No corner is home yet. Do the moves once and one will be.",
    twist: ({ rounds }) => `Hold a twisted corner at the front right. Do R' D' R D ${times(rounds)}, until its yellow side is on top.`,
    twistNext: ({ rounds }) => `Turn only the top to bring in the next twisted corner. Then do R' D' R D ${times(rounds)}.`,
    last: () => "Turn the top to line everything up.",
  };
  const now = {
    U: "Turn the top. Its front row goes left.", "U'": "Turn the top. Its front row goes right.",
    D: "Turn the bottom. Its front row goes right.", "D'": "Turn the bottom. Its front row goes left.",
    R: "Turn the right side up, away from you.", "R'": "Turn the right side down, toward you.",
    L: "Turn the left side down, toward you.", "L'": "Turn the left side up, away from you.",
    F: "Turn the front clockwise.", "F'": "Turn the front counterclockwise.",
    B: "Turn the back. Its top row goes left.", "B'": "Turn the back. Its top row goes right.",
    U2: "Turn the top twice.", D2: "Turn the bottom twice.", R2: "Turn the right side twice.",
    L2: "Turn the left side twice.", F2: "Turn the front twice.", B2: "Turn the back twice.",
  };

  // The order you see the sides in, how to get to each one, and which sides are above, right, below and left.
  const tour = [
    ["F", "Hold your cube with the <strong>yellow center on top</strong> and the <strong>green center facing you</strong>. Tap the colors you see, row by row.", "URDL"],
    ["R", "Turn the whole cube so the <strong>orange center</strong> faces you. Yellow stays on top.", "UBDF"],
    ["B", "Once more, so the <strong>blue center</strong> faces you. Yellow stays on top.", "ULDR"],
    ["L", "Once more, so the <strong>red center</strong> faces you. Yellow stays on top.", "UFDB"],
    ["U", "Go back to green in front. Tip the cube toward you to see the <strong>yellow side</strong>, with green below it.", "BRFL"],
    ["D", "Go back to green in front. Tip the cube away from you to see the <strong>white side</strong>, with green above it.", "FRBL"],
  ];
  const first = (side) => Solver.sides.indexOf(side) * 9;
  const blank = () => Solver.solved.map((color, i) => (i % 9 === 4 ? color : null));
  const order = tour.flatMap(([side]) => [0, 1, 2, 3, 5, 6, 7, 8].map((i) => first(side) + i));

  const root = document.querySelector(".solver");
  const $ = (selector) => root.querySelector(selector);
  const enter = $(".enter");
  const solve = $(".solve");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const capital = (text) => text[0].toUpperCase() + text.slice(1);
  const and = (list) => list.join(" and ");

  let state = blank();
  let cursor = order[0];
  let undo = [];
  let bad = [];
  let ready = false; // every square is filled in and the cube can be solved
  let screens = [];
  let at = 0;
  let frame = 0;

  // The colors survive a reload, but not a closed tab.
  const key = "cubi-solver";
  const save = () => {
    try { sessionStorage.setItem(key, JSON.stringify({ state, at: solve.hidden ? null : at })); } catch {}
  };

  /* Entering colors */

  const button = (parent, className, onClick) => {
    const element = document.createElement("button");
    element.type = "button";
    element.className = className;
    element.addEventListener("click", onClick);
    parent.append(element);
    return element;
  };
  const side = () => Solver.sides[Math.floor(cursor / 9)];
  const cells = Array.from({ length: 9 }, (_, i) => button($(".cells"), "", () => {
    if (i === 4) return;
    cursor = first(side()) + i;
    drawEnter();
  }));
  for (const color of "YWGBRO") {
    const swatch = button($(".colors"), "", () => paint(color));
    swatch.innerHTML = `<i style="background:${Solver.hex[color]}"></i>${capital(names[color])}`;
  }
  const net = tour.map(([name]) => {
    const face = button($(".net"), "", () => {
      const start = first(name);
      cursor = order.find((i) => i >= start && i < start + 9 && !state[i]) ?? start;
      drawEnter();
    });
    face.style.gridArea = name;
    return [name, face];
  });

  function paint(color) {
    undo.push([cursor, state[cursor]]);
    state[cursor] = color;
    bad = bad.filter((i) => i !== cursor);
    const from = order.indexOf(cursor);
    cursor = [...order.slice(from), ...order.slice(0, from)].find((i) => !state[i]) ?? cursor;
    drawEnter();
    if (!state.includes(null)) checkCube();
  }

  function drawEnter() {
    const left = state.filter((color) => !color).length;
    const [name, hold, around] = tour.find(([letter]) => letter === side());
    $(".hold").innerHTML = left ? hold : "That’s all six sides. To change a square, tap it and then its color.";
    $(".cells").setAttribute("aria-label", `The side with the ${names[Solver.center(state, name)]} center`);
    [...$(".face").querySelectorAll(":scope > i")].forEach((bar, i) => {
      bar.style.background = Solver.hex[Solver.center(state, around[i])];
    });
    cells.forEach((cell, i) => {
      const place = first(name) + i;
      const color = state[place];
      cell.style.background = color ? Solver.hex[color] : "";
      cell.className = `${place === cursor ? "current" : ""} ${bad.includes(place) ? "bad" : ""}`;
      cell.disabled = i === 4;
      cell.setAttribute("aria-label", `Row ${Math.floor(i / 3) + 1}, square ${(i % 3) + 1}: ${color ? names[color] : "empty"}`);
      cell.setAttribute("aria-pressed", String(place === cursor));
    });
    for (const [letter, face] of net) {
      const colors = state.slice(first(letter), first(letter) + 9);
      face.innerHTML = colors.map((color, i) =>
        `<i class="${bad.includes(first(letter) + i) ? "bad" : ""}" style="${color ? `background:${Solver.hex[color]}` : ""}"></i>`).join("");
      face.setAttribute("aria-pressed", String(letter === name));
      const empty = colors.filter((color) => !color).length;
      face.setAttribute("aria-label", `${capital(names[colors[4]])} side, ${empty ? `${plural(empty, "square")} left` : "filled in"}`);
    }
    $(".undo").disabled = !undo.length;
    if (left) ready = false;
    $(".start").hidden = !ready;
    if (left) $(".problem[role]").hidden = true;
    save();
  }

  const advice = {
    count: ({ extra, short, counts }) =>
      `Every color has 9 squares, but you have ${and(extra.map((c) => `${counts[c]} ${names[c]}`))} and only ${and(short.map((c) => `${counts[c] || 0} ${names[c]}`))}. Compare your cube with the picture below.`,
    piece: ({ colors }) => `No piece on a cube is ${and(colors.map((c) => names[c]))}. Check the marked squares, and that you held the cube as described.`,
    twice: ({ colors }) => `The ${and(colors.map((c) => names[c]))} piece is there twice. Check the marked squares.`,
    mixed: () => "This cube can’t be solved by turning. Check your colors first. If they’re right, some pieces were put back in the wrong place. Take the cube apart and put it back together solved.",
    twisted: ({ clockwise }) => `Check your colors first. If they’re right, one corner was twisted by force, and no turns can fix that. Twist it back: hold the cube with yellow on top and green in front, grab the corner at the <strong>top front right</strong> and twist it a third of the way <strong>${clockwise ? "clockwise" : "counterclockwise"}</strong>. <button type="button" class="untwist">I’ve twisted it</button>`,
    flipped: () => "Check your colors first. If they’re right, one edge was put back the wrong way round, and no turns can fix that. Carefully pop out any one edge, flip it and push it back in. Then enter your colors again.",
    swapped: () => "Check your colors first. If they’re right, two pieces were swapped when the cube was taken apart, and no turns can fix that. Take the cube apart and put it back together solved.",
  };

  function checkCube() {
    const box = $(".problem[role]");
    const problem = Solver.problem(state);
    bad = problem ? problem.spots : [];
    ready = !problem;
    if (bad.length && !bad.includes(cursor)) cursor = bad.find((i) => i % 9 !== 4);
    drawEnter();
    box.hidden = !problem;
    if (problem) {
      box.innerHTML = `<p>${advice[problem.kind](problem)}</p>`;
      box.querySelector(".untwist")?.addEventListener("click", () => {
        state = Solver.twist(state, problem.clockwise);
        undo = [];
        checkCube();
      });
    }
    $(".start").textContent = Solver.isSolved(state) ? "It’s already solved!" : "Show my first turn";
    $(".start").disabled = Solver.isSolved(state);
    (problem ? box : $(".start")).scrollIntoView({ block: "nearest", behavior: calm.matches ? "auto" : "smooth" });
  }

  $(".undo").addEventListener("click", () => {
    [cursor, state[cursor]] = undo.pop();
    bad = [];
    drawEnter();
    if (!state.includes(null)) checkCube();
  });
  function reset() {
    state = blank();
    cursor = order[0];
    undo = [];
    bad = [];
    solve.hidden = true;
    enter.hidden = false;
    drawEnter();
  }
  $(".clear").addEventListener("click", reset);
  $(".example button").addEventListener("click", () => {
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const mix = Array.from({ length: 30 }, () => pick([..."URFDLB"]) + pick(["", "'", "2"]));
    state = Solver.turn(Solver.solved, mix);
    undo = [];
    begin();
  });
  $(".start").addEventListener("click", () => begin());
  enter.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const color = event.key.toUpperCase();
    if (names[color]) paint(color);
    else if (event.key === "Backspace" && undo.length) $(".undo").click();
    else return;
    event.preventDefault();
  });

  /* Solving */

  // One screen for the start of every step, one for every turn and one for the end.
  function begin(from = 0) {
    const plan = Solver.solve(state);
    // Turning the whole cube isn’t counted.
    const counts = (move) => move[0] !== "y";
    const total = plan.reduce((sum, group) => sum + group.moves.filter(counts).length, 0);
    let cube = state;
    let step = null;
    let turned = 0;
    screens = [];
    for (const group of plan) {
      if (group.step !== step) {
        screens.push({ step: group.step, before: step, cube, left: total - turned });
        step = group.step;
      }
      group.moves.forEach((move, i) => {
        screens.push({ step, group, i, move, cube, left: total - turned });
        cube = Solver.turn(cube, [move]);
        turned += counts(move);
      });
    }
    screens.push({ step: 8, cube, end: true });
    at = Math.min(from, screens.length - 1);
    enter.hidden = true;
    solve.hidden = false;
    drawSolve();
    if (root.getBoundingClientRect().top < 0) root.scrollIntoView();
  }

  const facing = (cube, move) => names[Solver.center(Solver.turn(cube, [move]), "F")];

  function drawCube(progress = 0) {
    const { cube, move } = screens[at];
    $(".solve svg").innerHTML =
      Cube.draw(Solver.pieces(cube), { move, progress }) + (move && !progress ? Cube.arrow(move) : "");
  }

  function drawSolve() {
    const screen = screens[at];
    const { step, group, i, move, before, cube, end, left } = screen;
    const skipped = screens[0].step === 0;
    $(".progress").hidden = skipped;
    $(".progress").innerHTML = steps.slice(1).map(([title], k) => {
      const number = k + 1;
      const state = number === step ? "current" : number < step ? "done" : "";
      return `<li class="${state}"${state === "current" ? ' aria-current="step"' : ""} title="${title}"><span class="read">${title}${state === "done" ? ", done" : ""}</span><b aria-hidden="true">${state === "done" ? "✓" : number}</b></li>`;
    }).join("");
    const title = $(".solve h2");
    title.textContent = end ? "Solved!" : step ? `Step ${step}: ${steps[step][0]}` : steps[0][0];
    if (end) {
      $(".why").innerHTML = "You turned a mess into this. Next time, do it <strong>without help</strong>: Cubi teaches you the same seven steps, two minutes at a time. Your first lesson is free.";
    } else if (group) {
      $(".why").textContent = why[group.kind](group);
    } else {
      // A step that starts: what's done, what comes next and where to read more.
      const praise = before
        ? `<strong>${done[step - 1]}</strong> Want to do that without help next time? <a href="/#download">Learn it with Cubi</a>. `
        : step > 1 ? `<strong>You’ve already done ${plural(step - 1, "step")}</strong>, so we start here. ` : "";
      const link = step === 1
        ? ' <a href="/guides/white-cross/">More about the cross</a>'
        : step ? ' <a href="/guides/how-to-solve-a-3x3-cube/">Read the whole method</a>' : "";
      $(".why").innerHTML = praise + steps[step][1] + link;
    }
    $(".solve .moves").hidden = !group;
    $(".solve .moves").innerHTML = group
      ? `<code>${group.moves.map((m, k) =>
          `<b class="${k === i ? "current" : k < i ? "past" : ""}">${m[0] === "y" ? "↻<span class=\"read\">Turn the whole cube</span>" : m}</b>`).join(" ")}</code>`
      : "";
    $(".now").hidden = !group;
    $(".now").textContent = !move ? ""
      : move[0] === "y" ? `Turn the whole cube so ${facing(cube, move)} faces you. Yellow stays on top.` : now[move];
    $(".count").textContent = end ? "" : plural(left, "turn") + " left";
    $(".forward").textContent = group ? "Done, next" : step ? `Start step ${step}` : "Start";
    $(".buttons").hidden = !!end;
    $(".backward").disabled = !at;
    $(".finished").hidden = !end;
    $(".fix").hidden = !!end;
    solve.classList.toggle("reading", !group);
    drawCube();
    save();
  }

  function go(to) {
    cancelAnimationFrame(frame);
    frame = 0;
    at = Math.max(0, Math.min(to, screens.length - 1));
    drawSolve();
    if (screens[at].end) $(".solve h2").focus({ preventScroll: true });
  }

  function next() {
    // A second tap skips the animation.
    if (frame || !screens[at].move || calm.matches) return go(at + 1);
    const start = performance.now();
    frame = requestAnimationFrame(function draw(time) {
      const part = Math.min(1, Math.max(0, (time - start) / 380));
      if (part === 1) return go(at + 1);
      drawCube(1 - (1 - part) ** 3 || 0.001);
      frame = requestAnimationFrame(draw);
    });
  }

  $(".forward").addEventListener("click", next);
  $(".backward").addEventListener("click", () => go(frame ? at : at - 1));
  $(".again").addEventListener("click", reset);
  // Back to the colors, filled in with how the cube should look, so only the differences need fixing.
  $(".fix button").addEventListener("click", () => {
    cancelAnimationFrame(frame);
    frame = 0;
    state = ["", "y", "y'", "y2"].map((move) => Solver.turn(screens[at].cube, move ? [move] : []))
      .find((cube) => Solver.center(cube, "F") === "G");
    undo = [];
    cursor = order[0];
    solve.hidden = true;
    enter.hidden = false;
    checkCube();
    $(".hold").innerHTML = "This is how your cube should look now, with yellow on top and green in front. Tap the squares that are different, then their color.";
  });

  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (saved?.state.length === 54) {
      state = saved.state;
      cursor = order.find((i) => !state[i]) ?? order[0];
      if (saved.at !== null && !Solver.problem(state)) begin(saved.at);
    }
  } catch {}
  if (solve.hidden) {
    enter.hidden = false;
    drawEnter();
    if (!state.includes(null)) checkCube();
  }
})();
