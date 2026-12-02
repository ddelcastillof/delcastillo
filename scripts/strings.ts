// UI text the build inserts into partials and publication lists, per language.

export type Lang = 'en' | 'es';
export type Strings = {
  navPublications: string; navTeaching: string; cvUrl: string;
  langSwitchLabel: string; langSwitchName: string; themeToggle: string;
  abstract: string; cite: string; copy: string; copied: string;
};

const CV_VIEWER = 'https://mozilla.github.io/pdf.js/web/viewer.html?file=https://raw.githubusercontent.com/ddelcastillof/cv';

export const strings: Record<Lang, Strings> = {
  en: {
    navPublications: 'Publications',
    navTeaching: 'Teaching',
    cvUrl: `${CV_VIEWER}/main/cv.pdf`,
    langSwitchLabel: 'ES',
    langSwitchName: 'Leer en español',
    themeToggle: 'Toggle dark mode',
    abstract: 'Abstract',
    cite: 'Cite',
    copy: 'Copy',
    copied: 'Copied',
  },
  es: {
    navPublications: 'Publicaciones',
    navTeaching: 'Docencia',
    cvUrl: `${CV_VIEWER}/feat/cv-spanish/cv.pdf`,
    langSwitchLabel: 'EN',
    langSwitchName: 'Read in English',
    themeToggle: 'Cambiar modo oscuro',
    abstract: 'Resumen',
    cite: 'Citar',
    copy: 'Copiar',
    copied: 'Copiado',
  },
};
