// docgen finds its sections by the <docgen-index> and <docgen-api> tags, but Jekyll's
// Markdown parser leaves everything inside an unknown HTML tag unrendered. So docs/api.md
// keeps the markers as HTML comments, and this swaps them to tags only while docgen runs.
//
//   node scripts/docs-api.mjs open    comments -> tags (before docgen)
//   node scripts/docs-api.mjs close   tags -> comments (after docgen)
//   node scripts/docs-api.mjs run <command...>   open, run the command, close even if it fails
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../docs/api.md', import.meta.url);
const sections = ['index', 'api'];
const [mode, ...command] = process.argv.slice(2);

function swap(to) {
  let text = readFileSync(file, 'utf8');
  for (const name of sections) {
    const pairs = [
      [`<!-- docgen-${name} -->`, `<docgen-${name}>`],
      [`<!-- /docgen-${name} -->`, `</docgen-${name}>`],
    ];
    for (const [comment, tag] of pairs) {
      text = to === 'open' ? text.replaceAll(comment, tag) : text.replaceAll(tag, comment);
    }
  }
  writeFileSync(file, text);
}

if (mode === 'open' || mode === 'close') {
  swap(mode);
} else if (mode === 'run' && command.length) {
  swap('open');
  let status = 1;
  try {
    const result = spawnSync(command[0], command.slice(1), { stdio: 'inherit', shell: process.platform === 'win32' });
    if (result.error) console.error(result.error.message);
    status = result.status ?? 1;
  } finally {
    swap('close');
  }
  process.exit(status);
} else {
  console.error('usage: node scripts/docs-api.mjs open|close|run <command...>');
  process.exit(1);
}
