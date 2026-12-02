import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanValue, parseBib, isFeatured, category } from './bib.ts';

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
