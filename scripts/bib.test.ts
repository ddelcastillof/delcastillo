import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  cleanValue, parseBib, isFeatured, category,
  escapeHtml, displayAuthors, harvard, renderEntry, renderFeatured, renderAll,
} from './bib.ts';
import { strings } from './strings.ts';

const fixture = readFileSync(new URL('./fixtures/references.bib', import.meta.url), 'utf8');
const entries = parseBib(fixture);
const byKey = (k: string) => entries.find(e => e.key === k)!;

test('parses the 9 fixture entries', () => {
  assert.deepEqual(entries.map(e => e.key).sort(), [
    'Bazo-Alvarez2026-yz', 'Del-Castillo-Fernandez2021-kl', 'Del-Castillo2026-cp',
    'Del-Castillo2026-jq', 'Lapidaire2023-pr', 'Maslova2026-gt',
    'Pinzon-Cortes2026-mv', 'Pinzon-Cortes2026-vu', 'Vidyasagaran2024-wx']);
});

test('finds Darwin in every entry, including the line-wrapped name', () => {
  assert.ok(entries.every(e => e.selfIndex >= 0));
  assert.equal(byKey('Lapidaire2023-pr').selfIndex, 5);
  const v = byKey('Vidyasagaran2024-wx');
  assert.equal(v.authors.length, 61);
  assert.equal(v.selfIndex, 25);
  assert.equal(v.authors[25].last, 'Del Castillo Fernández');
  assert.deepEqual(v.authors.at(-1), { last: 'COSMOS collaboration', first: '', corporate: true });
});

test('featured = Darwin is author 1 or 2 (same set as the old Lua filter)', () => {
  assert.deepEqual(entries.filter(isFeatured).map(e => e.key).sort(), [
    'Bazo-Alvarez2026-yz', 'Del-Castillo-Fernandez2021-kl',
    'Del-Castillo2026-cp', 'Del-Castillo2026-jq']);
});

test('category comes from the entry type', () => {
  assert.equal(category(byKey('Bazo-Alvarez2026-yz')), 'article');
  assert.equal(category(byKey('Del-Castillo2026-jq')), 'talk');
});

test('cleanValue normalises Paperpile text', () => {
  assert.equal(cleanValue('the {UK} Household', 'k', 'title'), 'the UK Household');
  assert.equal(cleanValue('Health \\& Pop', 'k', 'f'), 'Health & Pop');
  assert.equal(cleanValue('95\\%CI', 'k', 'f'), '95%CI');
  assert.equal(cleanValue('A206--A207', 'k', 'pages'), 'A206–A207');
  assert.equal(cleanValue('mental\n                  health', 'k', 'f'), 'mental health');
  assert.equal(byKey('Del-Castillo2026-cp').fields.title,
    'RF35 The effect of unemployment trajectories on mental health: G-formula analyses using the UK household longitudinal study');
  assert.equal(byKey('Del-Castillo2026-jq').fields.eventtitle,
    '70th Society for Social Medicine & Population Health Conference - European Congress of Epidemiology 2026');
});

test('cleanValue throws on unsupported LaTeX, naming key and field', () => {
  assert.throws(() => cleanValue("Caf{\\'e}", 'X2027', 'title'), /X2027\.title/);
});

test('parseBib throws when a required field is missing', () => {
  assert.throws(() => parseBib('@ARTICLE{X2027, title = {T}, date = {2027}}'), /X2027: missing author/);
});

test('an entry without Darwin is kept, not featured, and warned about', t => {
  const warn = t.mock.method(console, 'warn', () => {});
  const [e] = parseBib('@ARTICLE{Y2027, title = {T}, author = {Castillo, Darwin Del and Smith, Jane}, date = {2027}}');
  assert.equal(e.selfIndex, -1);
  assert.equal(isFeatured(e), false);
  assert.equal(warn.mock.callCount(), 1);
});

const en = strings.en;

test('escapeHtml escapes the five special characters', () => {
  assert.equal(escapeHtml(`<a href="x">Tom & Jerry's</a>`),
    '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;');
});

test('displayAuthors trims long lists around Darwin', () => {
  assert.equal(displayAuthors(byKey('Del-Castillo2026-jq')), '<strong>Del Castillo D</strong>');
  assert.equal(displayAuthors(byKey('Bazo-Alvarez2026-yz')),
    'Bazo-Alvarez JC, <strong>Del Castillo D</strong>, Piza L, … +6');
  assert.equal(displayAuthors(byKey('Pinzon-Cortes2026-mv')),
    'Pinzon Cortes JA, Narongkiatikhun P, Fuhri Snethlage CM, <strong>Del Castillo D</strong>, … +3');
  assert.equal(displayAuthors(byKey('Vidyasagaran2024-wx')),
    'Vidyasagaran AL, Ayesha R, Boehnke JR, …, <strong>Del Castillo Fernández D</strong>, … +57');
});

test('harvard formats an article and a talk', () => {
  assert.equal(harvard(byKey('Bazo-Alvarez2026-yz')),
    "Bazo-Alvarez, J.C., Del Castillo, D., Piza, L., Bernabé-Ortiz, A., Carrillo-Larco, R.M., Smeeth, L., Gilman, R.H., Checkley, W. and Miranda, J.J. (2026) 'Multimorbidity patterns, sociodemographic characteristics, and mortality: Data science insights from low-resource settings', Am. J. Epidemiol., 195(4), pp. 901–911. Available at: https://doi.org/10.1093/aje/kwae466.");
  assert.equal(harvard(byKey('Del-Castillo2026-jq')),
    "Del Castillo, D. (2026) 'Rapid-Fire Presentation: The effect of unemployment trajectories on mental health: g-formula analyses using the UK Household Longitudinal Study'. 70th Society for Social Medicine & Population Health Conference - European Congress of Epidemiology 2026, London.");
  assert.ok(harvard(byKey('Vidyasagaran2024-wx')).includes(', BMJ Glob. Health, 9(8), p. e015120. Available at:'));
});

test('renderEntry renders an article with DOI, abstract and cite', () => {
  const html = renderEntry(byKey('Bazo-Alvarez2026-yz'), en);
  assert.ok(html.startsWith('<li class="pub" id="ref-Bazo-Alvarez2026-yz" data-type="article">'));
  assert.ok(html.includes('<p class="pub-venue"><em>Am. J. Epidemiol.</em> · 2026</p>'));
  assert.ok(html.includes('<a href="https://doi.org/10.1093/aje/kwae466">DOI</a>'));
  assert.ok(html.includes('<details><summary>Abstract</summary>'));
  assert.ok(html.includes('<details><summary>Cite</summary><p class="cite-text">'));
  assert.ok(html.includes('<button type="button" class="copy" data-copied="Copied" hidden>Copy</button>'));
});

test('renderEntry handles a bare non-article entry', () => {
  const [e] = parseBib('@INPROCEEDINGS{Z2027, title = {A <b> \\& "c"}, author = {Del Castillo, Darwin}, date = {2027}}');
  const html = renderEntry(e, en);
  assert.ok(html.includes('data-type="talk"'));
  assert.ok(html.includes('A &lt;b&gt; &amp; &quot;c&quot;'));
  assert.ok(!html.includes('<b>'));
  assert.ok(!html.includes('>DOI<') && !html.includes('<summary>Abstract'));
  assert.ok(!/undefined|\(\)|pp\.|Available at/.test(html));
  assert.equal(harvard(e), "Del Castillo, D. (2027) 'A <b> & \"c\"'.");
});

test('renderFeatured lists the 4 featured entries newest first', () => {
  const html = renderFeatured(entries, en);
  const pos = ['Del-Castillo2026-jq', 'Del-Castillo2026-cp', 'Bazo-Alvarez2026-yz', 'Del-Castillo-Fernandez2021-kl']
    .map(k => html.indexOf(`id="ref-${k}"`));
  assert.ok(pos[0] >= 0);
  assert.deepEqual(pos, [...pos].sort((a, b) => a - b));
  assert.equal(html.match(/class="pub"/g)?.length, 4);
});

test('renderAll groups all entries by year, newest year first', () => {
  const html = renderAll(entries, en);
  assert.deepEqual([...html.matchAll(/<h2>(\d{4})<\/h2>/g)].map(m => m[1]), ['2026', '2024', '2023', '2021']);
  assert.equal(html.match(/class="pub"/g)?.length, 9);
});

test('renderAll shows an entry appended to the fixture', () => {
  const extra = '\n@ARTICLE{New2027-aa, title = {New paper}, author = {Smith, Jane and Del Castillo, Darwin}, journaltitle = {Lancet}, date = {2027-01-05}}\n';
  const html = renderAll(parseBib(fixture + extra), en);
  assert.ok(html.includes('id="ref-New2027-aa"'));
  assert.ok(html.indexOf('<h2>2027</h2>') < html.indexOf('<h2>2026</h2>'));
});

test('year-only dates sort after full dates in the same year', () => {
  const two = parseBib('@MISC{A2027, title = {A}, author = {Del Castillo, Darwin}, date = {2027}}\n'
    + '@MISC{B2027, title = {B}, author = {Del Castillo, Darwin}, date = {2027-05-01}}');
  const html = renderAll(two, en);
  assert.equal(html.match(/<h2>2027<\/h2>/g)?.length, 1);
  assert.ok(html.indexOf('ref-B2027') < html.indexOf('ref-A2027'));
});

test('venue line skips the year when the venue name already ends with it', () => {
  const html = renderEntry(byKey('Del-Castillo2026-jq'), en);
  assert.ok(html.includes('<p class="pub-venue">70th Society for Social Medicine &amp; Population Health Conference - European Congress of Epidemiology 2026</p>'));
});

test('fields the site never shows cannot block the build, and DOIs stay verbatim', () => {
  const [e] = parseBib('@ARTICLE{K3, title = {T}, author = {Del Castillo, Darwin}, date = {2027}, keywords = {to\\_read}, doi = {10.1000/ab--c\\_d}}');
  assert.equal(e.fields.keywords, undefined);
  assert.equal(e.fields.doi, '10.1000/ab--c_d');
});
