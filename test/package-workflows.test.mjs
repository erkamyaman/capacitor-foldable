import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('pull requests run eslint, prettier and the web build and tests on node 22', () => {
  assert.ok(existsSync(new URL('../.github/workflows/ci.yml', import.meta.url)));
  const ci = read('.github/workflows/ci.yml');
  assert.match(ci, /^on:\s*\n\s+pull_request:/m);
  assert.match(ci, /node-version: 22\b/);
  assert.match(ci, /npm run eslint/);
  assert.match(ci, /npm run prettier -- --check/);
  assert.match(ci, /npm run verify:web/);
  assert.doesNotMatch(ci, /secrets\./);
});

test('releases do not race, check the changelog and publish each registry idempotently', () => {
  const workflow = read('.github/workflows/publish.yml');
  assert.match(workflow, /^concurrency:\s*\n\s+group: \S+\s*\n\s+cancel-in-progress: false/m);
  assert.match(workflow, /node scripts\/check-changelog\.mjs/);
  assert.equal(workflow.match(/node scripts\/publish\.mjs/g)?.length, 2);
  assert.doesNotMatch(workflow, /^\s*- run: npm publish/m);
  assert.doesNotMatch(workflow, /case "\$version"/);
});

test('the publishing guide describes the release workflow', () => {
  const guide = read('CONTRIBUTING.md');
  assert.match(guide, /GitHub release/);
  assert.doesNotMatch(guide, /all you need to do is run/);
});
