import assert from 'node:assert/strict';
import { test } from 'node:test';

import { foldCssFor } from '../src/css.ts';
import { boot } from './polyfill-harness.mjs';

const hingeBounds = { x: 456, y: 0, width: 40, height: 669 };

test('hinge bounds keep the rectangle shape the Ionic theme reads', () => {
  const { variables, className } = foldCssFor(hingeBounds, 'vertical');

  assert.deepEqual(Object.keys(hingeBounds).sort(), ['height', 'width', 'x', 'y']);
  assert.equal(className, 'fold-vertical');
  assert.equal(variables['--fold-left'], '456px');
  assert.equal(variables['--fold-width'], '40px');
});

const separating = {
  state: 'half-opened',
  isSeparating: true,
  posture: 'book',
  hingeOrientation: 'vertical',
  hingeBounds,
};

test('a fold reported on the outer display does not split the viewport', async () => {
  const h = await boot({ width: 900, height: 669 });
  await h.mod.install(h.plugin);

  h.emit('foldStateChange', { ...separating, activeDisplay: 'inner' });
  assert.equal(window.viewport.segments.length, 2);

  h.emit('foldStateChange', { ...separating, activeDisplay: 'outer' });
  assert.equal(window.viewport.segments.length, 1);
  assert.deepEqual(
    window.viewport.segments.map(({ x, y, width, height }) => ({ x, y, width, height })),
    [{ x: 0, y: 0, width: 900, height: 669 }],
  );
  assert.ok(!h.classes.has('fold-vertical'));
  assert.ok(!h.variables.has('--fold-left'));
});
