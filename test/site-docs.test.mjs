import assert from 'node:assert/strict';
import { test } from 'node:test';

import { read } from './css-cascade.mjs';

const index = read('docs/index.html');
const layout = read('docs/_layouts/default.html');

test('the platform table states the real minimum versions', () => {
  assert.match(index, /API 26\+/);
  assert.match(index, /iOS 16\+/);
  assert.doesNotMatch(index, /API 24\+|iOS 15\+/);
});

test('the npm tags are written as the dist-tags are named', () => {
  assert.match(index, /<code>latest-8<\/code>/);
  assert.match(index, /<code>latest-7<\/code>/);
  assert.doesNotMatch(index, /@latest-\d/);
});

test('the saved theme is applied in the head, before first paint', () => {
  for (const page of [index, layout]) {
    const head = page.slice(0, page.indexOf('</head>'));
    assert.match(head, /<script>[^<]*localStorage\.getItem\('theme'\)[^<]*dataset\.theme[^<]*<\/script>/);
  }
});

test('og:title falls back to the site name when a page has no title', () => {
  assert.match(layout, /og:title" content="\{\{ page\.title \| default: 'Capacitor Foldable' \}\}"/);
});
