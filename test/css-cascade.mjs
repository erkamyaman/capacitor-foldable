import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);

export const read = (path) => readFileSync(new URL(path, root), 'utf8');

const stripComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '');

const splitTop = (text, sep) => {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '(' || text[i] === '[') depth += 1;
    else if (text[i] === ')' || text[i] === ']') depth -= 1;
    else if (text[i] === sep && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));
  return parts.map((part) => part.trim()).filter(Boolean);
};

const parseBlock = (text, media, rules) => {
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf('{', i);
    if (open === -1) break;
    let depth = 1;
    let j = open + 1;
    while (depth > 0) {
      if (text[j] === '{') depth += 1;
      else if (text[j] === '}') depth -= 1;
      j += 1;
    }
    const prelude = text.slice(i, open).trim();
    const body = text.slice(open + 1, j - 1);
    if (prelude.startsWith('@media')) {
      parseBlock(body, splitTop(prelude.slice(6), ','), rules);
    } else {
      const declarations = splitTop(body, ';')
        .map((declaration) => {
          const colon = declaration.indexOf(':');
          return [declaration.slice(0, colon).trim(), declaration.slice(colon + 1).trim()];
        })
        .filter(([property]) => property);
      for (const selector of splitTop(prelude, ',')) {
        rules.push({ selector, media, declarations });
      }
    }
    i = j;
  }
};

export const parseCss = (text) => {
  const rules = [];
  parseBlock(stripComments(text), null, rules);
  return rules;
};

const parseCompound = (text) => {
  const compound = { tag: null, classes: [], not: [], without: [], attrs: [], dir: null };
  const pattern =
    /^([a-zA-Z][\w-]*)|^\.([\w-]+)|^:not\(\.([\w-]+)\)|^:dir\((ltr|rtl)\)|^\[([\w-]+)(?:="?([^\]"]*)"?)?\]|^:not\(:has\(([\w-]+)\)\)/;
  let rest = text;
  while (rest) {
    const match = pattern.exec(rest);
    if (!match) throw new Error(`unsupported selector: ${text}`);
    if (match[1]) compound.tag = match[1];
    else if (match[2]) compound.classes.push(match[2]);
    else if (match[3]) compound.not.push(match[3]);
    else if (match[4]) compound.dir = match[4];
    else if (match[7]) compound.without.push(match[7]);
    else compound.attrs.push([match[5], match[6]]);
    rest = rest.slice(match[0].length);
  }
  return compound;
};

const parseSelector = (selector) => splitTop(selector.replace(/\s+/g, ' '), ' ').map(parseCompound);

const specificity = (compounds) => {
  let ids = 0;
  let classes = 0;
  let tags = 0;
  for (const c of compounds) {
    classes += c.classes.length + c.not.length + c.attrs.length + (c.dir ? 1 : 0);
    if (c.tag) tags += 1;
    tags += c.without.length;
  }
  return [ids, classes, tags];
};

const compare = (a, b) => {
  for (let i = 0; i < 3; i += 1) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
};

const matchesCompound = (c, el, direction) =>
  (!c.tag || c.tag === el.tag) &&
  c.classes.every((name) => (el.classes ?? []).includes(name)) &&
  c.not.every((name) => !(el.classes ?? []).includes(name)) &&
  c.without.every((tag) => !(el.has ?? []).includes(tag)) &&
  c.attrs.every(([name, value]) => name in (el.attrs ?? {}) && (value === undefined || el.attrs[name] === value)) &&
  (!c.dir || c.dir === direction);

const matches = (compounds, chain) => {
  const target = chain.length - 1;
  if (!matchesCompound(compounds[compounds.length - 1], chain[target], chain[target].dir ?? 'ltr')) return false;
  let at = target - 1;
  for (let k = compounds.length - 2; k >= 0; k -= 1) {
    while (at >= 0 && !matchesCompound(compounds[k], chain[at], chain[at].dir ?? 'ltr')) at -= 1;
    if (at < 0) return false;
    at -= 1;
  }
  return true;
};

const mediaActive = (media, features) =>
  media === null || media.some((query) => features.has(query.replace(/^\(|\)$/g, '').replace(/\s*:\s*/, ': ')));

export const winner = (rules, chain, property, features = new Set()) => {
  let best = null;
  rules.forEach((rule, order) => {
    if (!mediaActive(rule.media, features)) return;
    const declaration = rule.declarations.find(([name]) => name === property);
    if (!declaration) return;
    const compounds = parseSelector(rule.selector);
    if (!matches(compounds, chain)) return;
    const weight = specificity(compounds);
    if (best === null || compare(weight, best.weight) > 0 || (compare(weight, best.weight) === 0 && order > best.order)) {
      best = { weight, order, value: declaration[1] };
    }
  });
  return best?.value ?? null;
};
