import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { pickTag } from './dist-tag.mjs';

const npm = (args, { inherit = false } = {}) =>
  spawnSync('npm', args, {
    encoding: 'utf8',
    shell: process.platform === 'win32',
    stdio: inherit ? 'inherit' : ['ignore', 'pipe', 'pipe'],
  });

export function publish({ name, version, registry, ignoreScripts = false, run = npm }) {
  const flag = `--registry=${registry}`;
  const existing = run(['view', `${name}@${version}`, 'version', flag]);
  if (existing.status === 0 && existing.stdout.trim() === version) {
    console.log(`${name}@${version} is already on ${registry}, skipping`);
    return 'skipped';
  }
  const current = run(['view', name, 'dist-tags.latest', flag]);
  if (current.status !== 0 && !/E404|404 Not Found/.test(current.stderr ?? '')) {
    throw new Error(`could not read dist-tags.latest for ${name} on ${registry}`);
  }
  const latest = current.status === 0 ? current.stdout.trim() : '';
  const tag = pickTag(version, latest);
  const args = ['publish', '--tag', tag, flag, ...(ignoreScripts ? ['--ignore-scripts'] : [])];
  console.log(`npm ${args.join(' ')}`);
  if (run(args, { inherit: true }).status !== 0) {
    throw new Error(`npm publish failed for ${name}@${version} on ${registry}`);
  }
  return 'published';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { name, version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const [registry, ...flags] = process.argv.slice(2);
  try {
    publish({ name, version, registry, ignoreScripts: flags.includes('--ignore-scripts') });
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
