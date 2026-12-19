import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseCss, read } from './css-cascade.mjs';

const rules = parseCss(read('ionic-overlays.css'));
const value = (selector, property) =>
  rules.find((rule) => rule.selector === selector)?.declarations.find(([name]) => name === property)?.[1];

test('every overlay rule waits for a fold (#45)', () => {
  assert.ok(rules.length > 0);
  for (const rule of rules) {
    assert.match(rule.selector, /^\.fold-(vertical|horizontal)[:\s]/, rule.selector);
  }
});

test('with a vertical fold, alerts sit in the starting half in both reading directions', () => {
  const ltr = '.fold-vertical ion-alert .alert-wrapper';
  const rtl = '.fold-vertical:dir(rtl) ion-alert .alert-wrapper';
  assert.equal(value(ltr, 'margin-right'), 'calc(100vw - var(--fold-left))');
  assert.equal(value(rtl, 'margin-right'), '0');
  assert.equal(value(rtl, 'margin-left'), 'calc(var(--fold-left) + var(--fold-width))');
  assert.match(value(rtl, 'max-width'), /var\(--fold-width\)/);
});

test('card modals move only at the size where Ionic shows them as cards', () => {
  const modal = rules.filter((rule) => rule.selector.includes('ion-modal'));
  assert.ok(modal.length >= 2);
  for (const rule of modal) {
    assert.deepEqual(rule.media, ['(min-width: 768px) and (min-height: 600px)']);
    assert.match(rule.selector, /ion-modal:not\(\.modal-sheet\)/);
  }
});

test('with a horizontal fold, alerts sit above it and action sheets below it', () => {
  assert.equal(value('.fold-horizontal ion-alert .alert-wrapper', 'margin-bottom'), 'calc(100vh - var(--fold-top))');
  assert.match(
    value('.fold-horizontal ion-action-sheet .action-sheet-container', 'max-height'),
    /^calc\(100vh - var\(--fold-top\)/,
  );
});

test('the stylesheet is exported and published', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.exports['./ionic-overlays.css'], './ionic-overlays.css');
  assert.ok(pkg.files.includes('ionic-overlays.css'));
});
