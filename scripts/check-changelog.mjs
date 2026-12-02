import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function hasChangelogEntry(text, version) {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^## ${escaped}( |$)`, 'm').test(text);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const version = process.argv[2];
  const text = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
  if (!version || !hasChangelogEntry(text, version)) {
    console.error(`CHANGELOG.md has no "## ${version}" heading`);
    process.exit(1);
  }
}
