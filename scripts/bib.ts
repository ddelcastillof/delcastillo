// Reads the Paperpile BibTeX export (src/references.bib) into plain objects.

export type Author = { last: string; first: string; corporate: boolean };
export type Entry = {
  key: string;
  type: string;                   // lower-case entry type: 'article', 'misc', …
  fields: Record<string, string>; // cleaned values, lower-case names, 'author' excluded
  authors: Author[];
  date: string;                   // fields.date as written: '2026-09-18' or '2027'
  year: string;                   // date.slice(0, 4)
  selfIndex: number;              // index of Darwin in authors, -1 if absent
};

const REQUIRED = ['title', 'author', 'date'];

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
    for (const [f, value] of Object.entries(raw)) if (f !== 'author') fields[f] = cleanValue(value, key, f);
    const authors = parseAuthors(raw.author, key);
    const selfIndex = authors.findIndex(isSelf);
    if (selfIndex === -1) console.warn(`${key}: Darwin not found in authors`);
    entries.push({ key, type: type.toLowerCase(), fields, authors, date: fields.date, year: fields.date.slice(0, 4), selfIndex });
  }
  return entries;
}

export const isFeatured = (e: Entry): boolean => e.selfIndex === 0 || e.selfIndex === 1;

export const category = (e: Entry): 'article' | 'talk' => (e.type === 'article' ? 'article' : 'talk');
