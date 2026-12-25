import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseCss, read, winner } from './css-cascade.mjs';

const rules = parseCss(read('ionic-tabs.css'));

const contentChain = (cls, dir) => [
  { tag: 'html', classes: ['ios', cls], dir },
  { tag: 'ion-content', classes: [], dir },
];

test('leading bar pads the start edge from the inset on that physical side', () => {
  assert.equal(
    winner(rules, contentChain('vertical-bars-leading', 'ltr'), '--padding-start'),
    'env(safe-area-inset-left)',
  );
  assert.equal(
    winner(rules, contentChain('vertical-bars-leading', 'rtl'), '--padding-start'),
    'env(safe-area-inset-right)',
  );
});

test('trailing bar pads the end edge from the inset on that physical side', () => {
  assert.equal(
    winner(rules, contentChain('vertical-bars-trailing', 'ltr'), '--padding-end'),
    'env(safe-area-inset-right)',
  );
  assert.equal(
    winner(rules, contentChain('vertical-bars-trailing', 'rtl'), '--padding-end'),
    'env(safe-area-inset-left)',
  );
});

const chain = (cls, dir, tag, classes = []) => [
  { tag: 'html', classes: ['ios', cls], dir },
  { tag, classes, dir },
];

test('a page with .ion-padding keeps its padding and adds the bar inset (#44)', () => {
  for (const cls of ['ion-padding', 'ion-padding-horizontal', 'ion-padding-start']) {
    assert.equal(
      winner(rules, chain('vertical-bars-leading', 'ltr', 'ion-content', [cls]), '--padding-start'),
      'calc(var(--ion-padding, 16px) + env(safe-area-inset-left))',
      cls,
    );
  }
  assert.equal(
    winner(rules, chain('vertical-bars-trailing', 'rtl', 'ion-content', ['ion-padding']), '--padding-end'),
    'calc(var(--ion-padding, 16px) + env(safe-area-inset-left))',
  );
  // .ion-padding-start does not pad the trailing edge, so the inset stays alone there.
  assert.equal(
    winner(rules, chain('vertical-bars-trailing', 'ltr', 'ion-content', ['ion-padding-start']), '--padding-end'),
    'env(safe-area-inset-right)',
  );
});

test('a footer is kept clear of the bar strip too (#44)', () => {
  assert.equal(
    winner(rules, chain('vertical-bars-trailing', 'ltr', 'ion-footer'), 'padding-inline-end'),
    'env(safe-area-inset-right)',
  );
  assert.equal(
    winner(rules, chain('vertical-bars-trailing', 'ltr', 'ion-footer', ['ion-padding']), 'padding-inline-end'),
    'calc(var(--ion-padding, 16px) + env(safe-area-inset-right))',
  );
  assert.equal(
    winner(rules, chain('vertical-bars-leading', 'rtl', 'ion-footer'), 'padding-inline-start'),
    'env(safe-area-inset-right)',
  );
  assert.equal(winner(rules, chain('vertical-bars-leading', 'ltr', 'ion-footer'), 'padding-inline-end'), null);
});

test('a footer with a toolbar is left to the toolbar, which adds the inset itself', () => {
  for (const cls of ['vertical-bars-leading', 'vertical-bars-trailing']) {
    for (const dir of ['ltr', 'rtl']) {
      for (const classes of [[], ['ion-padding']]) {
        const footer = [
          { tag: 'html', classes: ['ios', cls], dir },
          { tag: 'ion-footer', classes, dir, has: ['ion-toolbar'] },
        ];
        assert.equal(winner(rules, footer, 'padding-inline-start'), null);
        assert.equal(winner(rules, footer, 'padding-inline-end'), null);
      }
    }
  }
});

test('without a side bar nothing is padded', () => {
  assert.equal(winner(rules, chain('other', 'ltr', 'ion-content', ['ion-padding']), '--padding-start'), null);
  assert.equal(winner(rules, chain('other', 'ltr', 'ion-footer'), 'padding-inline-end'), null);
});
