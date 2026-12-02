import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseCss, read, winner } from './css-cascade.mjs';

const rules = [...parseCss(read('ionic-tabs.css')), ...parseCss(read('ionic-tabs-ios26.css'))];

const barChain = (classes) => [
  { tag: 'html', classes },
  { tag: 'ion-tab-bar', classes: [] },
];

const reducers = [
  ['prefers-reduced-transparency: reduce'],
  ['prefers-contrast: more'],
  ['forced-colors: active'],
  ['prefers-reduced-transparency: reduce', 'prefers-color-scheme: dark'],
];

const placements = [
  [],
  ['vertical-bars-leading'],
  ['vertical-bars-trailing'],
];

for (const features of reducers) {
  for (const ios of [true, false]) {
    for (const placement of placements) {
      if (!ios && placement.length === 0) continue;
      const classes = ios ? ['ios', ...placement] : placement;
      test(`${features.join(' + ')} makes the bar opaque on ${classes.join('.') || 'html'}`, () => {
        const chain = barChain(classes);
        const set = new Set(features);
        assert.equal(winner(rules, chain, 'background', set), 'Canvas');
        assert.equal(winner(rules, chain, 'backdrop-filter', set), 'none');
        assert.equal(winner(rules, chain, '-webkit-backdrop-filter', set), 'none');
        assert.equal(winner(rules, chain, 'border', set), '1px solid CanvasText');
      });
    }
  }
}

test('without a reduced-transparency preference the pill keeps its blur', () => {
  const chain = barChain(['ios']);
  assert.match(winner(rules, chain, 'backdrop-filter'), /^blur/);
});
