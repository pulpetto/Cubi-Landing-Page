// Apply a saved preference before the body is painted. Otherwise CSS follows the device.
(() => {
  const sheet = document.getElementById("dark-theme");
  const system = matchMedia(sheet.media);
  const bar = document.querySelector('meta[name="theme-color"]');
  const lightColor = bar.content;
  const key = "cubi-theme";
  let toggle;

  function apply(preference) {
    const manual = preference === "dark" || preference === "light";
    const dark = manual ? preference === "dark" : system.matches;
    sheet.media = manual ? (dark ? "all" : "not all") : system.media;
    bar.content = dark ? "#0e1c3b" : lightColor;
    if (toggle) {
      toggle.setAttribute("aria-pressed", String(dark));
      toggle.title = dark ? "Switch to light mode" : "Switch to dark mode";
    }
  }

  let choice;
  try {
    choice = localStorage.getItem(key);
  } catch {
    // The toggle still works when storage is disabled.
  }
  apply(choice);

  system.addEventListener("change", () => apply(choice));
  window.addEventListener("storage", (event) => {
    if (event.key === key || event.key === null) {
      choice = event.newValue;
      apply(choice);
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    toggle = document.querySelector(".theme-toggle");
    if (!toggle) return;
    apply(choice);
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      choice = toggle.getAttribute("aria-pressed") === "true" ? "light" : "dark";
      apply(choice);
      try {
        localStorage.setItem(key, choice);
      } catch {
        // Keep the choice for this page only.
      }
    });
  });
})();
