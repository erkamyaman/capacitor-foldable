import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const PLUGIN = '@erkamyaman/capacitor-foldable';
const stub =
  'export const Foldable = new Proxy({}, { get: (_, key) => globalThis.__Foldable[key] });' +
  'export const installFoldablePolyfill = (...args) => globalThis.__install(...args);';

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === PLUGIN) return { url: `data:text/javascript,${encodeURIComponent(stub)}`, shortCircuit: true };
    return next(specifier, context);
  },
});

const appUrl = (path) => new URL(path, import.meta.url).href;

class FakeEl {
  constructor() {
    this.children = [];
    this.parent = null;
    this.handlers = {};
    this.style = {};
    this.value = '';
    this.hidden = false;
    this.className = '';
    this.innerHTML = '';
    this._text = '';
    this.queried = new Map();
    this.classes = new Set();
    this.classList = {
      toggle: (name, force) => {
        const on = force ?? !this.classes.has(name);
        if (on) this.classes.add(name);
        else this.classes.delete(name);
      },
    };
  }

  get textContent() {
    return this._text;
  }

  set textContent(value) {
    this._text = value;
    this.children.forEach((child) => (child.parent = null));
    this.children = [];
  }

  get lastElementChild() {
    return this.children.at(-1) ?? null;
  }

  adopt(nodes) {
    return nodes.filter((node) => node instanceof FakeEl).map((node) => ((node.parent = this), node));
  }

  append(...nodes) {
    this.children.push(...this.adopt(nodes));
  }

  prepend(...nodes) {
    this.children.unshift(...this.adopt(nodes));
  }

  replaceChildren(...nodes) {
    this.replaced = (this.replaced ?? 0) + 1;
    this.children = this.adopt(nodes);
  }

  remove() {
    if (this.parent) this.parent.children = this.parent.children.filter((child) => child !== this);
    this.parent = null;
  }

  addEventListener(type, fn) {
    this.handlers[type] = fn;
  }

  querySelector(selector) {
    if (!this.queried.has(selector)) this.queried.set(selector, new FakeEl());
    return this.queried.get(selector);
  }

  cloneNode() {
    return new FakeEl();
  }

  blur() {}

  getContext() {
    return new Proxy({}, { get: () => () => {}, set: () => true });
  }
}

function installDom() {
  const byId = new Map();
  const head = new FakeEl();
  head.content = { firstElementChild: new FakeEl() };
  byId.set('head', head);
  const root = new FakeEl();
  globalThis.document = {
    getElementById: (id) => {
      if (!byId.has(id)) byId.set(id, new FakeEl());
      return byId.get(id);
    },
    createElement: () => new FakeEl(),
    body: new FakeEl(),
    documentElement: new FakeEl(),
    root,
  };
  Object.defineProperty(globalThis, 'window', {
    value: { innerWidth: 800, innerHeight: 600, addEventListener() {} },
    configurable: true,
    writable: true,
  });
  globalThis.location = { hash: '' };
  globalThis.screen = {};
  return byId;
}

function makeFoldable({ reject = [], overrides = {} } = {}) {
  const log = [];
  const listeners = new Map();
  const values = {
    isDeviceFoldable: { foldable: true, supportsTabletop: true },
    getFoldState: { state: 'flat', posture: 'flat', hingeOrientation: null },
    getHingeAngle: { angle: 90, status: 'partiallyOpen' },
    getSizeClass: { horizontal: 'regular', vertical: 'regular' },
    getBarPlacement: { verticalBarEdge: null, inset: 0 },
    getReservedRegions: { regions: [] },
    getDisplayModes: { rearDisplay: 'inactive', dualScreen: 'inactive' },
    setVerticalBarBehavior: { applied: true },
  };
  const foldable = { log, listeners };
  for (const [name, value] of Object.entries(values)) {
    foldable[name] = async () => {
      log.push(name);
      if (reject.includes(name)) throw new Error(`${name} failed`);
      return value;
    };
  }
  foldable.addListener = async (name, fn) => {
    log.push(`addListener:${name}`);
    await Promise.resolve();
    log.push(`added:${name}`);
    if (reject.includes('addListener')) throw new Error('addListener failed');
    listeners.set(name, fn);
    return { remove: () => listeners.delete(name) };
  };
  return Object.assign(foldable, overrides);
}

async function boot(file, tag, foldable) {
  const byId = installDom();
  globalThis.__Foldable = foldable;
  globalThis.__install = async () => {
    foldable.log.push('install');
    if (foldable.installRejects) throw new Error('install failed');
  };
  const quiet = { log: console.log, error: console.error };
  const errors = [];
  console.log = () => {};
  console.error = (...args) => errors.push(args.join(' '));
  try {
    await import(`${appUrl(file)}?${tag}`);
  } finally {
    console.log = quiet.log;
    console.error = quiet.error;
  }
  return { byId, errors };
}

const EXAMPLE = '../example-app/src/js/example.js';
const MAIN = '../examples/src/main.js';

test('example-app: a rejected call at boot does not stop later listeners and buttons from registering', async () => {
  const foldable = makeFoldable({
    reject: [
      'isDeviceFoldable',
      'getSizeClass',
      'getBarPlacement',
      'getReservedRegions',
      'getHingeAngle',
      'getDisplayModes',
      'getFoldState',
    ],
  });
  const { byId } = await boot(EXAMPLE, 'reject', foldable);

  for (const name of [
    'sizeClassChange',
    'barPlacementChange',
    'foldingChange',
    'hingeAngleChange',
    'displayModeChange',
    'foldStateChange',
  ]) {
    assert.ok(foldable.listeners.has(name), name);
  }
  for (const id of ['bars', 'rear', 'dual', 'send', 'clear']) {
    assert.equal(typeof byId.get(id).handlers.click, 'function', id);
  }
});

test('example-app: a rejected polyfill install does not stop the rest of boot', async () => {
  const foldable = makeFoldable();
  foldable.installRejects = true;
  await boot(EXAMPLE, 'install', foldable);

  assert.ok(foldable.listeners.has('foldStateChange'));
});

test('example-app: it subscribes before it reads', async () => {
  const foldable = makeFoldable();
  await boot(EXAMPLE, 'order', foldable);

  const pairs = [
    ['sizeClassChange', 'getSizeClass'],
    ['barPlacementChange', 'getBarPlacement'],
    ['foldingChange', 'getHingeAngle'],
    ['hingeAngleChange', 'getHingeAngle'],
    ['displayModeChange', 'getDisplayModes'],
    ['foldStateChange', 'getFoldState'],
  ];
  for (const [event, read] of pairs) {
    const subscribed = foldable.log.indexOf(`added:${event}`);
    const firstRead = foldable.log.indexOf(read);
    assert.ok(subscribed >= 0 && firstRead > subscribed, `${event} before ${read}: ${foldable.log.join(' ')}`);
  }
});

test('example-app: a bars toggle the plugin did not apply is not remembered', async () => {
  const sent = [];
  const foldable = makeFoldable({
    overrides: {
      setVerticalBarBehavior: async ({ behavior }) => {
        sent.push(behavior);
        return { applied: false };
      },
    },
  });
  const { byId } = await boot(EXAMPLE, 'bars', foldable);

  await byId.get('bars').handlers.click();
  await byId.get('bars').handlers.click();

  assert.deepEqual(sent, ['disabled', 'disabled']);
  assert.equal(byId.get('bars').textContent, 'Bars: not available');
});

test('example-app: the event log and the submitted list stay bounded', async () => {
  const foldable = makeFoldable();
  const { byId } = await boot(EXAMPLE, 'bounded', foldable);

  for (let i = 0; i < 200; i += 1) foldable.listeners.get('foldStateChange')({ state: 'flat', posture: 'flat' });
  for (let i = 0; i < 200; i += 1) byId.get('send').handlers.click();

  assert.ok(byId.get('log').children.length <= 50, `log ${byId.get('log').children.length}`);
  assert.ok(byId.get('sent').children.length <= 50, `sent ${byId.get('sent').children.length}`);
  assert.ok(byId.get('log').children.length > 0);
});

test('examples: a rejected device read at boot still shows the list', async () => {
  const foldable = makeFoldable({ reject: ['getHingeAngle'] });
  const { byId } = await boot(MAIN, 'device', foldable);

  assert.ok(byId.get('list').replaced >= 1);
  assert.ok(foldable.listeners.has('hingeAngleChange'));
});

test('examples: a rejected polyfill install still shows the list', async () => {
  const foldable = makeFoldable();
  foldable.installRejects = true;
  const { byId } = await boot(MAIN, 'install', foldable);

  assert.ok(byId.get('list').replaced >= 1);
});
