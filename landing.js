const menu = document.querySelector(".menu");
const navigation = document.querySelector("nav");

function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  navigation.classList.toggle("open", open);
}

menu.hidden = false;
menu.addEventListener("click", () => setMenu(!navigation.classList.contains("open")));
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && navigation.classList.contains("open")) {
    setMenu(false);
    menu.focus();
  }
});

// Open the right store on phones. Keep the download section as a fallback.
const downloads = document.querySelectorAll("[data-get]");
const chooser = document.querySelector("#get-app");
const stores = document.querySelector(".intro .stores");

const store = /Android/i.test(navigator.userAgent) ? "play.google.com"
  : /iPhone|iPad|iPod/i.test(navigator.userAgent) ? "apps.apple.com" : null;

if (store) {
  for (const link of downloads) link.href = stores.querySelector(`[href*="${store}"]`).href;
} else if (chooser.showModal) {
  chooser.append(document.querySelector("#download figure").cloneNode(true), stores.cloneNode(true));
  for (const link of downloads) {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", (event) => {
      event.preventDefault();
      chooser.showModal();
    });
  }
}

chooser.addEventListener("click", (event) => {
  if (event.target !== chooser) return;
  const { left, right, top, bottom } = chooser.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
    chooser.close();
  }
});

// On phones, keep the download button within reach between the hero and the download section.
const sticky = document.querySelector(".sticky");
const covered = new Set();
const watchStores = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) covered[isIntersecting ? "add" : "delete"](target);
  sticky.classList.toggle("show", covered.size === 0);
});
for (const place of document.querySelectorAll(".hero .stores, .try, #download, footer")) watchStores.observe(place);

// The cube that is one turn from solved
const attempt = document.querySelector(".try");
const picture = attempt.querySelector(".stage svg");
const turnButton = attempt.querySelector(".turn");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const cube = Cube.turn(Cube.create(), "U'");
let solved = false;
const words = {
  turn: turnButton.textContent,
  again: turnButton.dataset.again,
  unsolved: picture.getAttribute("aria-label"),
  solved: picture.dataset.solved,
};
let turning = false;
let visible = false;

function drawCube(progress = 0, move = "U") {
  picture.innerHTML = Cube.draw(cube, { move, progress });
}

function turnCube() {
  if (turning) return;
  turning = true;
  const move = solved ? "U'" : "U";
  const start = performance.now();
  const length = calm.matches ? 0 : 520;
  requestAnimationFrame(function frame(now) {
    const time = length ? Math.min(1, Math.max(0, (now - start) / length)) : 1;
    if (time < 1) {
      drawCube(1 - (1 - time) ** 3, move);
      requestAnimationFrame(frame);
      return;
    }
    Cube.turn(cube, move);
    drawCube();
    turning = false;
    solved = !solved;
    showResult();
  });
}

function showResult() {
  attempt.classList.toggle("solved", solved);
  for (const part of attempt.querySelectorAll(".after")) part.hidden = !solved;
  for (const part of attempt.querySelectorAll(".before")) part.hidden = solved;
  turnButton.textContent = solved ? words.again : words.turn;
  picture.setAttribute("aria-label", solved ? words.solved : words.unsolved);
  attempt.querySelector(".confetti")?.remove();
  if (!solved || calm.matches) return;
  const confetti = document.createElement("div");
  confetti.className = "confetti";
  for (let i = 0; i < 18; i++) {
    const piece = document.createElement("i");
    const angle = (i / 18) * Math.PI * 2;
    const reach = 9 + (i % 3) * 2.2;
    piece.style.cssText = `--x:${(Math.cos(angle) * reach).toFixed(1)}rem;--y:${(Math.sin(angle) * reach).toFixed(1)}rem;--r:${i * 47}deg`;
    confetti.append(piece);
  }
  picture.parentElement.prepend(confetti);
}

// A small nudge now and then shows which layer wants to move.
function nudge(now) {
  if (!visible || solved || calm.matches) return;
  if (!turning) {
    const time = (now % 2600) / 700;
    drawCube(time < 1 ? 0.13 * Math.sin(time * Math.PI) : 0);
  }
  requestAnimationFrame(nudge);
}

drawCube();
turnButton.addEventListener("click", turnCube);
picture.addEventListener("click", () => { if (!solved) turnCube(); });
new IntersectionObserver(([entry]) => {
  const appeared = entry.isIntersecting && !visible;
  visible = entry.isIntersecting;
  if (appeared) requestAnimationFrame(nudge);
}).observe(picture);
