import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseBib } from './bib.ts';
import { BASE_URL, pageInfo, fill, renderPage, missingCounterparts } from './build.ts';

const entries = parseBib(readFileSync(new URL('./fixtures/references.bib', import.meta.url), 'utf8'));
const partials = { head: '<link href="{{root}}styles.css">', nav: '<a href="{{otherHref}}">{{langSwitchLabel}}</a>', footer: '' };

test('pageInfo for landing and publications pages in both languages', () => {
  assert.deepEqual(pageInfo('index.html'), {
    path: 'index.html', lang: 'en', otherLang: 'es', root: '', counterpart: 'es/index.html',
    canonical: BASE_URL, enUrl: BASE_URL, esUrl: BASE_URL + 'es/', otherHref: 'es/' });
  assert.deepEqual(pageInfo('es/publications.html'), {
    path: 'es/publications.html', lang: 'es', otherLang: 'en', root: '../', counterpart: 'publications.html',
    canonical: BASE_URL + 'es/publications.html', enUrl: BASE_URL + 'publications.html',
    esUrl: BASE_URL + 'es/publications.html', otherHref: '../publications.html' });
  assert.equal(pageInfo('es/index.html').otherHref, '../');
  assert.equal(pageInfo('publications.html').otherHref, 'es/publications.html');
});

test('fill escapes values and rejects unknown placeholders', () => {
  assert.equal(fill('<a href="{{u}}">{{t}}</a>', { u: 'x?a=1&b=2', t: 'A & B' }),
    '<a href="x?a=1&amp;b=2">A &amp; B</a>');
  assert.throws(() => fill('{{nope}}', {}), /nope/);
});

test('renderPage expands markers per page and leaves other comments alone', () => {
  const html = '<!-- include:head --><!-- note --><!-- include:nav --><!-- publications:featured -->';
  const en = renderPage(html, pageInfo('index.html'), partials, entries);
  assert.ok(en.startsWith('<link href="styles.css">'));
  assert.ok(en.includes('<!-- note -->') && en.includes('<a href="es/">ES</a>'));
  assert.ok(en.includes('id="ref-Bazo-Alvarez2026-yz"'));
  const es = renderPage(html, pageInfo('es/index.html'), partials, entries);
  assert.ok(es.startsWith('<link href="../styles.css">') && es.includes('<a href="../">EN</a>'));
});

test('renderPage throws on an unknown marker', () => {
  assert.throws(() => renderPage('<!-- include:sidebar -->', pageInfo('index.html'), partials, entries), /include:sidebar/);
});

test('missingCounterparts flags a one-language page', () => {
  assert.deepEqual(missingCounterparts(['index.html', 'es/index.html', 'portfolio.html']), ['portfolio.html']);
});

test('renderPage throws on a malformed marker or placeholder instead of shipping it', () => {
  assert.throws(() => renderPage('<!--include:nav-->', pageInfo('index.html'), partials, entries), /include:nav/);
  assert.throws(() => renderPage('<p>{{ root }}</p>', pageInfo('index.html'), partials, entries), /\{\{ root \}\}/);
});
