// A ordem vem da lista exibida, já filtrada e agrupada.
export function guidePosition(ids: readonly string[], current: string) {
  const i = ids.indexOf(current);
  return {
    label: i < 0 ? 'Fora do filtro' : (i + 1) + ' de ' + ids.length,
    previous: i > 0 ? ids[i - 1] : undefined,
    next: i < 0 ? undefined : ids[i + 1],
  };
}
