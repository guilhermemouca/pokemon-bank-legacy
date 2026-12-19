type DexNames = { number: number; names: readonly string[] };

const nameKey = (text: string) => text.normalize('NFKD').toLowerCase()
  .replace(/♀/g, 'f').replace(/♂/g, 'm').replace(/[^\p{L}\p{N}]/gu, '');

export function indexDexSearch<T>(entries: readonly T[], describe: (entry: T) => DexNames) {
  return entries.map((entry) => {
    const { number, names } = describe(entry);
    return { entry, number, names: names.map(nameKey).filter(Boolean) };
  });
}

export function searchDex<T>(index: ReturnType<typeof indexDexSearch<T>>, query: string) {
  const text = query.trim();
  const parts = text.split(/[,;]/);
  const ranges = parts.flatMap((part) => {
    const match = part.match(/^\s*#?\s*(\d+)(?:\s*[-–]\s*#?\s*(\d+))?\s*$/);
    if (!match) return [];
    const from = Number(match[1]);
    const to = Number(match[2] ?? from);
    return [{ min: Math.min(from, to), max: Math.max(from, to) }];
  });
  if (ranges.length === parts.length) {
    return { active: true, hits: index.filter(({ number }) => ranges.some(({ min, max }) => number >= min && number <= max))
      .sort((a, b) => a.number - b.number).map(({ entry }) => entry) };
  }

  const key = nameKey(text);
  if (!key) return { active: false, hits: [] };
  const exact: T[] = [], prefix: T[] = [], partial: T[] = [];
  for (const { entry, names } of index) {
    if (names.includes(key)) exact.push(entry);
    else if (names.some((name) => name.startsWith(key))) prefix.push(entry);
    else if (names.some((name) => name.includes(key))) partial.push(entry);
  }
  return { active: true, hits: [...exact, ...prefix, ...partial] };
}

/** As formas de uma espécie não ocupam todos os atalhos de uma busca com várias espécies. */
export function dexShortcuts<T>(matches: readonly T[], numberOf: (entry: T) => number, limit = 8): readonly T[] {
  if (matches.length <= limit) return matches;
  const species = new Set<number>();
  const first: T[] = [], variants: T[] = [];
  for (const entry of matches) {
    const number = numberOf(entry);
    if (species.has(number)) variants.push(entry);
    else { species.add(number); first.push(entry); }
    if (first.length === limit) return first;
  }
  return [...first, ...variants].slice(0, limit);
}
