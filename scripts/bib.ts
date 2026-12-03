// Reads the Paperpile BibTeX export (src/references.bib) and renders it as publication HTML.

import type { Strings } from './strings.ts';

export type Author = { last: string; first: string; corporate: boolean };
export type Entry = {
  key: string;
  type: string;                   // lower-case entry type: 'article', 'misc', …
  fields: Record<string, string>; // the SHOWN fields, cleaned, plus doi verbatim
  authors: Author[];
  date: string;                   // fields.date as written: '2026-09-18' or '2027'
  year: string;                   // date.slice(0, 4)
  selfIndex: number;              // index of Darwin in authors, -1 if absent
};

const REQUIRED = ['title', 'author', 'date'];
// Only fields the site shows are cleaned (and so validated). The rest (keywords,
// urldate, …) are dropped, so an odd Paperpile label can never block a deploy.
const SHOWN = ['title', 'journaltitle', 'eventtitle', 'venue', 'volume', 'issue', 'pages', 'date', 'abstract'];

/** Plain text from a raw BibTeX value. Throws on LaTeX it does not translate. */
export function cleanValue(raw: string, key: string, field: string): string {
  const text = raw.replace(/\s+/g, ' ').trim().replaceAll('\\&', '&').replaceAll('\\%', '%');
  const latex = text.match(/\\\S*/);
  if (latex) throw new Error(`${key}.${field}: unsupported LaTeX "${latex[0]}"`);
  return text.replace(/[{}]/g, '').replaceAll('---', '—').replaceAll('--', '–');
}

/** Index of the `}` that closes the `{` at `open`. */
function closingBrace(text: string, open: number, key: string): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return i;
  }
  throw new Error(`${key}: unbalanced braces`);
}

export function parseAuthors(raw: string, key: string): Author[] {
  // Collapse first so a name wrapped across lines ("Del\n  Castillo") reads as one.
  const text = raw.replace(/\s+/g, ' ').trim();
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}') depth--;
    else if (depth === 0 && text.startsWith(' and ', i)) {
      parts.push(text.slice(start, i));
      start = i + ' and '.length;
    }
  }
  parts.push(text.slice(start));

  return parts.map(part => {
    if (part.startsWith('{') && closingBrace(part, 0, key) === part.length - 1) {
      return { last: cleanValue(part.slice(1, -1), key, 'author'), first: '', corporate: true };
    }
    const comma = part.indexOf(',');
    if (comma === -1) return { last: cleanValue(part, key, 'author'), first: '', corporate: false };
    return {
      last: cleanValue(part.slice(0, comma), key, 'author'),
      first: cleanValue(part.slice(comma + 1), key, 'author'),
      corporate: false,
    };
  });
}

const isSelf = (a: Author) => !a.corporate && a.last.startsWith('Del Castillo') && a.first.startsWith('D');

export function parseBib(text: string): Entry[] {
  const entries: Entry[] = [];
  const head = /@(\w+)\s*\{\s*([^,\s]+)\s*,/g;
  const name = /([\w-]+)\s*=\s*/y;
  const bare = /[^,}\s]+/y;
  let match: RegExpExecArray | null;

  while ((match = head.exec(text))) {
    const [, type, key] = match;
    const raw: Record<string, string> = {};
    let i = head.lastIndex;
    for (;;) {
      while (i < text.length && /[\s,]/.test(text[i])) i++;
      if (i >= text.length) throw new Error(`${key}: unterminated entry`);
      if (text[i] === '}') break;
      name.lastIndex = i;
      const field = name.exec(text);
      if (!field) throw new Error(`${key}: cannot read field at "${text.slice(i, i + 20)}"`);
      i = name.lastIndex;
      if (text[i] === '{') {
        const end = closingBrace(text, i, key);
        raw[field[1].toLowerCase()] = text.slice(i + 1, end);
        i = end + 1;
      } else {
        bare.lastIndex = i;
        const value = bare.exec(text);
        if (!value) throw new Error(`${key}.${field[1]}: empty value`);
        raw[field[1].toLowerCase()] = value[0];
        i = bare.lastIndex;
      }
    }
    head.lastIndex = i + 1;

    for (const f of REQUIRED) if (!raw[f]) throw new Error(`${key}: missing ${f}`);
    const fields: Record<string, string> = {};
    for (const f of SHOWN) if (raw[f] !== undefined) fields[f] = cleanValue(raw[f], key, f);
    // A DOI is an identifier: no dash or brace rewriting, only BibTeX escapes like \_ undone.
    if (raw.doi) fields.doi = raw.doi.trim().replace(/\\([^a-zA-Z0-9])/g, '$1');
    const authors = parseAuthors(raw.author, key);
    const selfIndex = authors.findIndex(isSelf);
    if (selfIndex === -1) console.warn(`${key}: Darwin not found in authors`);
    entries.push({ key, type: type.toLowerCase(), fields, authors, date: fields.date, year: fields.date.slice(0, 4), selfIndex });
  }
  return entries;
}

export const isFeatured = (e: Entry): boolean => e.selfIndex === 0 || e.selfIndex === 1;

export const category = (e: Entry): 'article' | 'talk' => (e.type === 'article' ? 'article' : 'talk');

// ── Rendering ──

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, c => ESCAPES[c]);

const initials = (first: string): string[] =>
  first.split(/[\s.-]+/).filter(Boolean).map(part => part[0].toUpperCase());

const shortName = (a: Author): string =>
  a.corporate || !a.first ? a.last : `${a.last} ${initials(a.first).join('')}`;

const harvardName = (a: Author): string =>
  a.corporate || !a.first ? a.last : `${a.last}, ${initials(a.first).map(c => `${c}.`).join('')}`;

/** Short author list: all names up to 5, else the first 3 plus Darwin, with "…" for gaps and "+N" hidden. */
export function displayAuthors(e: Entry): string {
  const parts: string[] = [];
  let hidden = 0;
  e.authors.forEach((a, i) => {
    if (e.authors.length > 5 && i > 2 && i !== e.selfIndex) {
      hidden++;
      if (parts.at(-1) !== '…') parts.push('…');
      return;
    }
    const name = escapeHtml(shortName(a));
    parts.push(i === e.selfIndex ? `<strong>${name}</strong>` : name);
  });
  return parts.join(', ') + (hidden ? ` +${hidden}` : '');
}

/** Harvard (Cite Them Right) citation as plain text. */
export function harvard(e: Entry): string {
  const f = e.fields;
  const names = e.authors.map(harvardName);
  const authors = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names.join('');
  const head = `${authors} (${e.year}) '${f.title}'`;
  const doi = f.doi ? ` Available at: https://doi.org/${f.doi}.` : '';
  if (e.type === 'article') {
    const journal = f.journaltitle ? `, ${f.journaltitle}` : '';
    const volume = f.volume ? `, ${f.volume}${f.issue ? `(${f.issue})` : ''}` : '';
    const pages = f.pages ? `, ${f.pages.includes('–') ? 'pp.' : 'p.'} ${f.pages}` : '';
    return `${head}${journal}${volume}${pages}.${doi}`;
  }
  const place = [f.eventtitle, f.venue].filter(Boolean).join(', ');
  return `${head}.${place ? ` ${place}.` : ''}${doi}`;
}

export function renderEntry(e: Entry, s: Strings): string {
  const f = e.fields;
  const venueName = (e.type === 'article' ? f.journaltitle : f.eventtitle) ?? '';
  const venue = venueName && e.type === 'article' ? `<em>${escapeHtml(venueName)}</em>` : escapeHtml(venueName);
  // Event names often end with their year ("… Epidemiology 2026"); don't print it twice.
  const year = venueName.endsWith(e.year) ? '' : e.year;
  const links = [
    f.doi ? `<a href="https://doi.org/${escapeHtml(f.doi)}">DOI</a>` : '',
    f.abstract ? `<details><summary>${escapeHtml(s.abstract)}</summary><p>${escapeHtml(f.abstract)}</p></details>` : '',
    `<details><summary>${escapeHtml(s.cite)}</summary><p class="cite-text">${escapeHtml(harvard(e))}</p>`
      + `<button type="button" class="copy" data-copied="${escapeHtml(s.copied)}" hidden>${escapeHtml(s.copy)}</button></details>`,
  ].filter(Boolean).join('\n    ');
  return `<li class="pub" id="ref-${escapeHtml(e.key)}" data-type="${category(e)}">
  <p class="pub-title">${escapeHtml(f.title)}</p>
  <p class="pub-authors">${displayAuthors(e)}</p>
  <p class="pub-venue">${[venue, year].filter(Boolean).join(' · ')}</p>
  <div class="pub-links">
    ${links}
  </div>
</li>`;
}

/** Newest date first (plain string order, so '2027-05-01' precedes '2027'); ties by key. */
function byNewest(a: Entry, b: Entry): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
}

const pubList = (entries: Entry[], s: Strings): string =>
  `<ol class="pub-list">\n${entries.map(e => renderEntry(e, s)).join('\n')}\n</ol>`;

export const renderFeatured = (entries: Entry[], s: Strings): string =>
  pubList(entries.filter(isFeatured).sort(byNewest), s);

export function renderAll(entries: Entry[], s: Strings): string {
  const sorted = [...entries].sort(byNewest);
  const years = [...new Set(sorted.map(e => e.year))];
  return years
    .map(y => `<section class="year-group">\n<h2>${escapeHtml(y)}</h2>\n${pubList(sorted.filter(e => e.year === y), s)}\n</section>`)
    .join('\n');
}
