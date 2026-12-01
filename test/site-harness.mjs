import vm from 'node:vm';

import { read } from './css-cascade.mjs';

class Element {
  constructor(tag = 'div') {
    this.tag = tag;
    this.children = [];
    this.parentNode = null;
    this.listeners = {};
    this.classNames = new Set();
    this.dataset = {};
    this.hidden = false;
    this.textContent = '';
    this.classList = {
      add: (name) => this.classNames.add(name),
      remove: (name) => this.classNames.delete(name),
      contains: (name) => this.classNames.has(name),
    };
  }

  setAttribute(name, value) {
    this.attrs ??= {};
    this.attrs[name] = value;
  }

  get className() {
    return [...this.classNames].join(' ');
  }

  set className(value) {
    this.classNames = new Set(value.split(' ').filter(Boolean));
  }

  addEventListener(type, handler) {
    (this.listeners[type] ??= []).push(handler);
  }

  dispatch(type, event = {}) {
    for (const handler of this.listeners[type] ?? []) handler({ target: this, ...event });
  }

  click() {
    this.dispatch('click');
  }

  appendChild(child) {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  insertBefore(child, ref) {
    if (child.parentNode) child.parentNode.removeChild(child);
    child.parentNode = this;
    this.children.splice(this.children.indexOf(ref), 0, child);
    return child;
  }

  removeChild(child) {
    this.children.splice(this.children.indexOf(child), 1);
    child.parentNode = null;
  }

  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }

  closest() {
    return null;
  }

  querySelector(selector) {
    return this.lookup?.[selector] ?? null;
  }

  querySelectorAll(selector) {
    const found = this.lookup?.[selector];
    return found ? [].concat(found) : [];
  }

  cloneNode() {
    const clone = new Element(this.tag);
    clone.className = this.className;
    clone.hidden = this.hidden;
    clone.lookup = this.lookup;
    clone.onClone = this.onClone;
    clone.onClone?.(clone);
    return clone;
  }
}

export const createSite = ({ stored = {}, storageFails = false, clipboard, fetchImpl, withPopup = true, stars = 0, pres = 1 } = {}) => {
  let now = 1_700_000_000_000;
  let timers = [];
  let nextTimer = 0;
  const storage = { ...stored };
  const documentListeners = {};
  const documentStars = [];
  const prePages = [];

  const body = new Element('body');
  const root = new Element('html');
  const toggle = new Element('button');
  const doc = {
    documentElement: root,
    body,
    createElement: (tag) => {
      const el = new Element(tag);
      if (tag === 'div' || tag === 'button') return el;
      return el;
    },
    getElementById: (id) => (id === 'theme-toggle' ? toggle : null),
    addEventListener: (type, handler) => (documentListeners[type] ??= []).push(handler),
    removeEventListener: (type, handler) => {
      documentListeners[type] = (documentListeners[type] ?? []).filter((h) => h !== handler);
    },
    querySelectorAll: (selector) => {
      if (selector === 'pre') return prePages;
      if (selector === '[data-stars]') return [...documentStars];
      return [];
    },
    querySelector: (selector) => (selector === '.support-card' && withPopup ? card : null),
  };

  for (let i = 0; i < pres; i += 1) {
    const section = new Element('section');
    const pre = new Element('pre');
    const code = new Element('code');
    code.innerText = 'npm install thing';
    pre.lookup = { code };
    section.appendChild(pre);
    prePages.push(pre);
  }
  for (let i = 0; i < stars; i += 1) {
    const star = new Element('span');
    star.hidden = true;
    star.dataset.stars = '';
    documentStars.push(star);
  }

  const card = new Element('div');
  const heading = new Element('h2');
  heading.textContent = 'Support';
  const actions = new Element('div');
  actions.className = 'support-actions';
  const link = new Element('a');
  actions.lookup = { '.support-actions a': link };
  actions.onClone = (clone) => {
    clone.lookup = { '.support-actions a': new Element('a') };
    const star = new Element('span');
    star.hidden = true;
    clone.star = star;
    documentStars.push(star);
  };
  card.lookup = { h2: heading, '.support-actions': actions };

  const lastPopup = () => body.children.find((child) => child.className.includes('support-overlay'));

  Object.defineProperty(Element.prototype, 'innerHTML', {
    configurable: true,
    set(value) {
      this.html = value;
      if (value.includes('class="close"')) {
        this.lookup = { '.close': new Element('button') };
        this.lookup['.close'].className = 'close';
      }
    },
    get() {
      return this.html;
    },
  });

  const sandbox = {
    document: doc,
    window: { matchMedia: () => ({ matches: false }) },
    navigator: { clipboard },
    localStorage: {
      getItem: (key) => {
        if (storageFails) throw new Error('blocked');
        return key in storage ? storage[key] : null;
      },
      setItem: (key, value) => {
        if (storageFails) throw new Error('blocked');
        storage[key] = String(value);
      },
    },
    Date: { now: () => now },
    JSON,
    Promise,
    fetch: fetchImpl ?? (() => new Promise(() => {})),
    requestAnimationFrame: (fn) => fn(),
    setTimeout: (fn, ms = 0) => {
      nextTimer += 1;
      timers.push({ id: nextTimer, at: now + ms, fn });
      return nextTimer;
    },
  };

  vm.runInNewContext(read('docs/assets/site.js'), sandbox);

  const advance = (ms) => {
    const target = now + ms;
    for (;;) {
      const due = timers.filter((timer) => timer.at <= target).sort((a, b) => a.at - b.at || a.id - b.id)[0];
      if (!due) break;
      timers = timers.filter((timer) => timer !== due);
      now = due.at;
      due.fn();
    }
    now = target;
  };

  return {
    storage,
    root,
    body,
    advance,
    now: () => now,
    buttonFor: (pre) => {
      let top = pre;
      while (top.parentNode) top = top.parentNode;
      const walk = (el) => (el.tag === 'button' && el.className === 'copy' ? el : el.children.map(walk).find(Boolean));
      return walk(top);
    },
    pres: prePages,
    documentStars,
    popup: () => {
      const overlay = lastPopup();
      if (!overlay) return null;
      const popup = overlay.children[0];
      return { overlay, popup, close: popup.lookup['.close'] };
    },
    press: (key) => (documentListeners.keydown ?? []).slice().forEach((handler) => handler({ key })),
    state: () => JSON.parse(storage['support-popup'] ?? 'null'),
  };
};
