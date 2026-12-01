import { registerHooks } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { existsSync } from 'node:fs';

const srcDir = fileURLToPath(new URL('../src/', import.meta.url));

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('./') && specifier.endsWith('.js') && context.parentURL) {
      const parent = fileURLToPath(context.parentURL.split('?')[0]);
      if (parent.startsWith(srcDir)) {
        const ts = new URL(specifier.replace(/\.js$/, '.ts'), pathToFileURL(parent));
        if (existsSync(fileURLToPath(ts))) return nextResolve(ts.href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

globalThis.androidBridge = {};

let boots = 0;

export const flat = { state: 'flat', isSeparating: false, posture: 'flat' };
export const folded = {
  state: 'half-opened',
  isSeparating: true,
  posture: 'book',
  hingeOrientation: 'vertical',
  hingeBounds: { x: 440, y: 0, width: 20, height: 600 },
};

export async function boot({ width = 900, height = 600 } = {}) {
  const win = Object.assign(new EventTarget(), { innerWidth: width, innerHeight: height });
  const classes = new Set();
  const variables = new Map();
  const doc = Object.assign(new EventTarget(), {
    activeElement: null,
    documentElement: {
      classList: {
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
        toggle: (name, on) => ((on === undefined ? !classes.has(name) : on) ? classes.add(name) : classes.delete(name)),
      },
      style: {
        setProperty: (name, value) => variables.set(name, value),
        removeProperty: (name) => variables.delete(name),
      },
    },
  });

  Object.assign(globalThis, {
    window: win,
    document: doc,
    DOMRect: class {
      constructor(x, y, width, height) {
        Object.assign(this, { x, y, width, height });
      }
    },
    requestAnimationFrame: () => 0,
  });
  delete globalThis.ResizeObserver;

  const handlers = {};
  const calls = { addListener: 0, getFoldState: 0, getBarPlacement: 0 };
  const plugin = {
    fold: flat,
    bars: { verticalBarEdge: null, inset: 0 },
    async addListener(name, handler) {
      calls.addListener++;
      (handlers[name] ??= []).push(handler);
      return {
        remove: async () => {
          handlers[name] = handlers[name].filter((h) => h !== handler);
        },
      };
    },
    async getFoldState() {
      calls.getFoldState++;
      return this.fold;
    },
    async getBarPlacement() {
      calls.getBarPlacement++;
      return this.bars;
    },
  };

  const emit = (name, data) => (handlers[name] ?? []).slice().forEach((handler) => handler(data));
  const count = (name) => (handlers[name] ?? []).length;
  const counts = new Map();
  for (const [label, target] of [
    ['win', win],
    ['doc', doc],
  ]) {
    const add = target.addEventListener.bind(target);
    const remove = target.removeEventListener.bind(target);
    target.addEventListener = (name, fn, capture) => {
      counts.set(`${label}:${name}`, (counts.get(`${label}:${name}`) ?? 0) + 1);
      add(name, fn, capture);
    };
    target.removeEventListener = (name, fn, capture) => {
      counts.set(`${label}:${name}`, (counts.get(`${label}:${name}`) ?? 0) - 1);
      remove(name, fn, capture);
    };
  }
  const domListeners = (key) => counts.get(key) ?? 0;

  const mod = await import(new URL(`../src/polyfill.ts?boot=${boots++}`, import.meta.url).href);

  return { mod, plugin, emit, count, domListeners, classes, variables, win, doc, calls };
}

export const settle = () => new Promise((resolve) => setImmediate(resolve));
