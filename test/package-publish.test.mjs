import assert from 'node:assert/strict';
import { test } from 'node:test';

import { publish } from '../scripts/publish.mjs';

const name = '@erkamyaman/capacitor-foldable';

function fakeNpm({ published = [], latest = '', failPublish = false, viewError = 'npm error code E404' } = {}) {
  const calls = [];
  const run = (args) => {
    calls.push(args);
    if (args[0] === 'view' && args[2] === 'version') {
      const version = args[1].slice(name.length + 1);
      return published.includes(version) ? { status: 0, stdout: `${version}\n` } : { status: 1, stdout: '' };
    }
    if (args[0] === 'view') {
      return latest ? { status: 0, stdout: `${latest}\n` } : { status: 1, stdout: '', stderr: viewError };
    }
    return { status: failPublish ? 1 : 0, stdout: '' };
  };
  return { run, calls, publishes: () => calls.filter((args) => args[0] === 'publish') };
}

const options = { name, version: '9.0.2', registry: 'https://registry.npmjs.org' };

test('a version missing from the registry is published with its tag', () => {
  const npm = fakeNpm({ published: ['9.0.1'], latest: '9.0.1' });
  assert.equal(publish({ ...options, run: npm.run }), 'published');
  assert.equal(npm.publishes().length, 1);
  assert.deepEqual(npm.publishes()[0].slice(0, 3), ['publish', '--tag', 'latest']);
  assert.ok(npm.publishes()[0].includes('--registry=https://registry.npmjs.org'));
});

test('a version already on the registry is skipped, so a re-run can finish the other registry', () => {
  const npm = fakeNpm({ published: ['9.0.2'], latest: '9.0.2' });
  assert.equal(publish({ ...options, run: npm.run }), 'skipped');
  assert.equal(npm.publishes().length, 0);
});

test('the tag is picked from the registry being published to', () => {
  const npm = fakeNpm({ published: ['10.0.0'], latest: '10.0.0' });
  publish({ ...options, run: npm.run });
  assert.equal(npm.publishes()[0][2], 'latest-9');
});

test('ignoreScripts is passed on to npm publish', () => {
  const npm = fakeNpm();
  publish({ ...options, ignoreScripts: true, run: npm.run });
  assert.ok(npm.publishes()[0].includes('--ignore-scripts'));
});

test('a failed publish throws', () => {
  const npm = fakeNpm({ failPublish: true });
  assert.throws(() => publish({ ...options, run: npm.run }), /npm publish failed/);
});

test('a registry with no latest yet publishes as latest', () => {
  const npm = fakeNpm();
  publish({ ...options, run: npm.run });
  assert.equal(npm.publishes()[0][2], 'latest');
});

test('a failed latest lookup throws instead of guessing latest', () => {
  const npm = fakeNpm({ viewError: 'npm error code ETIMEDOUT' });
  assert.throws(() => publish({ ...options, run: npm.run }), /could not read dist-tags.latest/);
  assert.equal(npm.publishes().length, 0);
});
