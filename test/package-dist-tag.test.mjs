import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pickTag } from '../scripts/dist-tag.mjs';

test('a new major becomes latest', () => {
  assert.equal(pickTag('10.0.0', '9.0.1'), 'latest');
});

test('a patch for an older major does not take latest', () => {
  assert.equal(pickTag('9.0.2', '10.0.0'), 'latest-9');
});

test('a newer release of the current major takes latest', () => {
  assert.equal(pickTag('9.0.2', '9.0.1'), 'latest');
  assert.equal(pickTag('9.1.0', '9.0.9'), 'latest');
});

test('versions compare numerically, not as text', () => {
  assert.equal(pickTag('9.0.10', '9.0.9'), 'latest');
  assert.equal(pickTag('9.0.9', '9.0.10'), 'latest-9');
});

test('older majors keep their own tag', () => {
  assert.equal(pickTag('8.5.6', '9.0.1'), 'latest-8');
  assert.equal(pickTag('7.0.4', '9.0.1'), 'latest-7');
});

test('a prerelease is always next', () => {
  assert.equal(pickTag('10.0.0-rc.0', '9.0.1'), 'next');
  assert.equal(pickTag('9.0.2-beta.1', '9.0.1'), 'next');
  assert.equal(pickTag('8.0.0-beta.0', ''), 'next');
});

test('the first release on a registry is latest', () => {
  assert.equal(pickTag('9.0.1', ''), 'latest');
});

test('re-publishing the current latest keeps it latest', () => {
  assert.equal(pickTag('9.0.1', '9.0.1'), 'latest');
});
