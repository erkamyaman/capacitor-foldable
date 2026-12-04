import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';

const root = new URL('..', import.meta.url);
const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));

function targetsOf(value) {
  if (typeof value === 'string') {
    return [value];
  }
  return Object.values(value ?? {}).flatMap(targetsOf);
}

function packedFiles() {
  const out = execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd: root,
    encoding: 'utf8',
  });
  const parsed = JSON.parse(out);
  const [entry] = Array.isArray(parsed) ? parsed : Object.values(parsed);
  return new Set(entry.files.map((file) => file.path));
}

test('the built package loads through its import condition', async () => {
  const plugin = await import('@erkamyaman/capacitor-foldable');
  assert.equal(typeof plugin.installFoldablePolyfill, 'function');
  assert.ok(plugin.Foldable);
});

test('the built package loads through its require condition', () => {
  const plugin = createRequire(import.meta.url)('@erkamyaman/capacitor-foldable');
  assert.equal(typeof plugin.installFoldablePolyfill, 'function');
  assert.ok(plugin.Foldable);
});

test('every main, module, types, unpkg and exports target is in the published tarball', () => {
  const targets = [pkg.main, pkg.module, pkg.types, pkg.unpkg, ...targetsOf(pkg.exports)];
  assert.ok(targets.length >= 8);
  const files = packedFiles();
  for (const target of targets) {
    assert.ok(target, 'a package.json entry point is missing');
    const path = target.replace(/^\.\//, '');
    assert.ok(files.has(path), `${path} is not in the tarball`);
  }
});

test('every entry in files matches something that is packed', () => {
  const files = packedFiles();
  for (const entry of pkg.files) {
    const prefix = entry.replace(/\/$/, '');
    assert.ok(
      [...files].some((path) => path === prefix || path.startsWith(`${prefix}/`)),
      `${entry} matches nothing in the tarball`,
    );
  }
});
