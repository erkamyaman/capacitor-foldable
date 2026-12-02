const parse = (version) =>
  version
    .match(/^(\d+)\.(\d+)\.(\d+)/)
    .slice(1)
    .map(Number);

function isGreater(a, b) {
  const [x, y] = [parse(a), parse(b)];
  const index = x.findIndex((part, i) => part !== y[i]);
  return index === -1 || x[index] > y[index];
}

export function pickTag(version, latest) {
  if (version.includes('-')) {
    return 'next';
  }
  if (!latest || isGreater(version, latest)) {
    return 'latest';
  }
  return `latest-${parse(version)[0]}`;
}
