import assert from 'node:assert/strict';
import { test } from 'node:test';

import { boot, flat, folded, settle } from './polyfill-harness.mjs';

const KEYBOARD_EVENTS = ['keyboardWillShow', 'keyboardDidShow', 'ionKeyboardDidShow', 'keyboardWillHide'];
const keyboardListeners = (h) => KEYBOARD_EVENTS.reduce((sum, name) => sum + h.domListeners(`win:${name}`), 0);
const registered = (h) => ({
  foldStateChange: h.count('foldStateChange'),
  foldingChange: h.count('foldingChange'),
  barPlacementChange: h.count('barPlacementChange'),
  resize: h.domListeners('win:resize'),
  visibilitychange: h.domListeners('doc:visibilitychange'),
});

test('install applies the initial fold state and bar placement', async () => {
  const h = await boot();
  h.plugin.fold = folded;
  h.plugin.bars = { verticalBarEdge: 'leading', inset: 20 };

  await h.mod.install(h.plugin);

  assert.ok(h.classes.has('device-posture-folded'));
  assert.ok(h.classes.has('fold-vertical'));
  assert.ok(h.classes.has('vertical-bars-leading'));
});

test('a rejected install can be retried without double-registering listeners', async () => {
  const h = await boot();
  let fail = true;
  const getFoldState = h.plugin.getFoldState.bind(h.plugin);
  h.plugin.getFoldState = async () => {
    if (fail) throw new Error('bridge not ready');
    return getFoldState();
  };
  h.plugin.fold = folded;

  await assert.rejects(h.mod.install(h.plugin), /bridge not ready/);
  assert.deepEqual(registered(h), {
    foldStateChange: 0,
    foldingChange: 0,
    barPlacementChange: 0,
    resize: 0,
    visibilitychange: 0,
  });
  fail = false;
  await h.mod.install(h.plugin);

  assert.ok(h.classes.has('device-posture-folded'));
  assert.deepEqual(registered(h), {
    foldStateChange: 1,
    foldingChange: 1,
    barPlacementChange: 1,
    resize: 1,
    visibilitychange: 1,
  });
});

test('a failed install removes the classes and variables it already applied', async () => {
  const h = await boot();
  h.plugin.getBarPlacement = async () => {
    h.emit('foldStateChange', folded);
    h.emit('foldingChange', { folding: true });
    throw new Error('not yet');
  };

  await assert.rejects(h.mod.install(h.plugin), /not yet/);
  await new Promise((resolve) => setTimeout(resolve, 350));

  assert.deepEqual([...h.classes], []);
  assert.deepEqual([...h.variables.keys()], []);
});

test('a failure in the bar placement read is retried the same way', async () => {
  const h = await boot();
  let fail = true;
  const getBarPlacement = h.plugin.getBarPlacement.bind(h.plugin);
  h.plugin.getBarPlacement = async () => {
    if (fail) throw new Error('not yet');
    return getBarPlacement();
  };

  await assert.rejects(h.mod.install(h.plugin), /not yet/);
  fail = false;
  await h.mod.install(h.plugin);

  assert.equal(h.count('foldStateChange'), 1);
  assert.equal(h.count('barPlacementChange'), 1);
});

test('a successful install is memoised and registers once', async () => {
  const h = await boot();

  await h.mod.install(h.plugin);
  await h.mod.install(h.plugin);

  assert.equal(h.calls.addListener, 3);
  assert.equal(h.calls.getFoldState, 1);
});

test('a later call asking for ionicKeyboard takes the keyboard over once', async () => {
  const h = await boot();

  await h.mod.install(h.plugin);
  assert.equal(keyboardListeners(h), 0);
  const before = registered(h);

  await h.mod.install(h.plugin, { ionicKeyboard: true });
  await h.mod.install(h.plugin, { ionicKeyboard: true });

  assert.equal(keyboardListeners(h), KEYBOARD_EVENTS.length);
  assert.deepEqual(registered(h), before);
  assert.equal(h.calls.getFoldState, 1);

  h.doc.activeElement = { tagName: 'INPUT', isContentEditable: false };
  h.win.dispatchEvent(new Event('keyboardWillShow'));
  assert.ok(h.classes.has('foldable-keyboard-open'));
});

test('ionicKeyboard on the first call is not repeated by a later plain call', async () => {
  const h = await boot();

  await h.mod.install(h.plugin, { ionicKeyboard: true });
  await h.mod.install(h.plugin);
  await h.mod.install(h.plugin, { ionicKeyboard: true });

  assert.equal(keyboardListeners(h), KEYBOARD_EVENTS.length);
});

test('ionicKeyboard asked for during a failed install survives the retry once', async () => {
  const h = await boot();
  let fail = true;
  const getFoldState = h.plugin.getFoldState.bind(h.plugin);
  h.plugin.getFoldState = async () => {
    if (fail) throw new Error('bridge not ready');
    return getFoldState();
  };

  await assert.rejects(h.mod.install(h.plugin, { ionicKeyboard: true }));
  fail = false;
  await h.mod.install(h.plugin, { ionicKeyboard: true });

  assert.equal(keyboardListeners(h), KEYBOARD_EVENTS.length);
});

test('an initial fold reply that arrives after a newer event is ignored', async () => {
  const h = await boot();
  let release;
  h.plugin.getFoldState = () => new Promise((resolve) => (release = () => resolve(flat)));

  const installed = h.mod.install(h.plugin);
  await settle();
  h.emit('foldStateChange', folded);
  assert.ok(h.classes.has('device-posture-folded'));

  release();
  await installed;

  assert.ok(h.classes.has('device-posture-folded'));
  assert.ok(!h.classes.has('device-posture-continuous'));
});

test('an initial bar placement reply that arrives after a newer event is ignored', async () => {
  const h = await boot();
  let release;
  h.plugin.getBarPlacement = () =>
    new Promise((resolve) => (release = () => resolve({ verticalBarEdge: null, inset: 0 })));

  const installed = h.mod.install(h.plugin);
  await settle();
  h.emit('barPlacementChange', { verticalBarEdge: 'trailing', inset: 20 });
  assert.ok(h.classes.has('vertical-bars-trailing'));

  release();
  await installed;

  assert.ok(h.classes.has('vertical-bars-trailing'));
});

test('an initial reply with no event before it is still applied', async () => {
  const h = await boot();
  h.plugin.fold = folded;

  await h.mod.install(h.plugin);

  assert.ok(h.classes.has('device-posture-folded'));
});

test('the camera on the outer display still lifts the side tab bar', async () => {
  const h = await boot({ width: 678, height: 466 });
  await h.mod.install(h.plugin);
  h.emit('foldStateChange', { ...flat, activeDisplay: 'outer', cameraBounds: [{ x: 630, y: 420, width: 37, height: 37 }] });
  await settle();

  assert.equal(h.variables.get('--vertical-tab-bar-bottom'), '61px');
});

test('a failed install rolls back polyfilled window.viewport and navigator.devicePosture', async () => {
  delete globalThis.navigator.devicePosture;
  const h = await boot();
  h.plugin.getFoldState = async () => {
    throw new Error('bridge not ready');
  };

  await assert.rejects(h.mod.install(h.plugin), /bridge not ready/);

  assert.equal('viewport' in h.win, false);
  assert.equal('devicePosture' in globalThis.navigator, false);
});

test('install does not overwrite pre-existing non-configurable window.viewport or navigator.devicePosture', async () => {
  const existingViewport = { segments: [] };
  const h = await boot();
  Object.defineProperty(h.win, 'viewport', { configurable: false, value: existingViewport });

  await h.mod.install(h.plugin);

  assert.equal(h.win.viewport, existingViewport);
});
