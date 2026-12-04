import assert from 'node:assert/strict';
import { test } from 'node:test';

import { hasChangelogEntry } from '../scripts/check-changelog.mjs';

const changelog = `# Changelog

## 9.0.1 (2026-11-30)

- Docs.

## 9.0.0 (2026-11-30)

- Capacitor 9.

## 9.0.0-rc.1 (2026-11-01)

- Candidate.
`;

test('a version with a heading has a changelog entry', () => {
  assert.equal(hasChangelogEntry(changelog, '9.0.1'), true);
  assert.equal(hasChangelogEntry(changelog, '9.0.0-rc.1'), true);
});

test('a version without a heading has none', () => {
  assert.equal(hasChangelogEntry(changelog, '9.0.2'), false);
  assert.equal(hasChangelogEntry(changelog, '9.0.'), false);
  assert.equal(hasChangelogEntry(changelog, '9.0.0-rc'), false);
});

test('a mention in the body is not a heading', () => {
  assert.equal(hasChangelogEntry('# Changelog\n\n- Fixed 9.0.2 things.\n', '9.0.2'), false);
});

test('the version dots are literal', () => {
  assert.equal(hasChangelogEntry(changelog, '9x0x1'), false);
});

test('an unreleased or undated heading is not a release entry', () => {
  assert.equal(hasChangelogEntry('# Changelog\n\n## 9.0.2 (unreleased)\n', '9.0.2'), false);
  assert.equal(hasChangelogEntry('# Changelog\n\n## 9.0.2\n', '9.0.2'), false);
});

test('trailing spaces after a dated heading are allowed', () => {
  assert.equal(hasChangelogEntry('# Changelog\n\n## 9.0.2 (2026-12-03)  \n', '9.0.2'), true);
});
