import assert from 'node:assert/strict';
import { test } from 'node:test';

import { barClassFor, clipToViewport, cssFor, foldCssFor, verticalTabBarBottom } from '../src/css.ts';

test('a vertical bar edge maps to its class, and no edge to none', () => {
  assert.equal(barClassFor('leading'), 'vertical-bars-leading');
  assert.equal(barClassFor('trailing'), 'vertical-bars-trailing');
  assert.equal(barClassFor(null), null);
});

test('one segment sets the 0-0 variables and the posture class', () => {
  const { variables, classes } = cssFor([{ x: 0, y: 0, width: 800, height: 600 }], 'continuous');

  assert.equal(Object.keys(variables).length, 6);
  assert.equal(variables['--viewport-segment-width-0-0'], '800px');
  assert.equal(variables['--viewport-segment-bottom-0-0'], '600px');
  assert.deepEqual(classes, ['device-posture-continuous']);
});

test('side-by-side segments are indexed along x', () => {
  const { variables, classes } = cssFor(
    [
      { x: 0, y: 0, width: 400, height: 600 },
      { x: 420, y: 0, width: 380, height: 600 },
    ],
    'folded',
  );

  assert.equal(variables['--viewport-segment-right-0-0'], '400px');
  assert.equal(variables['--viewport-segment-left-1-0'], '420px');
  assert.equal(variables['--viewport-segment-width-1-0'], '380px');
  assert.deepEqual(classes, ['device-posture-folded', 'horizontal-viewport-segments-2']);
});

test('stacked segments are indexed along y', () => {
  const { variables, classes } = cssFor(
    [
      { x: 0, y: 0, width: 800, height: 290 },
      { x: 0, y: 310, width: 800, height: 290 },
    ],
    'folded',
  );

  assert.equal(variables['--viewport-segment-bottom-0-0'], '290px');
  assert.equal(variables['--viewport-segment-top-0-1'], '310px');
  assert.deepEqual(classes, ['device-posture-folded', 'vertical-viewport-segments-2']);
});

test('the vertical tab bar sits 24 px from the bottom when no camera is below it', () => {
  assert.equal(verticalTabBarBottom([], 678), 24);
  assert.equal(verticalTabBarBottom([{ x: 400, y: 29, width: 37, height: 37 }], 678), 24);
});

test('the vertical tab bar clears a camera in the lower half, ignoring the larger status area', () => {
  const cameras = [
    { x: 612, y: 400, width: 37, height: 37 },
    { x: 596, y: 276, width: 82, height: 190 },
  ];

  assert.equal(verticalTabBarBottom(cameras, 466), 81);
});

test('a fold sets its position and direction, even when the device is flat', () => {
  const { variables, className } = foldCssFor({ x: 456, y: 0, width: 40, height: 669 }, 'vertical');

  assert.equal(variables['--fold-left'], '456px');
  assert.equal(variables['--fold-width'], '40px');
  assert.equal(variables['--fold-margin-left'], '0px');
  assert.equal(className, 'fold-vertical');
  assert.equal(foldCssFor({ x: 0, y: 370, width: 883, height: 0 }, 'horizontal').className, 'fold-horizontal');
});

test('no fold sets nothing', () => {
  assert.deepEqual(foldCssFor(undefined, undefined), { variables: {}, className: null });
});

test('fold margins become variables when the device reports them', () => {
  const { variables } = foldCssFor({ x: 456, y: 0, width: 40, height: 669 }, 'vertical', {
    top: 0,
    right: 20,
    bottom: 0,
    left: 20,
  });

  assert.equal(variables['--fold-margin-left'], '20px');
  assert.equal(variables['--fold-margin-right'], '20px');
});

test('the fold band is clipped to the viewport (#46)', () => {
  // Pixel Fold emulator, inner display: the hinge in window coordinates starts above the
  // web view and ends below it.
  const viewport = { width: 842, height: 641 };
  const { variables } = foldCssFor({ x: 421, y: -28, width: 0, height: 701 }, 'vertical', undefined, viewport);

  assert.equal(variables['--fold-left'], '421px');
  assert.equal(variables['--fold-width'], '0px');
  assert.equal(variables['--fold-top'], '0px');
  assert.equal(variables['--fold-height'], '641px');
});

test('a fold inside the viewport is unchanged, and one outside it collapses to its edge', () => {
  const viewport = { width: 883, height: 740 };
  assert.deepEqual(clipToViewport({ x: 0, y: 370, width: 883, height: 0 }, viewport), {
    x: 0,
    y: 370,
    width: 883,
    height: 0,
  });
  assert.deepEqual(clipToViewport({ x: 900, y: 0, width: 40, height: 740 }, viewport), {
    x: 883,
    y: 0,
    width: 0,
    height: 740,
  });
  // Without a usable viewport the bounds are used as reported.
  const { variables } = foldCssFor({ x: 421, y: -28, width: 0, height: 701 }, 'vertical', undefined, {
    width: 0,
    height: 0,
  });
  assert.equal(variables['--fold-top'], '-28px');
});
