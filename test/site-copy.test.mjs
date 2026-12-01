import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseCss, read, winner } from './css-cascade.mjs';
import { createSite } from './site-harness.mjs';

const flush = () => new Promise((resolve) => setImmediate(resolve));

test('the copy button sits in a wrapper beside the scrolling pre, not inside it', () => {
  const site = createSite({ clipboard: { writeText: async () => {} } });
  const pre = site.pres[0];
  const wrap = pre.parentNode;
  assert.equal(wrap.className, 'code-wrap');
  assert.equal(pre.children.length, 0);
  const button = wrap.children.find((child) => child.tag === 'button');
  assert.ok(button);
  assert.equal(button.className, 'copy');
  assert.equal(wrap.children.indexOf(pre) < wrap.children.indexOf(button), true);
});

test('the wrapper is the positioned ancestor of the button', () => {
  const rules = parseCss(read('docs/assets/site.css'));
  const chain = [{ tag: 'div', classes: ['code-wrap'] }];
  assert.equal(winner(rules, chain, 'position'), 'relative');
});

test('a successful copy shows Copied and then resets', async () => {
  const copied = [];
  const site = createSite({ clipboard: { writeText: async (text) => copied.push(text) } });
  const button = site.buttonFor(site.pres[0]);
  button.click();
  await flush();
  assert.deepEqual(copied, ['npm install thing']);
  assert.equal(button.textContent, 'Copied');
  site.advance(1500);
  assert.equal(button.textContent, 'Copy');
});

test('a rejected clipboard write shows feedback instead of an unhandled rejection', async () => {
  const unhandled = [];
  const onUnhandled = (reason) => unhandled.push(reason);
  process.on('unhandledRejection', onUnhandled);
  const site = createSite({ clipboard: { writeText: () => Promise.reject(new Error('denied')) } });
  const button = site.buttonFor(site.pres[0]);
  button.click();
  await flush();
  await flush();
  process.off('unhandledRejection', onUnhandled);
  assert.deepEqual(unhandled, []);
  assert.equal(button.textContent, 'Copy failed');
});

test('a missing clipboard API shows feedback instead of throwing', async () => {
  const site = createSite({ clipboard: undefined });
  const button = site.buttonFor(site.pres[0]);
  button.click();
  await flush();
  assert.equal(button.textContent, 'Copy failed');
});
