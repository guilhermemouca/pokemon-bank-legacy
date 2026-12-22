export function detailNeighbors(keys: readonly string[], selected: string | null, previous: readonly string[], missing: (key: string) => boolean) {
  const index = selected === null ? -1 : keys.indexOf(selected);
  if (index >= 0) {
    return { index, prev: keys[index - 1], next: keys[index + 1], nextMissing: keys.slice(index + 1).find(missing) ?? keys.slice(0, index).find(missing) };
  }
  const anchor = selected === null ? -1 : previous.indexOf(selected);
  if (anchor < 0) return { index, prev: undefined, next: keys[0], nextMissing: keys.find(missing) };

  // O progresso pode tirar a entrada aberta do recorte. Use a ordem anterior como âncora,
  // mas navegue somente para chaves que ainda aparecem nos resultados.
  const allowed = new Set(keys);
  const after = previous.slice(anchor + 1).filter((key) => allowed.has(key));
  const before = previous.slice(0, anchor).reverse().find((key) => allowed.has(key));
  return { index, prev: before, next: after[0], nextMissing: after.find(missing) ?? keys.find((key) => key !== selected && missing(key)) };
}
