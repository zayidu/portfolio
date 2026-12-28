// Day / dark mode. Loaded in <head> so a saved dark choice applies before first paint.
(() => {
  const STORAGE_KEY = 'portfolio-theme';
  const root = document.documentElement;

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

  const isDark = () => root.getAttribute('data-theme') === 'dark';

  const applyTheme = (theme) => {
    if (theme === 'dark') {
      root.setAttribute('data-theme', 'dark');
    } else {
      root.removeAttribute('data-theme');
    }

    const button = document.querySelector('[data-theme-toggle]');

    if (button) {
      button.setAttribute('aria-pressed', String(isDark()));
      button.title = isDark() ? button.dataset.titleDay : button.dataset.titleDark;
    }
  };

  applyTheme(readTheme());

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('[data-theme-toggle]');

    if (!button) {
      return;
    }

    button.hidden = false;
    applyTheme(isDark() ? 'dark' : 'day');

    button.addEventListener('click', () => {
      const theme = isDark() ? 'day' : 'dark';

      applyTheme(theme);
      saveTheme(theme);
    });
  });

  // Keep the EN and FR pages in step: other open tabs, and pages restored by Back.
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      applyTheme(event.newValue);
    }
  });

  window.addEventListener('pageshow', (event) => {
    const saved = readTheme();

    if (event.persisted && saved) {
      applyTheme(saved);
    }
  });
})();
