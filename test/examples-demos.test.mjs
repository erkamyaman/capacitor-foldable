import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const demosDir = new URL('../examples/src/demos/', import.meta.url);
const importDemo = (file, tag) => import(`${new URL(file, demosDir).href}?${tag}`);

const settle = () => new Promise((resolve) => setImmediate(resolve));

function el() {
  const node = {
    textContent: '',
    innerHTML: '',
    style: {},
    width: 600,
    height: 140,
    removed: false,
    handlers: {},
    addEventListener(type, fn) {
      node.handlers[type] = fn;
    },
    remove() {
      node.removed = true;
    },
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }),
  };
  return node;
}

function makeStage() {
  const nodes = new Map();
  return {
    nodes,
    set innerHTML(html) {
      this.html = html;
    },
    querySelector(selector) {
      if (!nodes.has(selector)) nodes.set(selector, el());
      return nodes.get(selector);
    },
  };
}

function installDom() {
  const body = { children: [], append: (...nodes) => body.children.push(...nodes) };
  globalThis.document = { body, createElement: () => el() };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
  Object.defineProperty(globalThis, 'window', {
    value: { innerWidth: 800, innerHeight: 600 },
    configurable: true,
    writable: true,
  });
  return body;
}

function fakePlugin({ latency = 3, overrides = {} } = {}) {
  const log = [];
  const listeners = new Set();
  const tick = (value) =>
    new Promise((resolve) => {
      let turns = latency;
      const step = () => (turns-- > 0 ? Promise.resolve().then(step) : resolve(value));
      step();
    });
  const read = (name, value) => () => {
    log.push(name);
    return tick(value);
  };
  const plugin = {
    log,
    listeners,
    getFoldState: read('getFoldState', { state: 'flat', posture: 'flat' }),
    getHingeAngle: read('getHingeAngle', { angle: 90, status: 'partiallyOpen' }),
    getSizeClass: read('getSizeClass', {
      horizontal: 'regular',
      vertical: 'regular',
      widthClass: 'medium',
      heightClass: 'medium',
    }),
    getBarPlacement: read('getBarPlacement', { verticalBarEdge: null, inset: 0 }),
    getReservedRegions: read('getReservedRegions', {
      regions: [{ kind: 'division', isActive: true, x: 1, y: 2, width: 3, height: 4, margins: {} }],
    }),
    addListener: async (name, fn) => {
      log.push(`addListener:${name}`);
      await tick();
      log.push(`added:${name}`);
      const handle = {
        name,
        fn,
        remove() {
          listeners.delete(handle);
        },
      };
      listeners.add(handle);
      return handle;
    },
    emit(name, event) {
      for (const handle of [...listeners]) if (handle.name === name) handle.fn(event);
    },
    ...overrides,
  };
  return plugin;
}

const DEMOS = {
  'tabletop.js': 'tabletop',
  'hinge-angle.js': 'hingeAngle',
  'size-classes.js': 'sizeClasses',
  'vertical-bars.js': 'verticalBars',
  'folding-events.js': 'foldingEvents',
  'reserved-regions.js': 'reservedRegions',
};

for (const [file, key] of Object.entries(DEMOS)) {
  test(`${file}: leaving before the listener is registered leaves no listener behind`, async () => {
    installDom();
    const demo = (await importDemo(file, 'leak'))[key];
    const plugin = fakePlugin();
    const stop = demo.run(makeStage(), plugin);
    stop();
    await settle();
    assert.equal(plugin.listeners.size, 0);
  });

  test(`${file}: leaving after it is running removes its listener`, async () => {
    installDom();
    const demo = (await importDemo(file, 'running'))[key];
    const plugin = fakePlugin();
    const stop = demo.run(makeStage(), plugin);
    await settle();
    assert.equal(plugin.listeners.size, 1);
    stop();
    assert.equal(plugin.listeners.size, 0);
  });

  test(`${file}: subscribes before it reads`, async () => {
    installDom();
    const demo = (await importDemo(file, 'order'))[key];
    const plugin = fakePlugin();
    demo.run(makeStage(), plugin);
    await settle();
    const subscribed = plugin.log.findIndex((entry) => entry.startsWith('added:'));
    const firstRead = plugin.log.findIndex((entry) => entry.startsWith('get'));
    assert.ok(subscribed >= 0);
    assert.ok(firstRead === -1 || firstRead > subscribed, plugin.log.join(' '));
  });
}

test('reserved-regions.js: a render in flight when the demo is left draws nothing', async () => {
  const body = installDom();
  const { reservedRegions } = await importDemo('reserved-regions.js', 'inflight');
  const plugin = fakePlugin({ latency: 1 });
  const stop = reservedRegions.run(makeStage(), plugin);
  await settle();
  const before = body.children.filter((box) => !box.removed).length;
  assert.equal(before, 1);

  plugin.emit('foldStateChange', {});
  stop();
  await settle();

  assert.equal(body.children.filter((box) => !box.removed).length, 0);
});

test('vertical-bars.js: the toggle follows what the plugin applied, across leaving and re-entering', async () => {
  installDom();
  const { verticalBars } = await importDemo('vertical-bars.js', 'toggle');
  const sent = [];
  const plugin = fakePlugin({
    overrides: {
      setVerticalBarBehavior: async ({ behavior }) => {
        sent.push(behavior);
        return { applied: true };
      },
    },
  });

  let stage = makeStage();
  let stop = verticalBars.run(stage, plugin);
  await settle();
  await stage.nodes.get('#toggle').handlers.click();
  assert.deepEqual(sent, ['disabled']);
  assert.equal(stage.nodes.get('#toggle').textContent, 'Let the system decide');
  stop();

  stage = makeStage();
  stop = verticalBars.run(stage, plugin);
  await settle();
  assert.equal(stage.nodes.get('#toggle').textContent, 'Let the system decide');
  await stage.nodes.get('#toggle').handlers.click();
  assert.deepEqual(sent, ['disabled', 'automatic']);
  assert.equal(stage.nodes.get('#toggle').textContent, 'Keep bars horizontal');
  stop();
});

test('vertical-bars.js: a toggle the plugin did not apply is not remembered', async () => {
  installDom();
  const { verticalBars } = await importDemo('vertical-bars.js', 'unapplied');
  const sent = [];
  const plugin = fakePlugin({
    overrides: {
      setVerticalBarBehavior: async ({ behavior }) => {
        sent.push(behavior);
        return { applied: false };
      },
    },
  });

  const stage = makeStage();
  verticalBars.run(stage, plugin);
  await settle();
  await stage.nodes.get('#toggle').handlers.click();
  await stage.nodes.get('#toggle').handlers.click();

  assert.deepEqual(sent, ['disabled', 'disabled']);
  assert.equal(stage.nodes.get('#toggle').textContent, 'Keep bars horizontal');
});

test('readouts are definition lists, not dt and dd inside a ul', () => {
  for (const file of ['reserved-regions.js', 'folding-events.js']) {
    const source = readFileSync(new URL(file, demosDir), 'utf8');
    assert.doesNotMatch(source, /<ul[^>]*readout/, file);
  }
});
