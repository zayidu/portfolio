// Day / dark mode. Loaded in <head> so a saved dark choice applies before first paint.
(() => {
  const STORAGE_KEY = "portfolio-theme";
  const root = document.documentElement;

  // Lets the styles know that scripts run (see .js in css/circuit.css)
  root.classList.add("js");

  // Opening: the name types first, the rest follows (see .intro in css/circuit.css).
  // Not for links to a section, nor for readers who prefer less motion.
  if (!location.hash && window.Highlight && CSS.highlights && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    root.classList.add("intro");
  }

  // Storage can be blocked (private browsing, strict settings): the toggle then
  // still works, the choice is just not remembered.
  const readTheme = () => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      return null;
    }
  };

  const saveTheme = (theme) => {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
      // Not remembered, see above.
    }
  };

  const isDark = () => root.getAttribute("data-theme") === "dark";

  const applyTheme = (theme) => {
    if (theme === "dark") {
      root.setAttribute("data-theme", "dark");
    } else {
      root.removeAttribute("data-theme");
    }

    const button = document.querySelector("[data-theme-toggle]");
    const bar = document.querySelector('meta[name="theme-color"]');

    if (bar) {
      bar.content = isDark() ? "#1f1613" : "#fafaf6";
    }

    if (button) {
      button.setAttribute("aria-pressed", String(isDark()));
      button.title = isDark() ? button.dataset.titleDay : button.dataset.titleDark;
    }
  };

  applyTheme(readTheme());

  document.addEventListener("DOMContentLoaded", () => {
    const button = document.querySelector("[data-theme-toggle]");

    if (!button) {
      return;
    }

    button.hidden = false;
    applyTheme(isDark() ? "dark" : "day");

    button.addEventListener("click", () => {
      const theme = isDark() ? "day" : "dark";
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

      saveTheme(theme);

      if (calm || !document.startViewTransition) {
        applyTheme(theme);
        return;
      }

      // The new colours open as a circle from the button
      const box = button.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      const radius = Math.hypot(Math.max(x, innerWidth - x), innerHeight);

      document
        .startViewTransition(() => applyTheme(theme))
        .ready.then(() =>
          root.animate(
            { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
            { duration: 750, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" },
          ),
        )
        .catch(() => {});
    });
  });

  // Keep the EN and FR pages in step: other open tabs, and pages restored by Back.
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) {
      applyTheme(event.newValue);
    }
  });

  window.addEventListener("pageshow", (event) => {
    const saved = readTheme();

    if (event.persisted && saved) {
      applyTheme(saved);
    }
  });
})();
