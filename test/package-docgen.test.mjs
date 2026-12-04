import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { test } from 'node:test';

const root = new URL('..', import.meta.url).pathname;
const { scripts } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const commented =
  '# API\n\n<!-- docgen-index -->\n\n<!-- /docgen-index -->\n\n<!-- docgen-api -->\n\n<!-- /docgen-api -->\n';

function runDocgen(exitCode) {
  const dir = mkdtempSync(join(tmpdir(), 'docgen-'));
  try {
    mkdirSync(join(dir, 'scripts'));
    mkdirSync(join(dir, 'docs'));
    mkdirSync(join(dir, 'bin'));
    copyFileSync(join(root, 'scripts/docs-api.mjs'), join(dir, 'scripts/docs-api.mjs'));
    writeFileSync(join(dir, 'docs/api.md'), commented);
    writeFileSync(join(dir, 'bin/docgen'), `#!/bin/sh\nexit ${exitCode}\n`);
    chmodSync(join(dir, 'bin/docgen'), 0o755);
    const result = spawnSync('sh', ['-c', scripts.docgen], {
      cwd: dir,
      env: { ...process.env, PATH: `${join(dir, 'bin')}${delimiter}${process.env.PATH}` },
    });
    return { status: result.status, api: readFileSync(join(dir, 'docs/api.md'), 'utf8') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('docgen leaves docs/api.md with its markers as comments when it succeeds', () => {
  const { status, api } = runDocgen(0);
  assert.equal(status, 0);
  assert.equal(api, commented);
});

test('docgen leaves docs/api.md with its markers as comments when it fails, and still fails', () => {
  const { status, api } = runDocgen(3);
  assert.equal(status, 3);
  assert.equal(api, commented);
});
