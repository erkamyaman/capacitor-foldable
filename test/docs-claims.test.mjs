import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const mentions = (path, pattern) => assert.ok(pattern.test(read(path)), `${path} does not match ${pattern}`);

const markdown = [
  'README.md',
  ...readdirSync(new URL('../docs/', import.meta.url))
    .filter((name) => name.endsWith('.md') && name !== 'api.md')
    .map((name) => `docs/${name}`),
  ...readdirSync(new URL('../skills/', import.meta.url), { recursive: true })
    .filter((name) => name.endsWith('.md'))
    .map((name) => `skills/${name}`),
];

test('the documented Android and iOS floors match the build files', () => {
  const minSdk = read('android/build.gradle').match(/rootProject\.ext\.minSdkVersion : (\d+)/)[1];
  const ios = read('Package.swift').match(/\.iOS\(\.v(\d+)\)/)[1];

  mentions('README.md', new RegExp(`API ${minSdk}\\+`));
  mentions('README.md', new RegExp(`iOS on ${ios}\\+`));
  mentions('docs/store-review.md', new RegExp(`\`minSdk\` ${minSdk}\\b`));
  mentions('docs/index.html', new RegExp(`API ${minSdk}\\+`));
  mentions('docs/index.html', new RegExp(`iOS ${ios}\\+`));

  for (const path of markdown) {
    for (const [, floor] of read(path).matchAll(/\bAPI (\d+)\+/g))
      assert.equal(floor, minSdk, `${path} says API ${floor}+`);
  }
});

test('every npm install tag in the docs is a real dist-tag or a major', () => {
  for (const path of markdown) {
    for (const [, tag] of read(path).matchAll(/npm install [^\n`]*?capacitor-foldable@([\w.-]+)/g)) {
      assert.ok(/^(latest|next|latest-\d+|\d+)$/.test(tag), `${path} installs @${tag}`);
    }
  }
});

test('the README and the skill tell each older Capacitor major which tag to install', () => {
  const tags = ['latest-8', 'latest-7'];

  for (const path of ['README.md', 'skills/capacitor-foldable/SKILL.md']) {
    for (const tag of tags) assert.ok(read(path).includes(`capacitor-foldable@${tag}`), `${path} lacks @${tag}`);
  }
});

test('the documented methods and events exist in the plugin definitions', () => {
  const definitions = read('src/definitions.ts');
  const methods = new Set([...definitions.matchAll(/^ {2}(\w+)\(/gm)].map((match) => match[1]));
  const events = new Set([...definitions.matchAll(/addListener\(\s*eventName: '(\w+)'/g)].map((match) => match[1]));
  assert.ok(methods.has('getFoldState'));
  assert.ok(events.has('layoutChange'));

  for (const path of markdown) {
    const text = read(path);
    for (const [, name] of text.matchAll(/\bFoldable\.(\w+)\(/g)) {
      assert.ok(name === 'addListener' || methods.has(name), `${path} uses Foldable.${name}()`);
    }
    // `Keyboard.addListener` is @capacitor/keyboard's, not this plugin's.
    for (const [, name] of text.matchAll(/(?<!Keyboard\.)addListener\('(\w+)'/g)) {
      assert.ok(events.has(name), `${path} listens for ${name}`);
    }
  }
});
