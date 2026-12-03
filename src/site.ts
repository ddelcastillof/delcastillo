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

// Copy the citation shown in the same <details>.
for (const button of document.querySelectorAll<HTMLButtonElement>('.copy')) {
  const label = button.textContent;
  button.hidden = false;
  button.addEventListener('click', async () => {
    const text = button.closest('details')?.querySelector('.cite-text')?.textContent ?? '';
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return; // clipboard blocked: the citation text is still there to select
    }
    button.textContent = button.dataset.copied ?? label;
    setTimeout(() => { button.textContent = label; }, 2000);
  });
}

// Keep the reader's place when switching language: /#teaching → /es/#teaching.
document.querySelector<HTMLAnchorElement>('.lang-switch')?.addEventListener('click', event => {
  (event.currentTarget as HTMLAnchorElement).hash = location.hash;
});

// Type filter on the publications pages: All · Articles · Abstracts & talks.
const filter = document.querySelector<HTMLElement>('.pub-filter');
if (filter) {
  const buttons = filter.querySelectorAll<HTMLButtonElement>('button');
  filter.hidden = false;
  for (const button of buttons) {
    button.addEventListener('click', () => {
      for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
      const type = button.dataset.filter;
      for (const pub of document.querySelectorAll<HTMLElement>('.pub')) {
        pub.hidden = type !== 'all' && pub.dataset.type !== type;
      }
      for (const group of document.querySelectorAll<HTMLElement>('.year-group')) {
        group.hidden = !group.querySelector('.pub:not([hidden])');
      }
    });
  }
}
