// Enhancements on top of the static pages. Everything here is optional:
// without JavaScript the pages still show all their content.

const html = document.documentElement;
const themeToggle = document.querySelector<HTMLButtonElement>('.theme-toggle');

/** An explicit choice (data-theme) wins; otherwise the OS setting decides. */
const isDark = (): boolean =>
  html.dataset.theme ? html.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;

if (themeToggle) {
  themeToggle.setAttribute('aria-pressed', String(isDark()));
  themeToggle.addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    html.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch { /* storage blocked: the choice lasts this visit */ }
    themeToggle.setAttribute('aria-pressed', String(next === 'dark'));
  });
}
