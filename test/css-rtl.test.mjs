import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseCss, read, winner } from './css-cascade.mjs';

const rules = parseCss(read('ionic-tabs.css'));

const contentChain = (cls, dir) => [
  { tag: 'html', classes: ['ios', cls], dir },
  { tag: 'ion-content', classes: [], dir },
];

test('leading bar pads the start edge from the inset on that physical side', () => {
  assert.equal(winner(rules, contentChain('vertical-bars-leading', 'ltr'), '--padding-start'), 'env(safe-area-inset-left)');
  assert.equal(winner(rules, contentChain('vertical-bars-leading', 'rtl'), '--padding-start'), 'env(safe-area-inset-right)');
});

test('trailing bar pads the end edge from the inset on that physical side', () => {
  assert.equal(winner(rules, contentChain('vertical-bars-trailing', 'ltr'), '--padding-end'), 'env(safe-area-inset-right)');
  assert.equal(winner(rules, contentChain('vertical-bars-trailing', 'rtl'), '--padding-end'), 'env(safe-area-inset-left)');
});
