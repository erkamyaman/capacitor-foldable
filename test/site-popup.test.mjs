import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createSite } from './site-harness.mjs';

const WEEK = 7 * 24 * 60 * 60 * 1000;

test('two clicks on the overlay during the fade count as one view', () => {
  const site = createSite();
  site.advance(5000);
  const { overlay } = site.popup();
  overlay.click();
  overlay.click();
  assert.equal(site.state().seen, 1);
});

test('Escape and then the close button count as one view', () => {
  const site = createSite();
  site.advance(5000);
  const { close } = site.popup();
  site.press('Escape');
  close.click();
  assert.equal(site.state().seen, 1);
});

test('one dismissal does not suppress the popup, two separate views do', () => {
  const first = createSite();
  first.advance(5000);
  first.popup().overlay.click();
  first.popup().overlay.click();
  first.advance(300);
  assert.equal(first.state().until, 0);

  const second = createSite({ stored: { 'support-popup': JSON.stringify({ seen: 1, until: 0 }) } });
  second.advance(5000);
  second.popup().overlay.click();
  assert.equal(second.state().seen, 0);
  assert.equal(second.state().until, second.now() + WEEK);
});

test('closing removes the overlay after the fade and unlocks the page', () => {
  const site = createSite();
  site.advance(5000);
  site.popup().overlay.click();
  assert.equal(site.body.classList.contains('modal-open'), false);
  site.advance(250);
  assert.equal(site.popup(), null);
});

test('the star count that arrives after the popup was cloned is shown in the clone', async () => {
  let respond;
  const site = createSite({
    stars: 1,
    fetchImpl: () => new Promise((resolve) => (respond = resolve)),
  });
  site.advance(5000);
  assert.equal(site.documentStars.length, 2);
  respond({ ok: true, json: async () => ({ stargazers_count: 42 }) });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(
    site.documentStars.map((el) => el.hidden),
    [false, false],
  );
});
