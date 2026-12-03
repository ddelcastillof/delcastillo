// Builds the site into _site/: each page in src/pages/ gets its include and
// publication markers expanded; styles, images and site.js are copied alongside.

import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { dirname } from 'node:path';
import { escapeHtml, parseBib, renderAll, renderFeatured, type Entry } from './bib.ts';
import { strings, type Lang } from './strings.ts';

export const BASE_URL = 'https://ddelcastillof.github.io/delcastillo/';

export type PageInfo = {
  path: string;        // relative to src/pages: 'index.html', 'es/publications.html'
  lang: Lang; otherLang: Lang;
  root: string;        // '' or '../'
  counterpart: string; // other-language page path
  canonical: string; enUrl: string; esUrl: string; // absolute; trailing 'index.html' dropped
  otherHref: string;   // relative link to the counterpart; trailing 'index.html' dropped
};
export type Partials = { head: string; nav: string; footer: string };

/** 'es/index.html' → 'es/': links to a folder's index page use the folder URL. */
const folderUrl = (path: string) => path.replace(/(^|\/)index\.html$/, '$1');

export function pageInfo(path: string): PageInfo {
  const lang: Lang = path.startsWith('es/') ? 'es' : 'en';
  const enPath = lang === 'es' ? path.slice('es/'.length) : path;
  const esPath = `es/${enPath}`;
  const counterpart = lang === 'es' ? enPath : esPath;
  const root = '../'.repeat(path.split('/').length - 1);
  return {
    path,
    lang,
    otherLang: lang === 'es' ? 'en' : 'es',
    root,
    counterpart,
    canonical: BASE_URL + folderUrl(path),
    enUrl: BASE_URL + folderUrl(enPath),
    esUrl: BASE_URL + folderUrl(esPath),
    otherHref: folderUrl(root + counterpart),
  };
}

/** Replaces each {{key}} with the escaped value; an unknown key is a typo, so it throws. */
export function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    if (!Object.hasOwn(vars, key)) throw new Error(`Unknown placeholder {{${key}}}`);
    return escapeHtml(vars[key]);
  });
}

export function renderPage(html: string, info: PageInfo, partials: Partials, entries: Entry[]): string {
  const vars = { ...strings[info.lang], ...info };
  const out = html.replace(/<!-- (include|publications):([\w-]+) -->/g, (marker, kind: string, name: string) => {
    if (kind === 'include' && Object.hasOwn(partials, name)) return fill(partials[name as keyof Partials], vars);
    if (kind === 'publications' && name === 'featured') return renderFeatured(entries, strings[info.lang]);
    if (kind === 'publications' && name === 'all') return renderAll(entries, strings[info.lang]);
    throw new Error(`Unknown marker ${marker} in ${info.path}`);
  });
  // A mistyped marker (<!--include:nav-->) or a placeholder in a page ({{ root }}) would
  // otherwise ship as-is: a page without CSS or nav, and no error.
  const leftover = out.match(/\{\{.*?\}\}|<!--\s*(?:include|publications)\b.*?-->/s);
  if (leftover) throw new Error(`Unexpanded ${leftover[0]} in ${info.path}; check its spelling and spacing`);
  return out;
}

/** Pages whose other-language twin is missing (the language link would be dead). */
export const missingCounterparts = (paths: string[]): string[] =>
  paths.filter(p => !paths.includes(pageInfo(p).counterpart));

if (import.meta.main) {
  const entries = parseBib(readFileSync('src/references.bib', 'utf8'));
  const partial = (name: string) => readFileSync(`src/partials/${name}.html`, 'utf8');
  const partials: Partials = { head: partial('head'), nav: partial('nav'), footer: partial('footer') };
  const pages = readdirSync('src/pages', { recursive: true, encoding: 'utf8' }).filter(p => p.endsWith('.html'));
  const missing = missingCounterparts(pages);
  if (missing.length) throw new Error(`No other-language version of: ${missing.join(', ')}`);

  // Render everything before touching _site/, so any error leaves the last good build in place.
  const rendered = pages.map(page =>
    [page, renderPage(readFileSync(`src/pages/${page}`, 'utf8'), pageInfo(page), partials, entries)] as const);

  rmSync('_site', { recursive: true, force: true });
  for (const [page, html] of rendered) {
    const out = `_site/${page}`;
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, html);
  }
  cpSync('src/styles.css', '_site/styles.css');
  cpSync('src/images', '_site/images', { recursive: true });
  // shortcut: stripTypeScriptTypes is an experimental Node API; switch to tsc emit if it changes.
  writeFileSync('_site/site.js', stripTypeScriptTypes(readFileSync('src/site.ts', 'utf8')));
  console.log(`Built ${pages.length} pages, ${entries.length} publications → _site/`);
}
